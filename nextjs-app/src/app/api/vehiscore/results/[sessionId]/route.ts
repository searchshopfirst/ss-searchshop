import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, vehiscoreQuizSessions } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";
import type { QuestionConfig } from "@/shared/vehiscore-questionnaire";

function normalizeType(type: string): string {
  return type.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}

// Extract key type identifiers for flexible matching
function extractTypeKeywords(type: string): string[] {
  const normalized = type.toLowerCase();
  const keywords: string[] = [];
  
  // Extract class letter (A, B, B+, C)
  const classMatch = normalized.match(/class[- ]?([abc])\+?/i);
  if (classMatch) {
    keywords.push(`class-${classMatch[1].toLowerCase()}`);
    if (normalized.includes('b+') || normalized.includes('b-plus')) {
      keywords.push('class-b-plus');
    }
  }
  
  // Extract common RV types
  if (normalized.includes('travel') && normalized.includes('trailer')) keywords.push('travel-trailer');
  if (normalized.includes('fifth') && normalized.includes('wheel')) keywords.push('fifth-wheel');
  if (normalized.includes('toy') && normalized.includes('hauler')) keywords.push('toy-hauler');
  if (normalized.includes('truck') && normalized.includes('camper')) keywords.push('truck-camper');
  if (normalized.includes('pop') && (normalized.includes('up') || normalized.includes('camper'))) keywords.push('pop-up');
  if (normalized.includes('destination') && normalized.includes('trailer')) keywords.push('destination-trailer');
  if (normalized.includes('teardrop') || normalized.includes('tear-drop')) keywords.push('teardrop');
  if (normalized.includes('expandable')) keywords.push('expandable');
  if (normalized.includes('motor') && normalized.includes('home')) keywords.push('motorhome');
  
  return keywords;
}

function typesMatch(vehicleType: string, preferenceType: string): boolean {
  const vehicleNorm = normalizeType(vehicleType);
  const prefNorm = normalizeType(preferenceType);
  
  // Direct substring match
  if (vehicleNorm.includes(prefNorm) || prefNorm.includes(vehicleNorm)) {
    return true;
  }
  
  // Keyword-based matching
  const vehicleKeywords = extractTypeKeywords(vehicleType);
  const prefKeywords = extractTypeKeywords(preferenceType);
  
  // If any keywords overlap, it's a match
  for (const vk of vehicleKeywords) {
    for (const pk of prefKeywords) {
      if (vk === pk || vk.includes(pk) || pk.includes(vk)) {
        return true;
      }
    }
  }
  
  return false;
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
      if (vehiclePrice < budgetAnswer.min * (1 - tolerance) || vehiclePrice > budgetAnswer.max * (1 + tolerance)) {
        return false;
      }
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
        if (vehicleLengthFeet < lengthAnswer.min * (1 - tolerance) || vehicleLengthFeet > lengthAnswer.max * (1 + tolerance)) {
          return false;
        }
      }
    }
    
    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["type"];
    if (typeAnswer) {
      const vehicleType = rawData.rvType || rawData.type;
      if (!vehicleType) return false;
      
      let typeMatchFound = false;
      if (Array.isArray(typeAnswer)) {
        typeMatchFound = typeAnswer.some((t: string) => typesMatch(vehicleType, t));
      } else if (typeof typeAnswer === 'string') {
        typeMatchFound = typesMatch(vehicleType, typeAnswer);
      }
      if (!typeMatchFound) return false;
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
          priceScore = Math.max(0, 100 - (diff / (minBudget * 0.2)) * 100);
        } else {
          const diff = vehiclePrice - maxBudget;
          priceScore = Math.max(0, 100 - (diff / (maxBudget * 0.2)) * 100);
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
        let typeMatchFound = false;
        if (Array.isArray(typeAnswer)) {
          typeMatchFound = typeAnswer.some((t: string) => typesMatch(vehicleType, t));
        } else {
          typeMatchFound = typesMatch(vehicleType, typeAnswer);
        }
        typeScore = typeMatchFound ? 100 : 0;
        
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
        if (vehicleCondition.toLowerCase() === conditionAnswer.toLowerCase()) {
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

    return {
      score: Math.round(totalScore / totalWeight),
      reasons,
      mismatches,
      criteriaBreakdown,
    };
  } catch {
    return { score: 0, reasons: [], mismatches: ['Error processing vehicle data'], criteriaBreakdown: [] };
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    if (!sessionId) {
      return NextResponse.json({ error: "Session ID required" }, { status: 400 });
    }

    const session = await db.query.vehiscoreQuizSessions.findFirst({
      where: eq(vehiscoreQuizSessions.sessionId, sessionId),
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const answers = JSON.parse(session.answers);
    const questions = session.questions ? JSON.parse(session.questions) : [];

    const rawVehicles = await db
      .select()
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, session.shopType),
        eq(vehicles.status, 'In Stock'),
        eq(vehicles.isActive, true),
        sql`array_length(${vehicles.imageUrls}, 1) > 1`,
        sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)`
      ))
      .limit(1500);

    const allVehicles = rawVehicles.map(mapVehicleToVehiscore);

    const matches = allVehicles
      .filter((vehicle) => passesHardFilters(vehicle, answers))
      .map((vehicle) => {
        const match = calculateMatch(vehicle, answers, questions);
        return {
          vehicle: {
            id: vehicle.id,
            name: vehicle.name,
            year: vehicle.year,
            price: vehicle.price,
            mileage: vehicle.mileage,
            image: vehicle.image,
            shopType: vehicle.shopType,
          },
          ...match,
        };
      })
      .filter((match) => match.score >= 40)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);

    let preferenceTests: Record<string, boolean> = {};
    
    if (matches.length === 0) {
      const testableKeys = [
        'budget', 'condition', 'year-range', 'year',
        'rv-type', 'vehicle-type', 'type',
        'preferred-brands', 'sleeps', 'people',
        'length', 'max-length', 'must-have-features', 'features'
      ];
      
      for (const [key] of Object.entries(answers)) {
        if (!testableKeys.includes(key)) continue;
        
        const testAnswers = { ...answers };
        delete testAnswers[key];
        
        const testMatches = allVehicles
          .filter((vehicle) => passesHardFilters(vehicle, testAnswers))
          .map((vehicle) => calculateMatch(vehicle, testAnswers, questions))
          .filter((match) => match.score >= 40);
        
        preferenceTests[key] = testMatches.length === 0;
      }
    }

    return NextResponse.json({
      sessionId,
      shopType: session.shopType,
      zipCode: session.zipCode,
      distance: session.distance,
      matches,
      totalAnalyzed: allVehicles.length,
      answers,
      questions,
      preferenceTests,
    });
  } catch (error) {
    console.error("Results fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch results" }, { status: 500 });
  }
}
