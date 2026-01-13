import type { Express, Request, Response } from "express";
import { db } from "../db";
import {
  vehicles,
  dealers,
  vehiscoreVehicles,
  vehiscoreQuizSessions,
  vehiscoreVehicleInteractions,
  vehiscoreUserJourneys,
  vehiscoreSavedVehiscores,
  vehiscoreAdminSettings,
} from "@shared/schema";
import { eq, desc, sql, count, and, inArray } from "drizzle-orm";
import { getQuestionnaire, type QuestionConfig } from "@shared/vehiscore-questionnaire";
import type { ShopType } from "@shared/vehiscore-config";
import NodeCache from "node-cache";
import { v4 as uuidv4 } from "uuid";

// Cache for vehicle data (1 hour TTL)
const vehicleCache = new NodeCache({ stdTTL: 3600 });

// Middleware to check admin authentication
function requireAdmin(req: Request, res: Response, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  if (req.session.role !== "admin") {
    return res.status(403).json({ error: "Forbidden - Admin access required" });
  }

  next();
}

// Map native Searchshop vehicle to Vehiscore format
function mapVehicleToVehiscore(vehicle: any): any {
  // Combine all features into a single array
  const allFeatures = [
    ...(vehicle.features || []),
    ...(vehicle.standardFeatures || []),
    ...(vehicle.optionalFeatures || [])
  ].filter(Boolean);

  // Build rawData object with all the fields the matching algorithm checks
  const rawData = {
    id: vehicle.id,
    dealerId: vehicle.dealerId,
    title: vehicle.title,
    year: vehicle.year,
    make: vehicle.make,
    model: vehicle.model,
    rvType: vehicle.type, // Maps "type" to "rvType" for matching
    type: vehicle.type,
    condition: vehicle.condition,
    // Keep both price fields for matching algorithm
    advertisedPrice: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : null,
    retailPrice: vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : null,
    // Legacy price field for backward compatibility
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
    // Additional useful fields
    trim: vehicle.trim,
    doors: vehicle.doors,
    vin: vehicle.vin,
    stockNumber: vehicle.stockNumber,
  };

  // Return in the format expected by calculateMatch
  return {
    id: vehicle.id,
    name: vehicle.title,
    year: vehicle.year,
    price: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : (vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : 0),
    mileage: vehicle.mileage ? String(vehicle.mileage) : null,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    image: vehicle.imageUrls && vehicle.imageUrls.length > 0 ? vehicle.imageUrls[0] : null,
    shopType: vehicle.vertical || 'rv', // Use vehicle vertical, default to rv
    rawData: JSON.stringify(rawData),
  };
}

// Normalize type strings for comparison
function normalizeType(type: string): string {
  return type
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]/g, '');
}

// Feature matching synonyms and variations
// Maps quiz feature IDs to search terms that should match
const FEATURE_SYNONYMS: Record<string, string[]> = {
  'king-bed': ['king bed', 'king size bed', 'king master', 'king bedroom', 'king sleep'],
  'queen-bed': ['queen bed', 'queen size bed', 'queen master', 'queen bedroom', 'queen sleep'],
  'bunk-beds': ['bunk bed', 'bunk', 'bunks', 'bunkhouse'],
  'outdoor-kitchen': ['outdoor kitchen', 'outside kitchen', 'exterior kitchen', 'outdoor cooking', 'outside cooking'],
  'washer-dryer': ['washer', 'dryer', 'w/d', 'laundry', 'washer/dryer', 'washer dryer prep', 'w/d hookup', 'w/d prep'],
  'bath-and-half': ['bath and half', '1.5 bath', 'one and half bath', '1 1/2 bath'],
  'two-full-baths': ['two bath', '2 bath', 'dual bath', 'double bath', 'two full bath'],
  'fireplace': ['fireplace', 'fire place', 'electric fireplace', 'gas fireplace'],
  'central-vacuum': ['central vacuum', 'built-in vacuum', 'central vac'],
  'solar-panels': ['solar', 'solar panel', 'solar power', 'solar package', 'solar prep'],
  'generator': ['generator', 'gen', 'onan', 'cummins generator', 'onboard generator'],
};

// Smart feature matching with synonyms
function matchesFeature(userFeature: string, vehicleFeatures: string[], description?: string): { 
  matched: boolean; 
  confidence: number; // 0-100
  matchedIn: 'features' | 'description' | 'none';
} {
  // Get search terms for this feature (use synonyms if available, otherwise use the feature itself)
  const searchTerms = FEATURE_SYNONYMS[userFeature] || [userFeature.replace(/-/g, ' ')];
  
  // Normalize vehicle features for comparison
  const normalizedFeatures = vehicleFeatures.map(f => f.toLowerCase());
  
  // Check structured features first (highest confidence)
  for (const searchTerm of searchTerms) {
    const pattern = searchTerm.toLowerCase();
    
    // Check if any vehicle feature contains this search term
    const foundInFeatures = normalizedFeatures.some(vf => {
      // Use word boundary matching to avoid false positives
      // e.g., "king" should match "king bed" but not "parking"
      const words = vf.split(/\s+|[@~]/); // Split on spaces and special delimiters
      return words.some(word => word.includes(pattern) || pattern.includes(word));
    });
    
    if (foundInFeatures) {
      return { matched: true, confidence: 100, matchedIn: 'features' };
    }
  }
  
  // Check description as fallback (lower confidence)
  if (description) {
    const normalizedDescription = description.toLowerCase();
    
    for (const searchTerm of searchTerms) {
      const pattern = searchTerm.toLowerCase();
      
      // Check if description mentions this feature
      const words = normalizedDescription.split(/\s+/);
      const foundInDescription = words.some(word => 
        word.includes(pattern) || pattern.includes(word)
      );
      
      if (foundInDescription) {
        return { matched: true, confidence: 50, matchedIn: 'description' };
      }
    }
  }
  
  return { matched: false, confidence: 0, matchedIn: 'none' };
}

// Hard filters - vehicles must pass these to be considered
// Returns true if vehicle passes all hard constraints
function passesHardFilters(vehicle: any, answers: Record<string, any>): boolean {
  // If vehicle has no rawData, reject it (can't evaluate filters without data)
  if (!vehicle.rawData) return false;
  
  try {
    const rawData = JSON.parse(vehicle.rawData);
    
    // HARD FILTER: Budget range with 30% tolerance
    const budgetAnswer = answers["budget"];
    if (budgetAnswer && typeof budgetAnswer === 'object' && 'min' in budgetAnswer && 'max' in budgetAnswer) {
      let vehiclePrice = 0;
      if (rawData.advertisedPrice && rawData.advertisedPrice > 0) {
        vehiclePrice = rawData.advertisedPrice;
      } else if (rawData.retailPrice && rawData.retailPrice > 0) {
        vehiclePrice = rawData.retailPrice;
      }
      
      // If user specified budget but vehicle has no price, reject it
      if (vehiclePrice <= 0) {
        return false;
      }
      
      const minBudget = budgetAnswer.min;
      const maxBudget = budgetAnswer.max;
      const tolerance = 0.30; // 30% tolerance
      
      const absoluteMin = minBudget * (1 - tolerance);
      const absoluteMax = maxBudget * (1 + tolerance);
      
      // Reject if price is outside the tolerance range
      if (vehiclePrice < absoluteMin || vehiclePrice > absoluteMax) {
        return false;
      }
    }
    
    // HARD FILTER: Length range with 30% tolerance
    const lengthAnswer = answers["length"] || answers["max-length"];
    if (lengthAnswer && typeof lengthAnswer === 'object' && 'min' in lengthAnswer && 'max' in lengthAnswer) {
      const vehicleLength = rawData.length;
      
      // If user specified length but vehicle has no length, reject it
      if (!vehicleLength || vehicleLength <= 0) {
        return false;
      }
      
      const minLength = lengthAnswer.min;
      const maxLength = lengthAnswer.max;
      const tolerance = 0.30; // 30% tolerance
      
      const absoluteMin = minLength * (1 - tolerance);
      const absoluteMax = maxLength * (1 + tolerance);
      
      // Reject if length is outside the tolerance range
      if (vehicleLength < absoluteMin || vehicleLength > absoluteMax) {
        return false;
      }
    }
    
    // HARD FILTER: Vehicle type must match user's selection
    const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["type"];
    if (typeAnswer) {
      const vehicleType = rawData.rvType || rawData.type;
      
      // If user specified type but vehicle has no type, reject it
      if (!vehicleType) {
        return false;
      }
      
      let typeMatches = false;
      
      if (Array.isArray(typeAnswer)) {
        // Multi-select: check if vehicle type is in the selected types (normalized comparison)
        typeMatches = typeAnswer.some((t: string) => 
          normalizeType(vehicleType).includes(normalizeType(t)) ||
          normalizeType(t).includes(normalizeType(vehicleType))
        );
      } else if (typeof typeAnswer === 'string') {
        // Single select: use normalized comparison for type matching
        typeMatches = (
          normalizeType(vehicleType).includes(normalizeType(typeAnswer)) ||
          normalizeType(typeAnswer).includes(normalizeType(vehicleType))
        );
      }
      
      // Reject if vehicle type doesn't match user's preference
      if (!typeMatches) {
        return false;
      }
    }
    
    return true;
  } catch (e) {
    // If we can't parse rawData, reject the vehicle (can't evaluate filters)
    return false;
  }
}

// AI Matching Engine - Algorithmic scoring (0-100%)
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
  const criteriaBreakdown: Array<{
    criterion: string;
    userPreference: string;
    vehicleValue: string;
    match: 'perfect' | 'partial' | 'mismatch' | 'neutral';
    score: number;
    weight: number;
  }> = [];
  let totalScore = 0;
  let totalWeight = 0;

  // Budget matching (weight: 30)
  const budgetAnswer = answers["budget"];
  if (budgetAnswer && typeof budgetAnswer === 'object' && 'min' in budgetAnswer && 'max' in budgetAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      
      // Get vehicle price: use advertisedPrice if available, otherwise use retailPrice
      let vehiclePrice = 0;
      if (rawData.advertisedPrice && rawData.advertisedPrice > 0) {
        vehiclePrice = rawData.advertisedPrice;
      } else if (rawData.retailPrice && rawData.retailPrice > 0) {
        vehiclePrice = rawData.retailPrice;
      }
    
    if (vehiclePrice > 0) {
      let priceMatch = 0;
      const minBudget = budgetAnswer.min;
      const maxBudget = budgetAnswer.max;
      
      // Perfect match: price is within budget range
      if (vehiclePrice >= minBudget && vehiclePrice <= maxBudget) {
        priceMatch = 100;
      } 
      // Close match: within 20% of budget range
      else if (vehiclePrice < minBudget) {
        const diff = minBudget - vehiclePrice;
        const tolerance = minBudget * 0.2;
        priceMatch = Math.max(0, 100 - (diff / tolerance) * 100);
      } 
      else {
        const diff = vehiclePrice - maxBudget;
        const tolerance = maxBudget * 0.2;
        priceMatch = Math.max(0, 100 - (diff / tolerance) * 100);
      }
      
      totalScore += priceMatch * 0.3;
      totalWeight += 0.3;
      
      criteriaBreakdown.push({
        criterion: 'Budget',
        userPreference: `$${minBudget.toLocaleString()} - $${maxBudget.toLocaleString()}`,
        vehicleValue: `$${vehiclePrice.toLocaleString()}`,
        match: priceMatch >= 90 ? 'perfect' : priceMatch >= 40 ? 'partial' : 'mismatch',
        score: Math.round(priceMatch),
        weight: 30
      });
      
      if (priceMatch >= 90) {
        reasons.push(`Price is $${vehiclePrice.toLocaleString()} - right in your budget range`);
      } else if (priceMatch >= 40) {
        reasons.push(`Price is $${vehiclePrice.toLocaleString()} - close to your budget`);
      } else {
        if (vehiclePrice > maxBudget) {
          const diff = vehiclePrice - maxBudget;
          mismatches.push(`Price is $${diff.toLocaleString()} over your max budget of $${maxBudget.toLocaleString()}`);
        } else {
          const diff = minBudget - vehiclePrice;
          mismatches.push(`Price is $${diff.toLocaleString()} under your min budget of $${minBudget.toLocaleString()}`);
        }
      }
    } else {
      // If no price, give neutral score to not penalize
      totalScore += 50 * 0.3;
      totalWeight += 0.3;
      criteriaBreakdown.push({
        criterion: 'Budget',
        userPreference: `$${budgetAnswer.min.toLocaleString()} - $${budgetAnswer.max.toLocaleString()}`,
        vehicleValue: 'Call for Price',
        match: 'neutral',
        score: 50,
        weight: 30
      });
      mismatches.push("Price not listed - contact dealer for pricing");
    }
    } catch (e) {
      // Ignore JSON parse errors for rawData
    }
  }

  // Year matching (weight: 20)
  const yearAnswer = answers["year"] || answers["year-range"];
  if (yearAnswer && vehicle.year) {
    let yearMatch = 0;
    let minYear, maxYear;
    
    // Handle object format (budget type) with min/max
    if (typeof yearAnswer === 'object' && 'min' in yearAnswer && 'max' in yearAnswer) {
      minYear = yearAnswer.min;
      maxYear = yearAnswer.max;
      if (vehicle.year >= minYear && vehicle.year <= maxYear) {
        yearMatch = 100;
      } else {
        const closestBound = vehicle.year < minYear ? minYear : maxYear;
        yearMatch = Math.max(0, 100 - Math.abs(closestBound - vehicle.year) * 10);
      }
    }
    // Legacy: Handle single number format
    else if (typeof yearAnswer === 'number') {
      yearMatch = Math.max(0, 100 - Math.abs(yearAnswer - vehicle.year) * 10);
      minYear = maxYear = yearAnswer;
    }
    // Legacy: Handle array format [minYear, maxYear]
    else if (Array.isArray(yearAnswer) && yearAnswer.length === 2) {
      [minYear, maxYear] = yearAnswer;
      if (vehicle.year >= minYear && vehicle.year <= maxYear) {
        yearMatch = 100;
      } else {
        const closestBound = vehicle.year < minYear ? minYear : maxYear;
        yearMatch = Math.max(0, 100 - Math.abs(closestBound - vehicle.year) * 10);
      }
    }
    
    totalScore += yearMatch * 0.2;
    totalWeight += 0.2;
    
    criteriaBreakdown.push({
      criterion: 'Year Range',
      userPreference: minYear && maxYear ? `${minYear}-${maxYear}` : String(yearAnswer),
      vehicleValue: String(vehicle.year),
      match: yearMatch >= 90 ? 'perfect' : yearMatch >= 50 ? 'partial' : 'mismatch',
      score: Math.round(yearMatch),
      weight: 20
    });
    
    if (yearMatch >= 90) {
      reasons.push(`${vehicle.year} model year is within your preferred range`);
    } else if (yearMatch < 50 && minYear && maxYear) {
      if (vehicle.year < minYear) {
        mismatches.push(`${vehicle.year} model is older than your preferred range (${minYear}-${maxYear})`);
      } else {
        mismatches.push(`${vehicle.year} model is newer than your preferred range (${minYear}-${maxYear})`);
      }
    }
  }

  // Vehicle type matching (weight: 25)
  const typeAnswer = answers["rv-type"] || answers["vehicle-type"] || answers["type"];
  if (typeAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleType = rawData.rvType || rawData.type;
      
      let typeMatch = 0;
      const preferenceDisplay = Array.isArray(typeAnswer) ? typeAnswer.join(', ') : String(typeAnswer);
      
      if (Array.isArray(typeAnswer)) {
        // Multi-select: check if vehicle type is in the selected types (normalized comparison)
        const matchedType = typeAnswer.find((t: string) => 
          normalizeType(vehicleType || '').includes(normalizeType(t)) ||
          normalizeType(t).includes(normalizeType(vehicleType || ''))
        );
        if (matchedType) {
          typeMatch = 100;
          reasons.push(`This is a ${vehicleType} - one of your preferred types`);
        } else {
          mismatches.push(`This is a ${vehicleType}, but you selected: ${typeAnswer.join(', ')}`);
        }
      } else if (typeof typeAnswer === 'string') {
        // Use normalized comparison for type matching
        typeMatch = (
          normalizeType(vehicleType || '').includes(normalizeType(typeAnswer)) ||
          normalizeType(typeAnswer).includes(normalizeType(vehicleType || ''))
        ) ? 100 : 0;
        if (typeMatch === 100) {
          reasons.push(`This is a ${vehicleType} - your preferred type`);
        } else {
          mismatches.push(`This is a ${vehicleType}, but you wanted: ${typeAnswer}`);
        }
      }
      
      criteriaBreakdown.push({
        criterion: 'Vehicle Type',
        userPreference: preferenceDisplay,
        vehicleValue: vehicleType || 'Not specified',
        match: typeMatch === 100 ? 'perfect' : 'mismatch',
        score: Math.round(typeMatch),
        weight: 25
      });
      
      totalScore += typeMatch * 0.25;
      totalWeight += 0.25;
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Condition matching (weight: 15)
  const conditionAnswer = answers["condition"];
  if (conditionAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleCondition = rawData.condition?.toLowerCase();
      
      let conditionMatch = 0;
      const preferenceDisplay = Array.isArray(conditionAnswer) ? conditionAnswer.join(' or ') : 
                               conditionAnswer === 'either' ? 'New or Used' : String(conditionAnswer);
      
      if (conditionAnswer === 'either') {
        conditionMatch = 100;
        reasons.push(`This is a ${rawData.condition} vehicle`);
      } else if (Array.isArray(conditionAnswer)) {
        const matched = conditionAnswer.some((c: string) => 
          vehicleCondition?.includes(c.toLowerCase())
        );
        if (matched) {
          conditionMatch = 100;
          reasons.push(`This is a ${rawData.condition} vehicle - matches your preference`);
        } else {
          mismatches.push(`This is ${rawData.condition}, but you wanted: ${conditionAnswer.join(' or ')}`);
        }
      } else if (typeof conditionAnswer === 'string') {
        if (vehicleCondition?.includes(conditionAnswer.toLowerCase())) {
          conditionMatch = 100;
          reasons.push(`This is a ${rawData.condition} vehicle`);
        } else {
          mismatches.push(`This is ${rawData.condition}, but you wanted ${conditionAnswer}`);
        }
      }
      
      criteriaBreakdown.push({
        criterion: 'Condition',
        userPreference: preferenceDisplay,
        vehicleValue: rawData.condition || 'Not specified',
        match: conditionMatch === 100 ? 'perfect' : 'mismatch',
        score: Math.round(conditionMatch),
        weight: 15
      });
      
      totalScore += conditionMatch * 0.15;
      totalWeight += 0.15;
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Sleeps matching for RVs (weight: 15)
  const sleepsAnswer = answers["sleeps"] || answers["people"];
  if (sleepsAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleSleeps = rawData.sleeps;
      
      if (vehicleSleeps) {
        let sleepsMatch = 0;
        // Handle "flexible" answer
        const requiredSleeps = typeof sleepsAnswer === 'string' && sleepsAnswer.includes('+') 
          ? parseInt(sleepsAnswer) 
          : typeof sleepsAnswer === 'number' 
          ? sleepsAnswer 
          : sleepsAnswer === 'flexible' 
          ? 0 
          : parseInt(sleepsAnswer) || 0;
        
        const preferenceDisplay = sleepsAnswer === 'flexible' ? 'Flexible' : `${requiredSleeps}+ people`;
        
        if (sleepsAnswer === 'flexible' || vehicleSleeps >= requiredSleeps) {
          sleepsMatch = 100;
          reasons.push(`Sleeps ${vehicleSleeps} people comfortably`);
        } else {
          // Penalty for not enough sleeping capacity
          sleepsMatch = Math.max(0, 100 - ((requiredSleeps - vehicleSleeps) * 20));
          mismatches.push(`Sleeps only ${vehicleSleeps}, but you need space for ${requiredSleeps}`);
        }
        
        criteriaBreakdown.push({
          criterion: 'Sleeping Capacity',
          userPreference: preferenceDisplay,
          vehicleValue: `${vehicleSleeps} people`,
          match: sleepsMatch === 100 ? 'perfect' : sleepsMatch >= 50 ? 'partial' : 'mismatch',
          score: Math.round(sleepsMatch),
          weight: 15
        });
        
        totalScore += sleepsMatch * 0.15;
        totalWeight += 0.15;
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Length matching for RVs (weight: 10)
  const lengthAnswer = answers["length"] || answers["max-length"];
  if (lengthAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleLength = rawData.length;
      
      if (vehicleLength) {
        let lengthMatch = 0;
        let minLength, maxLength, preferenceDisplay;
        
        // Handle budget-type format with min/max
        if (typeof lengthAnswer === 'object' && 'min' in lengthAnswer && 'max' in lengthAnswer) {
          minLength = lengthAnswer.min;
          maxLength = lengthAnswer.max;
          preferenceDisplay = `${minLength}ft - ${maxLength}ft`;
          
          // Perfect match: vehicle length is within range
          if (vehicleLength >= minLength && vehicleLength <= maxLength) {
            lengthMatch = 100;
          } 
          // Close match: within 20% tolerance of range boundaries
          else if (vehicleLength < minLength) {
            const diff = minLength - vehicleLength;
            const tolerance = minLength * 0.2;
            lengthMatch = Math.max(0, 100 - (diff / tolerance) * 100);
          } 
          else {
            const diff = vehicleLength - maxLength;
            const tolerance = maxLength * 0.2;
            lengthMatch = Math.max(0, 100 - (diff / tolerance) * 100);
          }
        } 
        // Legacy: Handle single number as maximum length
        else if (typeof lengthAnswer === 'number') {
          maxLength = lengthAnswer;
          preferenceDisplay = `Up to ${maxLength}ft`;
          
          if (vehicleLength <= maxLength) {
            lengthMatch = 100;
          } else {
            lengthMatch = Math.max(0, 100 - ((vehicleLength - maxLength) * 5));
          }
        }
        
        criteriaBreakdown.push({
          criterion: 'Length Range',
          userPreference: preferenceDisplay || String(lengthAnswer),
          vehicleValue: `${vehicleLength}ft`,
          match: lengthMatch === 100 ? 'perfect' : lengthMatch >= 50 ? 'partial' : 'mismatch',
          score: Math.round(lengthMatch),
          weight: 10
        });
        
        totalScore += lengthMatch * 0.1;
        totalWeight += 0.1;
        
        if (lengthMatch === 100) {
          reasons.push(`${vehicleLength}ft length fits your range perfectly`);
        } else if (lengthMatch < 50 && minLength && maxLength) {
          if (vehicleLength < minLength) {
            mismatches.push(`${vehicleLength}ft is shorter than your preferred range (${minLength}ft - ${maxLength}ft)`);
          } else {
            mismatches.push(`${vehicleLength}ft is longer than your preferred range (${minLength}ft - ${maxLength}ft)`);
          }
        }
      } else {
        // Vehicle has no length data but user specified a preference
        // Give neutral score instead of skipping
        const neutralScore = 30; // Lower neutral score to reduce impact of missing data
        
        const preferenceDisplay = typeof lengthAnswer === 'object' && 'min' in lengthAnswer && 'max' in lengthAnswer
          ? `${lengthAnswer.min}ft - ${lengthAnswer.max}ft`
          : `Up to ${lengthAnswer}ft`;
        
        criteriaBreakdown.push({
          criterion: 'Length Range',
          userPreference: preferenceDisplay,
          vehicleValue: 'Length not specified',
          match: 'neutral',
          score: neutralScore,
          weight: 10
        });
        
        totalScore += neutralScore * 0.1;
        totalWeight += 0.1;
        
        mismatches.push("Length not specified in listing");
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Features matching (weight: 10) - Smart matching with synonyms
  const featuresAnswer = answers["must-have-features"] || answers["features"];
  if (Array.isArray(featuresAnswer) && featuresAnswer.length > 0 && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleFeatures = rawData.features || [];
      const description = rawData.description || '';
      
      // Use smart matching with synonym detection and description fallback
      const featureMatches = featuresAnswer.map((f: string) => 
        matchesFeature(f, vehicleFeatures, description)
      );
      
      const matchedFeatures = featureMatches.filter(m => m.matched);
      
      // Calculate weighted score based on confidence
      // Primary matches (in features) = 100% weight
      // Secondary matches (in description) = 50% weight
      const totalConfidence = featureMatches.reduce((sum, m) => 
        sum + (m.matched ? m.confidence : 0), 0
      );
      const maxConfidence = featuresAnswer.length * 100;
      const featureMatch = maxConfidence > 0 ? (totalConfidence / maxConfidence) * 100 : 0;
      
      // Count how many were found in structured features vs description
      const inFeatures = featureMatches.filter(m => m.matchedIn === 'features').length;
      const inDescription = featureMatches.filter(m => m.matchedIn === 'description').length;
      
      let vehicleValueDisplay = 'No matches';
      if (matchedFeatures.length > 0) {
        const parts = [];
        if (inFeatures > 0) parts.push(`${inFeatures} listed`);
        if (inDescription > 0) parts.push(`${inDescription} in description`);
        vehicleValueDisplay = `${matchedFeatures.length} of ${featuresAnswer.length} matched (${parts.join(', ')})`;
      }
      
      criteriaBreakdown.push({
        criterion: 'Must-Have Features',
        userPreference: featuresAnswer.join(', '),
        vehicleValue: vehicleValueDisplay,
        match: featureMatch === 100 ? 'perfect' : featureMatch >= 50 ? 'partial' : 'mismatch',
        score: Math.round(featureMatch),
        weight: 10
      });
      
      totalScore += featureMatch * 0.1;
      totalWeight += 0.1;
      
      if (matchedFeatures.length > 0) {
        if (inFeatures === matchedFeatures.length) {
          reasons.push(`Has ${matchedFeatures.length} of your must-have features`);
        } else if (inFeatures > 0 && inDescription > 0) {
          reasons.push(`Has ${inFeatures} listed features, ${inDescription} mentioned in description`);
        } else {
          reasons.push(`${matchedFeatures.length} features mentioned in description`);
        }
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Seating capacity matching for Autos (weight: 15)
  const seatingAnswer = answers["seating-capacity"];
  if (seatingAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleSeats = rawData.seats;
      
      if (vehicleSeats) {
        let seatingMatch = 0;
        const requiredSeats = typeof seatingAnswer === 'string' && seatingAnswer.includes('+') 
          ? parseInt(seatingAnswer) 
          : typeof seatingAnswer === 'number' 
          ? seatingAnswer 
          : parseInt(seatingAnswer) || 0;
        
        const preferenceDisplay = `${requiredSeats}+ seats`;
        
        if (vehicleSeats >= requiredSeats) {
          seatingMatch = 100;
          reasons.push(`Has ${vehicleSeats} seats - meets your needs`);
        } else {
          seatingMatch = Math.max(0, 100 - ((requiredSeats - vehicleSeats) * 25));
          mismatches.push(`Has only ${vehicleSeats} seats, but you need ${requiredSeats}`);
        }
        
        criteriaBreakdown.push({
          criterion: 'Seating Capacity',
          userPreference: preferenceDisplay,
          vehicleValue: `${vehicleSeats} seats`,
          match: seatingMatch === 100 ? 'perfect' : seatingMatch >= 50 ? 'partial' : 'mismatch',
          score: Math.round(seatingMatch),
          weight: 15
        });
        
        totalScore += seatingMatch * 0.15;
        totalWeight += 0.15;
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Mileage matching for used Autos (weight: 10)
  const mileageAnswer = answers["max-mileage"];
  if (mileageAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleMileage = rawData.mileage;
      
      if (vehicleMileage !== undefined && vehicleMileage !== null) {
        let mileageMatch = 0;
        let maxMileage: number;
        
        if (typeof mileageAnswer === 'object' && 'max' in mileageAnswer) {
          maxMileage = mileageAnswer.max;
        } else {
          maxMileage = typeof mileageAnswer === 'number' ? mileageAnswer : parseInt(mileageAnswer) || 200000;
        }
        
        const preferenceDisplay = `Under ${maxMileage.toLocaleString()} miles`;
        
        if (vehicleMileage <= maxMileage) {
          mileageMatch = 100;
          if (vehicleMileage < maxMileage * 0.5) {
            reasons.push(`Low mileage: ${vehicleMileage.toLocaleString()} miles`);
          }
        } else {
          const overBy = vehicleMileage - maxMileage;
          const tolerance = maxMileage * 0.2;
          mileageMatch = Math.max(0, 100 - (overBy / tolerance) * 100);
          mismatches.push(`${vehicleMileage.toLocaleString()} miles exceeds your ${maxMileage.toLocaleString()} max`);
        }
        
        criteriaBreakdown.push({
          criterion: 'Mileage',
          userPreference: preferenceDisplay,
          vehicleValue: `${vehicleMileage.toLocaleString()} miles`,
          match: mileageMatch === 100 ? 'perfect' : mileageMatch >= 50 ? 'partial' : 'mismatch',
          score: Math.round(mileageMatch),
          weight: 10
        });
        
        totalScore += mileageMatch * 0.1;
        totalWeight += 0.1;
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Fuel type matching (weight: 10)
  const fuelTypeAnswer = answers["fuel-type"];
  if (fuelTypeAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleFuelType = rawData.fuelType?.toLowerCase();
      
      if (vehicleFuelType) {
        let fuelMatch = 0;
        const fuelPrefs = Array.isArray(fuelTypeAnswer) ? fuelTypeAnswer : [fuelTypeAnswer];
        const preferenceDisplay = fuelPrefs.join(', ');
        
        // Normalize fuel type values
        const normalizedVehicleFuel = vehicleFuelType
          .replace('gasoline', 'gas')
          .replace('petrol', 'gas')
          .replace('plug-in hybrid', 'plug-in-hybrid')
          .replace('phev', 'plug-in-hybrid');
        
        const matched = fuelPrefs.some((f: string) => {
          const normalizedPref = f.toLowerCase();
          return normalizedVehicleFuel.includes(normalizedPref) || 
                 normalizedPref.includes(normalizedVehicleFuel);
        });
        
        if (matched || fuelPrefs.includes('no-preference')) {
          fuelMatch = 100;
          reasons.push(`${rawData.fuelType} engine - matches your preference`);
        } else {
          mismatches.push(`This is ${rawData.fuelType}, but you wanted: ${preferenceDisplay}`);
        }
        
        criteriaBreakdown.push({
          criterion: 'Fuel Type',
          userPreference: preferenceDisplay,
          vehicleValue: rawData.fuelType || 'Not specified',
          match: fuelMatch === 100 ? 'perfect' : 'mismatch',
          score: Math.round(fuelMatch),
          weight: 10
        });
        
        totalScore += fuelMatch * 0.1;
        totalWeight += 0.1;
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Drivetrain matching (weight: 5)
  const drivetrainAnswer = answers["drive-train"];
  if (drivetrainAnswer && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleDrivetrain = rawData.driveTrain?.toLowerCase();
      
      if (vehicleDrivetrain) {
        let driveMatch = 0;
        const drivePrefs = Array.isArray(drivetrainAnswer) ? drivetrainAnswer : [drivetrainAnswer];
        const preferenceDisplay = drivePrefs.map((d: string) => d.toUpperCase()).join(', ');
        
        const matched = drivePrefs.some((d: string) => {
          const normalizedPref = d.toLowerCase();
          return vehicleDrivetrain.includes(normalizedPref) || 
                 normalizedPref.includes(vehicleDrivetrain);
        });
        
        if (matched || drivePrefs.includes('no-preference')) {
          driveMatch = 100;
          reasons.push(`${rawData.driveTrain} drivetrain`);
        } else {
          driveMatch = 50; // Partial match - drivetrain is a soft preference
        }
        
        criteriaBreakdown.push({
          criterion: 'Drivetrain',
          userPreference: preferenceDisplay,
          vehicleValue: rawData.driveTrain || 'Not specified',
          match: driveMatch === 100 ? 'perfect' : 'partial',
          score: Math.round(driveMatch),
          weight: 5
        });
        
        totalScore += driveMatch * 0.05;
        totalWeight += 0.05;
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Transmission matching (weight: 5)
  const transmissionAnswer = answers["transmission"];
  if (transmissionAnswer && transmissionAnswer !== 'no-preference' && vehicle.rawData) {
    try {
      const rawData = JSON.parse(vehicle.rawData);
      const vehicleTransmission = rawData.transmission?.toLowerCase();
      
      if (vehicleTransmission) {
        let transMatch = 0;
        const preferenceDisplay = transmissionAnswer;
        
        const normalizedPref = transmissionAnswer.toLowerCase();
        const matched = vehicleTransmission.includes(normalizedPref) || 
                       normalizedPref.includes(vehicleTransmission);
        
        if (matched) {
          transMatch = 100;
          reasons.push(`${rawData.transmission} transmission`);
        } else {
          transMatch = 50; // Partial match - transmission is a soft preference
        }
        
        criteriaBreakdown.push({
          criterion: 'Transmission',
          userPreference: preferenceDisplay,
          vehicleValue: rawData.transmission || 'Not specified',
          match: transMatch === 100 ? 'perfect' : 'partial',
          score: Math.round(transMatch),
          weight: 5
        });
        
        totalScore += transMatch * 0.05;
        totalWeight += 0.05;
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  }

  // Normalize score to 0-100
  const finalScore = totalWeight > 0 ? Math.round(totalScore / totalWeight) : 0;

  // Ensure we always have at least one reason
  if (reasons.length === 0) {
    if (finalScore >= 70) {
      reasons.push("Good overall match based on your criteria");
    } else {
      reasons.push("Meets some of your requirements");
    }
  }

  // Add vehicle name as a reason if score is high
  if (finalScore >= 80 && reasons.length > 0) {
    reasons.unshift(`Excellent match - ${finalScore}% compatible with your needs`);
  }

  return {
    score: Math.min(100, Math.max(0, finalScore)),
    reasons: reasons.slice(0, 5), // Top 5 reasons
    mismatches: mismatches.slice(0, 3), // Top 3 mismatches
    criteriaBreakdown, // Complete breakdown of all evaluated criteria
  };
}

export function registerVehiscoreRoutes(app: Express) {
  
  // Get accurate match count for progress check (during quiz)
  app.post("/api/vehiscore/progress-count", async (req: Request, res: Response) => {
    try {
      const { shopType, zipCode, distance, answers, questions } = req.body;

      if (!shopType || !answers || !questions) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Get vehicles from cache or database
      let allVehicles = vehicleCache.get<any[]>(`vehicles_${shopType}`);
      if (!allVehicles) {
        // Support rv and auto from main vehicles table
        if (shopType === 'rv' || shopType === 'auto') {
          const rawVehicles = await db
            .select()
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, shopType),
              eq(vehicles.status, 'In Stock'),
              eq(vehicles.isActive, true),
              sql`array_length(${vehicles.imageUrls}, 1) > 1`,
              sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)`
            ))
            .limit(500);
          
          allVehicles = rawVehicles.map(mapVehicleToVehiscore);
          vehicleCache.set(`vehicles_${shopType}`, allVehicles);
        } else {
          allVehicles = await db.query.vehiscoreVehicles.findMany({
            where: eq(vehiscoreVehicles.shopType, shopType),
            limit: 100,
          });
          vehicleCache.set(`vehicles_${shopType}`, allVehicles);
        }
      }

      // Apply hard filters first, then calculate matches using the real matching algorithm
      const matches = allVehicles
        .filter((vehicle) => passesHardFilters(vehicle, answers))
        .map((vehicle) => calculateMatch(vehicle, answers, questions))
        .filter((match) => match.score >= 40);

      // If zero matches, test each preference to see which ones are blocking
      const preferenceTests: Record<string, boolean> = {};
      
      if (matches.length === 0) {
        const testableKeys = [
          'budget', 'condition', 'year-range', 'year',
          'rv-type', 'vehicle-type', 'type',
          'preferred-brands', 'sleeps', 'people',
          'length', 'max-length', 'must-have-features', 'features'
        ];
        
        for (const [key, value] of Object.entries(answers)) {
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

      res.json({
        count: matches.length,
        totalAnalyzed: allVehicles.length,
        preferenceTests: matches.length === 0 ? preferenceTests : undefined,
      });
    } catch (error) {
      console.error("Progress count error:", error);
      res.status(500).json({ error: "Failed to calculate progress count" });
    }
  });
  
  // Submit quiz and get results
  app.post("/api/vehiscore/submit-quiz", async (req: Request, res: Response) => {
    try {
      const { shopType, zipCode, distance, answers, questions } = req.body;

      if (!shopType || !answers || !questions) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Generate session ID
      const sessionId = uuidv4();

      // Get vehicles from cache or database (using native Searchshop inventory)
      let allVehicles = vehicleCache.get<any[]>(`vehicles_${shopType}`);
      if (!allVehicles) {
        // Support rv and auto from main vehicles table
        if (shopType === 'rv' || shopType === 'auto') {
          const rawVehicles = await db
            .select()
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, shopType),
              eq(vehicles.status, 'In Stock'),
              eq(vehicles.isActive, true),
              sql`array_length(${vehicles.imageUrls}, 1) > 1`, // Must have MORE than 1 image (at least 2)
              sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)` // Must have a valid price
            ))
            .limit(500); // Increased limit for more matches
          
          // Map to Vehiscore format
          allVehicles = rawVehicles.map(mapVehicleToVehiscore);
          vehicleCache.set(`vehicles_${shopType}`, allVehicles);
        } else {
          // Fall back to vehiscoreVehicles for other shop types (Phase 3B)
          allVehicles = await db.query.vehiscoreVehicles.findMany({
            where: eq(vehiscoreVehicles.shopType, shopType),
            limit: 100,
          });
          vehicleCache.set(`vehicles_${shopType}`, allVehicles);
        }
      }

      // Apply hard filters first, then calculate match scores for all vehicles
      const allMatches = allVehicles
        .filter((vehicle) => passesHardFilters(vehicle, answers))
        .map((vehicle) => {
          const match = calculateMatch(vehicle, answers, questions);
          return {
            vehicle,
            ...match,
          };
        });
      
      const matches = allMatches
        .filter((match) => match.score >= 40) // Show matches with 40%+ score (Phase 2 - more lenient)
        .sort((a, b) => b.score - a.score)
        .slice(0, 20); // Top 20 matches

      // Save session to database
      await db.insert(vehiscoreQuizSessions).values({
        sessionId,
        userId: req.session.userId || null,
        shopType,
        zipCode,
        distance,
        answers: JSON.stringify(answers),
        questions: JSON.stringify(questions),
        resultsCount: matches.length,
        topMatchScore: matches[0]?.score || 0,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      });

      // Track vehicle views
      for (const match of matches.slice(0, 5)) {
        await db.insert(vehiscoreVehicleInteractions).values({
          sessionId,
          vehicleId: match.vehicle.id,
          interactionType: "view",
          shopType,
        }).catch(() => {}); // Ignore errors
      }

      res.json({ sessionId, matches: matches.length });
    } catch (error) {
      console.error("Quiz submission error:", error);
      res.status(500).json({ error: "Failed to process quiz" });
    }
  });

  // Get quiz results
  app.get("/api/vehiscore/results/:sessionId", async (req: Request, res: Response) => {
    try {
      const { sessionId } = req.params;

      if (!sessionId) {
        return res.status(400).json({ error: "Session ID required" });
      }

      const session = await db.query.vehiscoreQuizSessions.findFirst({
        where: eq(vehiscoreQuizSessions.sessionId, sessionId),
      });

      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      const answers = JSON.parse(session.answers);
      const questions = session.questions ? JSON.parse(session.questions) : [];

      // Get vehicles and recalculate scores (using native Searchshop inventory)
      let allVehicles = vehicleCache.get<any[]>(`vehicles_${session.shopType}`);
      if (!allVehicles) {
        // Support rv and auto from main vehicles table
        if (session.shopType === 'rv' || session.shopType === 'auto') {
          const rawVehicles = await db
            .select()
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, session.shopType),
              eq(vehicles.status, 'In Stock'),
              eq(vehicles.isActive, true),
              sql`array_length(${vehicles.imageUrls}, 1) > 1`, // Must have MORE than 1 image (at least 2)
              sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)` // Must have a valid price
            ))
            .limit(500); // Increased limit for more matches
          
          // Map to Vehiscore format
          allVehicles = rawVehicles.map(mapVehicleToVehiscore);
          vehicleCache.set(`vehicles_${session.shopType}`, allVehicles);
        } else {
          // Fall back to vehiscoreVehicles for other shop types (Phase 3B)
          allVehicles = await db.query.vehiscoreVehicles.findMany({
            where: eq(vehiscoreVehicles.shopType, session.shopType),
            limit: 100,
          });
          vehicleCache.set(`vehicles_${session.shopType}`, allVehicles);
        }
      }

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
        .filter((match) => match.score >= 40) // Show matches with 40%+ score (Phase 2 - more lenient)
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);

      // Test each preference to see which ones are blocking matches
      const preferenceTests: Record<string, boolean> = {};
      
      if (matches.length === 0) {
        // Only test matching criteria that affect results
        // Skip: location params and purely informational questions
        const testableKeys = [
          'budget',           // Can expand budget
          'condition',        // Can accept new or used
          'year-range',       // Can expand year range
          'year',             // Legacy year field
          'rv-type',          // Primary criterion - type selection
          'vehicle-type',     // Primary criterion - type selection
          'type',             // Primary criterion - type selection
          'preferred-brands', // Can remove brand preference
          'sleeps',           // Can reduce sleeping capacity requirement
          'people',           // Legacy sleeps field
          'length',           // Can accept longer vehicles
          'max-length',       // Can accept longer vehicles
          'must-have-features', // Can skip feature requirements
          'features'          // Legacy features field
        ];
        
        // Test each testable preference by removing it and seeing if we get matches
        for (const [key, value] of Object.entries(answers)) {
          // Skip if not a testable preference
          if (!testableKeys.includes(key)) continue;
          
          const testAnswers = { ...answers };
          delete testAnswers[key];
          
          const testMatches = allVehicles
            .filter((vehicle) => passesHardFilters(vehicle, testAnswers))
            .map((vehicle) => calculateMatch(vehicle, testAnswers, questions))
            .filter((match) => match.score >= 40);
          
          // If removing this preference gives us matches, it was blocking (mark as false)
          // If it still doesn't give matches, it's not the issue (mark as true)
          preferenceTests[key] = testMatches.length === 0;
        }
      }

      res.json({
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
      res.status(500).json({ error: "Failed to fetch results" });
    }
  });

  // Phase 3E: Cross-Shop Recommendations
  app.get("/api/vehiscore/results/:sessionId/cross-shop", async (req: Request, res: Response) => {
    try {
      const { sessionId } = req.params;
      
      const session = await db.query.vehiscoreQuizSessions.findFirst({
        where: eq(vehiscoreQuizSessions.sessionId, sessionId),
      });

      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      const answers = JSON.parse(session.answers);
      const budget = answers.budget || 50000;
      const intent = answers.intent || 'exploring';
      
      // Cross-shop mapping logic based on current shop type and user preferences
      const crossShopRecommendations: Array<{ shopType: string; reason: string; priority: number }> = [];
      
      if (session.shopType === 'rv') {
        // RV users might be interested in...
        if (budget < 30000) {
          crossShopRecommendations.push({ 
            shopType: 'auto', 
            reason: 'Truck campers and SUVs for budget-friendly camping', 
            priority: 1 
          });
        }
        if (intent === 'recreation' || intent === 'weekend_trips') {
          crossShopRecommendations.push({ 
            shopType: 'atv', 
            reason: 'ATVs perfect for off-road adventures at your destination', 
            priority: 2 
          });
          crossShopRecommendations.push({ 
            shopType: 'boat', 
            reason: 'Boats for water recreation near camping sites', 
            priority: 3 
          });
        }
      } else if (session.shopType === 'atv') {
        // ATV users might be interested in...
        crossShopRecommendations.push({ 
          shopType: 'motorcycle', 
          reason: 'Motorcycles for on-road adventure riding', 
          priority: 1 
        });
        if (answers.terrain?.includes('snow') || answers.climate === 'cold') {
          crossShopRecommendations.push({ 
            shopType: 'snowmobile', 
            reason: 'Snowmobiles for winter terrain exploration', 
            priority: 2 
          });
        }
        if (intent === 'recreation') {
          crossShopRecommendations.push({ 
            shopType: 'pwc', 
            reason: 'PWCs for water-based recreational thrills', 
            priority: 3 
          });
        }
      } else if (session.shopType === 'boat') {
        // Boat users might be interested in...
        if (answers.waterType === 'freshwater' || intent === 'fishing') {
          crossShopRecommendations.push({ 
            shopType: 'rv', 
            reason: 'RVs perfect for extended fishing trips and camping near lakes', 
            priority: 1 
          });
        }
        crossShopRecommendations.push({ 
          shopType: 'pwc', 
          reason: 'PWCs for high-speed water recreation', 
          priority: 2 
        });
      } else if (session.shopType === 'motorcycle') {
        // Motorcycle users might be interested in...
        if (answers.type?.includes('cruiser') || answers.type?.includes('touring')) {
          crossShopRecommendations.push({ 
            shopType: 'rv', 
            reason: 'RVs for comfortable long-distance travel adventures', 
            priority: 1 
          });
        }
        crossShopRecommendations.push({ 
          shopType: 'atv', 
          reason: 'ATVs for off-road trail exploration', 
          priority: 2 
        });
      } else if (session.shopType === 'pwc') {
        // PWC users might be interested in...
        crossShopRecommendations.push({ 
          shopType: 'boat', 
          reason: 'Boats for extended water adventures and fishing', 
          priority: 1 
        });
        if (intent === 'recreation') {
          crossShopRecommendations.push({ 
            shopType: 'atv', 
            reason: 'ATVs for land-based recreational riding', 
            priority: 2 
          });
        }
      } else if (session.shopType === 'snowmobile') {
        // Snowmobile users might be interested in...
        crossShopRecommendations.push({ 
          shopType: 'atv', 
          reason: 'ATVs for summer trail riding and exploration', 
          priority: 1 
        });
        crossShopRecommendations.push({ 
          shopType: 'rv', 
          reason: 'RVs for winter camping near snowmobile trails', 
          priority: 2 
        });
      } else if (session.shopType === 'auto') {
        // Auto users might be interested in...
        if (answers.vehicleType?.includes('truck') || answers.towing === 'yes') {
          crossShopRecommendations.push({ 
            shopType: 'rv', 
            reason: 'Towable RVs perfect for weekend getaways', 
            priority: 1 
          });
          crossShopRecommendations.push({ 
            shopType: 'boat', 
            reason: 'Boats for towing to lakes and coastal areas', 
            priority: 2 
          });
        }
      }
      
      // Get sample vehicles from recommended shop types (limit 3 per type)
      const recommendations = await Promise.all(
        crossShopRecommendations.slice(0, 3).map(async (rec) => {
          let foundVehicles: any[] = [];
          
          if (rec.shopType === 'rv' || rec.shopType === 'auto') {
            // Get from live inventory for RVs and Autos
            const rawVehicles = await db
              .select()
              .from(vehicles)
              .where(and(
                eq(vehicles.vertical, rec.shopType),
                eq(vehicles.status, 'In Stock'),
                eq(vehicles.isActive, true),
                sql`array_length(${vehicles.imageUrls}, 1) > 1`, // Must have MORE than 1 image (at least 2)
                sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)` // Must have a valid price
              ))
              .limit(5);
            foundVehicles = rawVehicles.map(mapVehicleToVehiscore).slice(0, 3);
          } else {
            // Get from vehiscoreVehicles for other types
            foundVehicles = await db.query.vehiscoreVehicles.findMany({
              where: eq(vehiscoreVehicles.shopType, rec.shopType),
              limit: 3,
            });
          }
          
          return {
            shopType: rec.shopType,
            reason: rec.reason,
            vehicles: foundVehicles.map(v => ({
              id: v.id,
              name: v.name,
              year: v.year,
              price: v.price,
              image: v.image,
              shopType: v.shopType,
            })),
          };
        })
      );
      
      res.json({
        currentShopType: session.shopType,
        recommendations: recommendations.filter(r => r.vehicles.length > 0),
      });
    } catch (error) {
      console.error("Cross-shop recommendations error:", error);
      res.status(500).json({ error: "Failed to fetch cross-shop recommendations" });
    }
  });

  // Admin: Get session statistics
  app.get("/api/vehiscore/admin/session-stats", requireAdmin, async (req: Request, res: Response) => {
    try {
      const totalSessions = await db
        .select({ count: count() })
        .from(vehiscoreQuizSessions);

      const completedSessions = await db
        .select({ count: count() })
        .from(vehiscoreQuizSessions)
        .where(sql`${vehiscoreQuizSessions.resultsCount} > 0`);

      const avgScore = await db
        .select({ avg: sql<number>`AVG(${vehiscoreQuizSessions.topMatchScore})` })
        .from(vehiscoreQuizSessions)
        .where(sql`${vehiscoreQuizSessions.topMatchScore} > 0`);

      const shopTypeStats = await db
        .select({
          shopType: vehiscoreQuizSessions.shopType,
          count: count(),
        })
        .from(vehiscoreQuizSessions)
        .groupBy(vehiscoreQuizSessions.shopType)
        .orderBy(desc(count()));

      const recentSessions = await db.query.vehiscoreQuizSessions.findMany({
        orderBy: desc(vehiscoreQuizSessions.createdAt),
        limit: 10,
      });

      res.json({
        totalSessions: totalSessions[0]?.count || 0,
        completedSessions: completedSessions[0]?.count || 0,
        averageScore: Math.round(avgScore[0]?.avg || 0),
        topShopType: shopTypeStats[0]?.shopType || "N/A",
        recentSessions: recentSessions.map((s) => ({
          sessionId: s.sessionId,
          shopType: s.shopType,
          resultsCount: s.resultsCount,
          topMatchScore: s.topMatchScore,
          createdAt: s.createdAt,
        })),
      });
    } catch (error) {
      console.error("Session stats error:", error);
      res.status(500).json({ error: "Failed to fetch session stats" });
    }
  });

  // Admin: Get vehicle statistics
  app.get("/api/vehiscore/admin/vehicle-stats", requireAdmin, async (req: Request, res: Response) => {
    try {
      const totalVehicles = await db
        .select({ count: count() })
        .from(vehiscoreVehicles);

      const byShopType = await db
        .select({
          shopType: vehiscoreVehicles.shopType,
          count: count(),
        })
        .from(vehiscoreVehicles)
        .groupBy(vehiscoreVehicles.shopType);

      const lastSynced = await db.query.vehiscoreVehicles.findFirst({
        orderBy: desc(vehiscoreVehicles.lastSynced),
      });

      res.json({
        totalVehicles: totalVehicles[0]?.count || 0,
        byShopType: byShopType.reduce((acc, { shopType, count }) => {
          acc[shopType] = count;
          return acc;
        }, {} as Record<string, number>),
        lastSynced: lastSynced?.lastSynced || null,
      });
    } catch (error) {
      console.error("Vehicle stats error:", error);
      res.status(500).json({ error: "Failed to fetch vehicle stats" });
    }
  });

  // Phase 3C: Advanced Analytics - Completion Trends
  app.get("/api/vehiscore/admin/analytics/completion-trends", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { days = 30 } = req.query;
      
      // Calculate date threshold in JavaScript
      const daysAgo = new Date();
      daysAgo.setDate(daysAgo.getDate() - Number(days));
      
      // Get daily completion rates for the last N days
      const trends = await db
        .select({
          date: sql<string>`DATE(${vehiscoreQuizSessions.createdAt})`,
          total: count(),
          completed: sql<number>`COUNT(CASE WHEN ${vehiscoreQuizSessions.resultsCount} > 0 THEN 1 END)`,
        })
        .from(vehiscoreQuizSessions)
        .where(sql`${vehiscoreQuizSessions.createdAt} >= ${daysAgo}`)
        .groupBy(sql`DATE(${vehiscoreQuizSessions.createdAt})`)
        .orderBy(sql`DATE(${vehiscoreQuizSessions.createdAt})`);

      res.json({
        trends: trends.map(t => ({
          date: t.date,
          total: t.total,
          completed: t.completed,
          completionRate: t.total > 0 ? Math.round((t.completed / t.total) * 100) : 0,
        })),
      });
    } catch (error) {
      console.error("Completion trends error:", error);
      res.status(500).json({ error: "Failed to fetch completion trends" });
    }
  });

  // Phase 3C: Popular Answers Analysis
  app.get("/api/vehiscore/admin/analytics/popular-answers", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { shopType } = req.query;
      
      const sessions = await db
        .select({ answers: vehiscoreQuizSessions.answers })
        .from(vehiscoreQuizSessions)
        .where(shopType ? eq(vehiscoreQuizSessions.shopType, shopType as string) : sql`1=1`)
        .limit(1000);

      // Aggregate answer frequencies
      const answerFrequency: Record<string, Record<string, number>> = {};
      
      sessions.forEach(session => {
        try {
          const answers = JSON.parse(session.answers);
          Object.entries(answers).forEach(([questionId, answer]) => {
            if (!answerFrequency[questionId]) {
              answerFrequency[questionId] = {};
            }
            const answerStr = Array.isArray(answer) ? answer.join(',') : String(answer);
            answerFrequency[questionId][answerStr] = (answerFrequency[questionId][answerStr] || 0) + 1;
          });
        } catch (e) {
          // Skip invalid JSON
        }
      });

      res.json({ popularAnswers: answerFrequency });
    } catch (error) {
      console.error("Popular answers error:", error);
      res.status(500).json({ error: "Failed to analyze popular answers" });
    }
  });

  // Phase 3C: Conversion Tracking
  app.get("/api/vehiscore/admin/analytics/conversions", requireAdmin, async (req: Request, res: Response) => {
    try {
      const totalSessions = await db.select({ count: count() }).from(vehiscoreQuizSessions);
      const savedSearches = await db.select({ count: count() }).from(vehiscoreSavedVehiscores);
      const interactions = await db.select({ count: count() }).from(vehiscoreVehicleInteractions);
      
      const detailViews = await db
        .select({ count: count() })
        .from(vehiscoreVehicleInteractions)
        .where(eq(vehiscoreVehicleInteractions.interactionType, 'details_click'));

      res.json({
        totalSessions: totalSessions[0]?.count || 0,
        savedSearches: savedSearches[0]?.count || 0,
        totalInteractions: interactions[0]?.count || 0,
        detailViews: detailViews[0]?.count || 0,
        saveRate: totalSessions[0]?.count ? ((savedSearches[0]?.count || 0) / totalSessions[0].count) * 100 : 0,
        engagementRate: totalSessions[0]?.count ? ((interactions[0]?.count || 0) / totalSessions[0].count) * 100 : 0,
      });
    } catch (error) {
      console.error("Conversion tracking error:", error);
      res.status(500).json({ error: "Failed to fetch conversion data" });
    }
  });

  // Admin: Sync vehicles from Searchshop inventory (DEPRECATED - Phase 3A)
  // Note: Vehiscore now uses live inventory from main vehicles table for RVs
  // This endpoint is kept for backward compatibility and non-RV shop types
  app.post("/api/vehiscore/admin/sync-vehicles", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Count current live RV inventory
      const liveInventory = await db
        .select({ count: count() })
        .from(vehicles)
        .where(eq(vehicles.status, 'In Stock'));
      
      const liveCount = liveInventory[0]?.count || 0;
      
      res.json({ 
        success: true,
        phase: 'Phase 3A: Native Inventory Integration',
        message: 'Vehiscore now uses live inventory from the main vehicles table for RVs. Manual syncing is no longer required.',
        liveInventoryCount: liveCount,
        info: {
          integration: 'Native (real-time)',
          shopTypes: {
            rv: `Live inventory (${liveCount} vehicles)`,
            other: 'Manual sync still available via vehiscoreVehicles table',
          },
          benefits: [
            'Real-time updates when dealers add/remove vehicles',
            'No manual syncing required',
            'Single source of truth',
            'Automatic inventory management',
          ],
        },
      });
    } catch (error) {
      console.error("Inventory check error:", error);
      res.status(500).json({ error: "Failed to check inventory status" });
    }
  });

  // ==================== Saved Vehiscores Endpoints ====================

  // Save a Vehiscore search
  app.post("/api/vehiscore/saved", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Must be logged in to save searches" });
      }

      const { name, sessionId } = req.body;

      if (!name || !sessionId) {
        return res.status(400).json({ error: "Name and sessionId are required" });
      }

      // Get the session to extract answers and match data
      const [session] = await db
        .select()
        .from(vehiscoreQuizSessions)
        .where(eq(vehiscoreQuizSessions.sessionId, sessionId))
        .limit(1);

      if (!session) {
        return res.status(404).json({ error: "Quiz session not found" });
      }

      // Create saved Vehiscore
      const [savedVehiscore] = await db
        .insert(vehiscoreSavedVehiscores)
        .values({
          userId: req.session.userId,
          name,
          shopType: session.shopType,
          answers: session.answers, // Store the answers JSON
          matchCount: session.resultsCount || 0,
          matchSessionId: sessionId,
        })
        .returning();

      res.json({ savedVehiscore });
    } catch (error) {
      console.error("Error saving Vehiscore:", error);
      res.status(500).json({ error: "Failed to save Vehiscore" });
    }
  });

  // Get all saved Vehiscores for the current user
  app.get("/api/vehiscore/saved", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Must be logged in to view saved searches" });
      }

      const savedVehiscores = await db
        .select()
        .from(vehiscoreSavedVehiscores)
        .where(eq(vehiscoreSavedVehiscores.userId, req.session.userId))
        .orderBy(desc(vehiscoreSavedVehiscores.createdAt));

      res.json({ savedVehiscores });
    } catch (error) {
      console.error("Error fetching saved Vehiscores:", error);
      res.status(500).json({ error: "Failed to fetch saved Vehiscores" });
    }
  });

  // Delete a saved Vehiscore
  app.delete("/api/vehiscore/saved/:id", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Must be logged in" });
      }

      const { id } = req.params;

      // Verify ownership before deleting
      const [saved] = await db
        .select()
        .from(vehiscoreSavedVehiscores)
        .where(eq(vehiscoreSavedVehiscores.id, id))
        .limit(1);

      if (!saved) {
        return res.status(404).json({ error: "Saved Vehiscore not found" });
      }

      if (saved.userId !== req.session.userId) {
        return res.status(403).json({ error: "Not authorized to delete this search" });
      }

      await db
        .delete(vehiscoreSavedVehiscores)
        .where(eq(vehiscoreSavedVehiscores.id, id));

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting saved Vehiscore:", error);
      res.status(500).json({ error: "Failed to delete saved Vehiscore" });
    }
  });

  // Re-run a saved Vehiscore to get current matches
  app.post("/api/vehiscore/saved/:id/rerun", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Must be logged in" });
      }

      const { id } = req.params;

      // Get the saved Vehiscore
      const [saved] = await db
        .select()
        .from(vehiscoreSavedVehiscores)
        .where(eq(vehiscoreSavedVehiscores.id, id))
        .limit(1);

      if (!saved) {
        return res.status(404).json({ error: "Saved Vehiscore not found" });
      }

      if (saved.userId !== req.session.userId) {
        return res.status(403).json({ error: "Not authorized to access this search" });
      }

      // Parse the saved answers
      const answers = JSON.parse(saved.answers);
      const shopType = saved.shopType as ShopType;

      // Get questionnaire for this shop type
      const questions = getQuestionnaire(shopType);

      // Get all vehicles for this shop type (use cache if available, native inventory)
      const cacheKey = `vehicles_${shopType}`;
      let allVehicles = vehicleCache.get<any[]>(cacheKey);

      if (!allVehicles) {
        // Support rv and auto from main vehicles table
        if (shopType === 'rv' || shopType === 'auto') {
          const rawVehicles = await db
            .select()
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, shopType),
              eq(vehicles.status, 'In Stock'),
              eq(vehicles.isActive, true),
              sql`array_length(${vehicles.imageUrls}, 1) > 1`, // Must have MORE than 1 image (at least 2)
              sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)` // Must have a valid price
            ))
            .limit(500); // Increased limit for more matches
          
          // Map to Vehiscore format
          allVehicles = rawVehicles.map(mapVehicleToVehiscore);
          if (allVehicles.length > 0) {
            vehicleCache.set(cacheKey, allVehicles);
          }
        } else {
          // Fall back to vehiscoreVehicles for other shop types (Phase 3B)
          allVehicles = await db
            .select()
            .from(vehiscoreVehicles)
            .where(eq(vehiscoreVehicles.shopType, shopType))
            .limit(100);
          
          if (allVehicles.length > 0) {
            vehicleCache.set(cacheKey, allVehicles);
          }
        }
      }

      // Calculate matches using the same logic as quiz submission
      const matches = allVehicles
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

      // Update the match count
      await db
        .update(vehiscoreSavedVehiscores)
        .set({ 
          matchCount: matches.length,
          updatedAt: new Date()
        })
        .where(eq(vehiscoreSavedVehiscores.id, id));

      res.json({ 
        matches,
        matchCount: matches.length,
        totalAnalyzed: allVehicles.length
      });
    } catch (error) {
      console.error("Error re-running saved Vehiscore:", error);
      res.status(500).json({ error: "Failed to re-run saved Vehiscore" });
    }
  });

  // ============================================
  // SCORING CONFIGURATION ENDPOINTS
  // ============================================

  // Default scoring configuration
  const DEFAULT_SCORING_CONFIG = {
    criteria: [
      { id: 'budget', label: 'Budget', weight: 30, isHardFilter: true, tolerance: 30, enabled: true, description: 'Price must be within budget range ± tolerance' },
      { id: 'rv-type', label: 'Vehicle Type', weight: 25, isHardFilter: true, tolerance: 0, enabled: true, description: 'Type must match selected types' },
      { id: 'year-range', label: 'Year Range', weight: 20, isHardFilter: false, tolerance: 0, enabled: true, description: 'Model year preference' },
      { id: 'condition', label: 'Condition', weight: 15, isHardFilter: false, tolerance: 0, enabled: true, description: 'New, Used, or Either' },
      { id: 'sleeps', label: 'Sleeping Capacity', weight: 15, isHardFilter: false, tolerance: 0, enabled: true, description: 'Number of people vehicle sleeps' },
      { id: 'length', label: 'Length', weight: 10, isHardFilter: true, tolerance: 30, enabled: true, description: 'Length must be within range ± tolerance' },
      { id: 'features', label: 'Features', weight: 10, isHardFilter: false, tolerance: 0, enabled: true, description: 'Optional amenities and features' },
      { id: 'fuel-type', label: 'Fuel Type', weight: 5, isHardFilter: false, tolerance: 0, enabled: true, description: 'Gas, Diesel, or No Preference (motorhomes only)' },
      { id: 'preferred-brands', label: 'Preferred Brands', weight: 5, isHardFilter: false, tolerance: 0, enabled: true, description: 'Optional brand preferences' },
    ],
    featureSynonyms: FEATURE_SYNONYMS,
    minimumMatchScore: 40,
    maxResults: 20,
  };

  // Cache for scoring config
  let scoringConfigCache: typeof DEFAULT_SCORING_CONFIG | null = null;

  // Helper to get scoring config (with caching)
  async function getScoringConfig(): Promise<typeof DEFAULT_SCORING_CONFIG> {
    if (scoringConfigCache) {
      return scoringConfigCache;
    }

    try {
      const setting = await db
        .select()
        .from(vehiscoreAdminSettings)
        .where(eq(vehiscoreAdminSettings.key, 'scoring_config'))
        .limit(1);

      if (setting.length > 0) {
        scoringConfigCache = JSON.parse(setting[0].value);
        return scoringConfigCache!;
      }
    } catch (e) {
      console.error("Error loading scoring config:", e);
    }

    return DEFAULT_SCORING_CONFIG;
  }

  // GET /api/vehiscore/admin/scoring-config - Get current scoring configuration
  app.get("/api/vehiscore/admin/scoring-config", requireAdmin, async (req: Request, res: Response) => {
    try {
      const config = await getScoringConfig();
      res.json(config);
    } catch (error) {
      console.error("Error fetching scoring config:", error);
      res.status(500).json({ error: "Failed to fetch scoring configuration" });
    }
  });

  // PUT /api/vehiscore/admin/scoring-config - Update scoring configuration
  app.put("/api/vehiscore/admin/scoring-config", requireAdmin, async (req: Request, res: Response) => {
    try {
      const newConfig = req.body;

      // Validate that weights sum correctly for enabled criteria
      const enabledCriteria = newConfig.criteria.filter((c: any) => c.enabled);
      const totalWeight = enabledCriteria.reduce((sum: number, c: any) => sum + c.weight, 0);
      
      // Allow some flexibility (90-110% range due to rounding)
      if (totalWeight < 90 || totalWeight > 150) {
        return res.status(400).json({ 
          error: `Total weight of enabled criteria should be around 100%. Currently: ${totalWeight}%` 
        });
      }

      // Check if setting already exists
      const existing = await db
        .select()
        .from(vehiscoreAdminSettings)
        .where(eq(vehiscoreAdminSettings.key, 'scoring_config'))
        .limit(1);

      if (existing.length > 0) {
        // Update existing
        await db
          .update(vehiscoreAdminSettings)
          .set({
            value: JSON.stringify(newConfig),
            updatedAt: new Date(),
          })
          .where(eq(vehiscoreAdminSettings.key, 'scoring_config'));
      } else {
        // Insert new
        await db.insert(vehiscoreAdminSettings).values({
          key: 'scoring_config',
          value: JSON.stringify(newConfig),
          description: 'Vehiscore matching algorithm weights and settings',
        });
      }

      // Clear cache
      scoringConfigCache = null;

      res.json({ success: true, config: newConfig });
    } catch (error) {
      console.error("Error updating scoring config:", error);
      res.status(500).json({ error: "Failed to update scoring configuration" });
    }
  });

  // POST /api/vehiscore/admin/scoring-config/reset - Reset to defaults
  app.post("/api/vehiscore/admin/scoring-config/reset", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Delete existing config
      await db
        .delete(vehiscoreAdminSettings)
        .where(eq(vehiscoreAdminSettings.key, 'scoring_config'));

      // Clear cache
      scoringConfigCache = null;

      res.json({ success: true, config: DEFAULT_SCORING_CONFIG });
    } catch (error) {
      console.error("Error resetting scoring config:", error);
      res.status(500).json({ error: "Failed to reset scoring configuration" });
    }
  });
}
