import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, desc } from "drizzle-orm";
import type { QuestionConfig } from "@/shared/vehiscore-questionnaire";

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
    rvType: vehicle.type,
    type: vehicle.type,
    condition: vehicle.condition,
    advertisedPrice: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : null,
    retailPrice: vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : null,
    year: vehicle.year,
    sleeps: vehicle.sleeps,
    length: vehicle.length,
    features: allFeatures,
    description: vehicle.description,
  };

  return {
    id: vehicle.id,
    name: vehicle.title,
    year: vehicle.year,
    price: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : (vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : 0),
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
      const vehicleLength = rawData.length;
      if (!vehicleLength || vehicleLength <= 0) return false;
      
      const tolerance = 0.30;
      if (vehicleLength < lengthAnswer.min * (1 - tolerance) || vehicleLength > lengthAnswer.max * (1 + tolerance)) {
        return false;
      }
    }
    
    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["atv-type"] || answers["boat-type"] || answers["type"];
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

function calculateMatchScore(vehicle: any, answers: Record<string, any>): number {
  if (!vehicle.rawData) return 0;
  
  try {
    const rawData = JSON.parse(vehicle.rawData);
    let totalScore = 0;
    let totalWeight = 0;

    const budgetAnswer = answers["budget"];
    if (budgetAnswer && typeof budgetAnswer === 'object' && 'min' in budgetAnswer && 'max' in budgetAnswer) {
      const vehiclePrice = rawData.advertisedPrice > 0 ? rawData.advertisedPrice : rawData.retailPrice;
      if (vehiclePrice > 0) {
        const weight = 30;
        let priceScore = 0;
        if (vehiclePrice >= budgetAnswer.min && vehiclePrice <= budgetAnswer.max) {
          priceScore = 100;
        } else if (vehiclePrice < budgetAnswer.min) {
          const diff = budgetAnswer.min - vehiclePrice;
          priceScore = Math.max(0, 100 - (diff / (budgetAnswer.min * 0.2)) * 100);
        } else {
          const diff = vehiclePrice - budgetAnswer.max;
          priceScore = Math.max(0, 100 - (diff / (budgetAnswer.max * 0.2)) * 100);
        }
        totalScore += priceScore * weight;
        totalWeight += weight;
      }
    }

    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["atv-type"] || answers["boat-type"] || answers["type"];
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
      }
      totalScore += typeScore * weight;
      totalWeight += weight;
    }

    if (totalWeight === 0) return 70;
    return Math.round(totalScore / totalWeight);
  } catch {
    return 0;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { shopType, zipCode, distance, answers, questions } = body;

    if (!shopType || !answers || !questions) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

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

    const matches = allVehicles
      .filter((vehicle) => passesHardFilters(vehicle, answers))
      .map((vehicle) => calculateMatchScore(vehicle, answers))
      .filter((score) => score >= 40);

    let preferenceTests: Record<string, boolean> | undefined;
    
    if (matches.length === 0) {
      preferenceTests = {};
      const testableKeys = [
        'budget', 'condition', 'year-range', 'year',
        'rv-type', 'vehicle-type', 'atv-type', 'boat-type', 'type',
        'preferred-brands', 'sleeps', 'people',
        'length', 'max-length', 'must-have-features', 'features'
      ];
      
      for (const [key] of Object.entries(answers)) {
        if (!testableKeys.includes(key)) continue;
        
        const testAnswers = { ...answers };
        delete testAnswers[key];
        
        const testMatches = allVehicles
          .filter((vehicle) => passesHardFilters(vehicle, testAnswers))
          .map((vehicle) => calculateMatchScore(vehicle, testAnswers))
          .filter((score) => score >= 40);
        
        preferenceTests[key] = testMatches.length === 0;
      }
    }

    return NextResponse.json({
      count: matches.length,
      totalAnalyzed: allVehicles.length,
      preferenceTests: matches.length === 0 ? preferenceTests : undefined,
    });
  } catch (error) {
    console.error("Progress count error:", error);
    return NextResponse.json({ error: "Failed to calculate progress count" }, { status: 500 });
  }
}
