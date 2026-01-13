import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, vehiscoreQuizSessions, vehiscoreVehicleInteractions } from "@/lib/db/schema";
import { eq, and, sql, desc, gte, lte, or, inArray } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { getQuestionnaire, shouldShowQuestion, type QuestionConfig } from "@/shared/vehiscore-questionnaire";
import type { ShopType } from "@/shared/vehiscore-config";
import { auth } from "@/lib/auth/config";

// Simple in-memory cache for geocoded zip codes (module-level, persists across requests)
const geocodeCache = new Map<string, { lat: number; lng: number } | null>();

// Geocode a zip code directly using Nominatim (same logic as /api/geocode/zip endpoint)
async function geocodeZipCode(zipCode: string): Promise<{ lat: number; lng: number } | null> {
  if (!zipCode || !/^\d{5}$/.test(zipCode)) return null;
  
  // Check cache first
  if (geocodeCache.has(zipCode)) {
    return geocodeCache.get(zipCode) || null;
  }
  
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${zipCode}&country=US&format=json&limit=1`,
      { headers: { "User-Agent": "SearchShop/1.0" } }
    );
    
    if (!response.ok) {
      geocodeCache.set(zipCode, null);
      return null;
    }
    
    const results = await response.json();
    if (!results || results.length === 0) {
      geocodeCache.set(zipCode, null);
      return null;
    }
    
    const coords = { 
      lat: parseFloat(results[0].lat), 
      lng: parseFloat(results[0].lon) 
    };
    geocodeCache.set(zipCode, coords);
    return coords;
  } catch {
    geocodeCache.set(zipCode, null);
    return null;
  }
}

// Calculate distance between two coordinates using Haversine formula (returns miles)
function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Build type matching patterns for SQL ILIKE
function buildTypePatterns(typeAnswer: string | string[]): string[] {
  const types = Array.isArray(typeAnswer) ? typeAnswer : [typeAnswer];
  return types.map(t => `%${t.toLowerCase().replace(/-/g, '%')}%`);
}

function normalizeType(type: string): string {
  return type.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}

function mapVehicleToVehiscore(vehicle: any): any {
  const allFeatures = [
    ...(vehicle.features || []),
    ...(vehicle.standardFeatures || []),
    ...(vehicle.optionalFeatures || [])
  ].filter(Boolean);

  const rawData = {
    id: vehicle.id,
    dealerId: vehicle.dealerId,
    title: vehicle.title,
    year: vehicle.year,
    make: vehicle.make,
    model: vehicle.model,
    rvType: vehicle.type,
    type: vehicle.type,
    condition: vehicle.condition,
    advertisedPrice: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : null,
    retailPrice: vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : null,
    price: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : (vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : 0),
    mileage: vehicle.mileage,
    sleeps: vehicle.sleeps,
    seats: vehicle.seats,
    length: vehicle.length,
    width: vehicle.width,
    weight: vehicle.weight,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    driveTrain: vehicle.driveTrain,
    features: allFeatures,
    description: vehicle.description,
    imageUrls: vehicle.imageUrls || [],
    location: vehicle.location,
    status: vehicle.status,
  };

  return {
    id: vehicle.id,
    name: vehicle.title,
    year: vehicle.year,
    price: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : (vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : 0),
    mileage: vehicle.mileage ? String(vehicle.mileage) : null,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    image: vehicle.imageUrls && vehicle.imageUrls.length > 0 ? vehicle.imageUrls[0] : null,
    shopType: vehicle.vertical || 'rv',
    rawData: JSON.stringify(rawData),
  };
}

function passesHardFilters(vehicle: any, answers: Record<string, any>): boolean {
  if (!vehicle.rawData) return false;
  
  try {
    const rawData = JSON.parse(vehicle.rawData);
    
    const budgetAnswer = answers["budget"];
    if (budgetAnswer && typeof budgetAnswer === 'object' && 'min' in budgetAnswer && 'max' in budgetAnswer) {
      let vehiclePrice = rawData.advertisedPrice > 0 ? rawData.advertisedPrice : rawData.retailPrice;
      if (!vehiclePrice || vehiclePrice <= 0) return false;
      
      const tolerance = 0.30;
      const absoluteMin = budgetAnswer.min * (1 - tolerance);
      const absoluteMax = budgetAnswer.max * (1 + tolerance);
      
      if (vehiclePrice < absoluteMin || vehiclePrice > absoluteMax) return false;
    }
    
    const lengthAnswer = answers["length"] || answers["max-length"];
    if (lengthAnswer && typeof lengthAnswer === 'object' && 'min' in lengthAnswer && 'max' in lengthAnswer) {
      const vehicleLengthInches = rawData.length;
      // Skip length filter if no length data - let it through for scoring
      if (!vehicleLengthInches || vehicleLengthInches <= 0) {
        // Don't exclude vehicles without length data
      } else {
        // Convert inches to feet for comparison (database stores inches)
        const vehicleLengthFeet = vehicleLengthInches / 12;
        const tolerance = 0.30;
        const absoluteMin = lengthAnswer.min * (1 - tolerance);
        const absoluteMax = lengthAnswer.max * (1 + tolerance);
        
        if (vehicleLengthFeet < absoluteMin || vehicleLengthFeet > absoluteMax) return false;
      }
    }
    
    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["type"];
    if (typeAnswer) {
      const vehicleType = rawData.rvType || rawData.type;
      if (!vehicleType) return false;
      
      let typeMatches = false;
      if (Array.isArray(typeAnswer)) {
        typeMatches = typeAnswer.some((t: string) => 
          normalizeType(vehicleType).includes(normalizeType(t)) ||
          normalizeType(t).includes(normalizeType(vehicleType))
        );
      } else if (typeof typeAnswer === 'string') {
        typeMatches = normalizeType(vehicleType).includes(normalizeType(typeAnswer)) ||
          normalizeType(typeAnswer).includes(normalizeType(vehicleType));
      }
      if (!typeMatches) return false;
    }
    
    return true;
  } catch {
    return false;
  }
}

function calculateMatch(vehicle: any, answers: Record<string, any>, questions: QuestionConfig[]): {
  score: number;
  reasons: string[];
  mismatches: string[];
  criteriaBreakdown: Array<{
    criterion: string;
    userPreference: string;
    vehicleValue: string;
    match: 'perfect' | 'partial' | 'mismatch' | 'neutral';
    score: number;
    weight: number;
  }>;
} {
  const reasons: string[] = [];
  const mismatches: string[] = [];
  const criteriaBreakdown: Array<any> = [];
  let totalScore = 0;
  let totalWeight = 0;

  if (!vehicle.rawData) {
    return { score: 0, reasons: [], mismatches: ['No vehicle data available'], criteriaBreakdown: [] };
  }

  try {
    const rawData = JSON.parse(vehicle.rawData);

    const budgetAnswer = answers["budget"];
    if (budgetAnswer && typeof budgetAnswer === 'object' && 'min' in budgetAnswer && 'max' in budgetAnswer) {
      const vehiclePrice = rawData.advertisedPrice > 0 ? rawData.advertisedPrice : rawData.retailPrice;
      if (vehiclePrice > 0) {
        const weight = 30;
        let priceScore = 0;
        const minBudget = budgetAnswer.min;
        const maxBudget = budgetAnswer.max;
        
        if (vehiclePrice >= minBudget && vehiclePrice <= maxBudget) {
          priceScore = 100;
          reasons.push('Within budget range');
        } else if (vehiclePrice < minBudget) {
          const diff = minBudget - vehiclePrice;
          const tolerance = minBudget * 0.2;
          priceScore = Math.max(0, 100 - (diff / tolerance) * 100);
        } else {
          const diff = vehiclePrice - maxBudget;
          const tolerance = maxBudget * 0.2;
          priceScore = Math.max(0, 100 - (diff / tolerance) * 100);
        }
        
        totalScore += priceScore * weight;
        totalWeight += weight;
        criteriaBreakdown.push({
          criterion: 'Budget',
          userPreference: `$${minBudget.toLocaleString()} - $${maxBudget.toLocaleString()}`,
          vehicleValue: `$${vehiclePrice.toLocaleString()}`,
          match: priceScore >= 90 ? 'perfect' : priceScore >= 50 ? 'partial' : 'mismatch',
          score: priceScore,
          weight,
        });
      }
    }

    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["type"];
    if (typeAnswer) {
      const vehicleType = rawData.rvType || rawData.type;
      const weight = 25;
      let typeScore = 0;
      
      if (vehicleType) {
        if (Array.isArray(typeAnswer)) {
          const typeMatches = typeAnswer.some((t: string) => 
            normalizeType(vehicleType).includes(normalizeType(t)) ||
            normalizeType(t).includes(normalizeType(vehicleType))
          );
          typeScore = typeMatches ? 100 : 0;
        } else {
          const typeMatches = normalizeType(vehicleType).includes(normalizeType(typeAnswer)) ||
            normalizeType(typeAnswer).includes(normalizeType(vehicleType));
          typeScore = typeMatches ? 100 : 0;
        }
        
        if (typeScore === 100) {
          reasons.push(`Matches your preferred type: ${vehicleType}`);
        } else {
          mismatches.push(`Type ${vehicleType} doesn't match preference`);
        }
      }
      
      totalScore += typeScore * weight;
      totalWeight += weight;
      criteriaBreakdown.push({
        criterion: 'Vehicle Type',
        userPreference: Array.isArray(typeAnswer) ? typeAnswer.join(', ') : typeAnswer,
        vehicleValue: vehicleType || 'Unknown',
        match: typeScore === 100 ? 'perfect' : 'mismatch',
        score: typeScore,
        weight,
      });
    }

    const conditionAnswer = answers["condition"];
    if (conditionAnswer && conditionAnswer !== 'either') {
      const vehicleCondition = rawData.condition;
      const weight = 15;
      let conditionScore = 0;
      
      if (vehicleCondition) {
        const normalizedVehicleCondition = vehicleCondition.toLowerCase();
        const normalizedAnswer = conditionAnswer.toLowerCase();
        
        if (normalizedVehicleCondition === normalizedAnswer) {
          conditionScore = 100;
          reasons.push(`Matches preferred condition: ${vehicleCondition}`);
        } else {
          conditionScore = 50;
        }
      }
      
      totalScore += conditionScore * weight;
      totalWeight += weight;
      criteriaBreakdown.push({
        criterion: 'Condition',
        userPreference: conditionAnswer,
        vehicleValue: rawData.condition || 'Unknown',
        match: conditionScore === 100 ? 'perfect' : conditionScore >= 50 ? 'partial' : 'mismatch',
        score: conditionScore,
        weight,
      });
    }

    const yearRangeAnswer = answers["year-range"];
    if (yearRangeAnswer && typeof yearRangeAnswer === 'object' && 'min' in yearRangeAnswer && 'max' in yearRangeAnswer) {
      const vehicleYear = rawData.year;
      const weight = 10;
      let yearScore = 0;
      
      if (vehicleYear) {
        if (vehicleYear >= yearRangeAnswer.min && vehicleYear <= yearRangeAnswer.max) {
          yearScore = 100;
          reasons.push(`Year ${vehicleYear} in your range`);
        } else {
          const diff = Math.min(
            Math.abs(vehicleYear - yearRangeAnswer.min),
            Math.abs(vehicleYear - yearRangeAnswer.max)
          );
          yearScore = Math.max(0, 100 - diff * 10);
        }
      }
      
      totalScore += yearScore * weight;
      totalWeight += weight;
      criteriaBreakdown.push({
        criterion: 'Year',
        userPreference: `${yearRangeAnswer.min} - ${yearRangeAnswer.max}`,
        vehicleValue: String(vehicleYear || 'Unknown'),
        match: yearScore === 100 ? 'perfect' : yearScore >= 50 ? 'partial' : 'mismatch',
        score: yearScore,
        weight,
      });
    }

    if (totalWeight === 0) {
      totalWeight = 1;
      totalScore = 70;
    }

    const finalScore = Math.round(totalScore / totalWeight);
    
    return {
      score: finalScore,
      reasons,
      mismatches,
      criteriaBreakdown,
    };
  } catch {
    return { score: 0, reasons: [], mismatches: ['Error processing vehicle data'], criteriaBreakdown: [] };
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const { shopType, zipCode, distance, answers, questions } = body;

    if (!shopType || !answers || !questions) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const sessionId = uuidv4();
    const distanceLimit = parseInt(distance) || 999999;
    
    // Geocode user's zip code for distance filtering
    const userCoords = zipCode ? await geocodeZipCode(zipCode) : null;

    // Build dynamic WHERE conditions based on user answers
    const conditions: any[] = [
      eq(vehicles.vertical, shopType),
      eq(vehicles.status, 'In Stock'),
      eq(vehicles.isActive, true),
      sql`array_length(${vehicles.imageUrls}, 1) > 1`,
      sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)`
    ];

    // Pre-filter by budget in SQL (with 30% tolerance)
    const budgetAnswer = answers["budget"];
    if (budgetAnswer && typeof budgetAnswer === 'object' && 'min' in budgetAnswer && 'max' in budgetAnswer) {
      const tolerance = 0.30;
      const minPrice = Math.floor(budgetAnswer.min * (1 - tolerance));
      const maxPrice = Math.ceil(budgetAnswer.max * (1 + tolerance));
      conditions.push(
        sql`(COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice}, 0) >= ${minPrice} AND COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice}, 0) <= ${maxPrice})`
      );
    }

    // Pre-filter by vehicle type in SQL
    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["atv-type"] || answers["boat-type"] || answers["type"];
    if (typeAnswer) {
      const typePatterns = buildTypePatterns(typeAnswer);
      if (typePatterns.length > 0) {
        const typeConditions = typePatterns.map(pattern => 
          sql`LOWER(${vehicles.type}) LIKE ${pattern}`
        );
        conditions.push(sql`(${sql.join(typeConditions, sql` OR `)})`);
      }
    }

    // Query vehicles with dealer join for distance filtering, ordered by newest first
    // No SQL limit here - we apply limit AFTER all filters including distance
    const rawVehicles = await db
      .select({
        vehicle: vehicles,
        dealerLat: dealers.latitude,
        dealerLng: dealers.longitude,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .orderBy(desc(vehicles.createdAt));

    // Apply distance filtering in JavaScript
    // When distance filter is active, EXCLUDE vehicles without valid dealer coordinates
    let filteredVehicles = rawVehicles;
    if (userCoords && distanceLimit < 999999) {
      filteredVehicles = rawVehicles.filter(row => {
        // If no dealer coords, exclude when distance filtering is active
        if (!row.dealerLat || !row.dealerLng) return false;
        const dealerLat = parseFloat(String(row.dealerLat));
        const dealerLng = parseFloat(String(row.dealerLng));
        if (isNaN(dealerLat) || isNaN(dealerLng)) return false;
        const dist = calculateDistance(userCoords.lat, userCoords.lng, dealerLat, dealerLng);
        return dist <= distanceLimit;
      });
    }

    // Apply 3000 limit AFTER all filters
    const limitedVehicles = filteredVehicles.slice(0, 3000);

    const allVehicles = limitedVehicles.map(row => mapVehicleToVehiscore(row.vehicle));

    const allMatches = allVehicles
      .filter((vehicle) => passesHardFilters(vehicle, answers))
      .map((vehicle) => {
        const match = calculateMatch(vehicle, answers, questions);
        return { vehicle, ...match };
      });

    const matches = allMatches
      .filter((match) => match.score >= 40)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);

    await db.insert(vehiscoreQuizSessions).values({
      sessionId,
      userId: session?.user?.id || null,
      shopType,
      zipCode: zipCode || '',
      distance: parseInt(distance) || 999999,
      answers: JSON.stringify(answers),
      questions: JSON.stringify(questions),
      resultsCount: matches.length,
      topMatchScore: matches[0]?.score || 0,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    for (const match of matches.slice(0, 5)) {
      await db.insert(vehiscoreVehicleInteractions).values({
        sessionId,
        vehicleId: match.vehicle.id,
        interactionType: "view",
        shopType,
      }).catch(() => {});
    }

    return NextResponse.json({ sessionId, matches: matches.length });
  } catch (error) {
    console.error("Quiz submission error:", error);
    return NextResponse.json({ error: "Failed to process quiz" }, { status: 500 });
  }
}
