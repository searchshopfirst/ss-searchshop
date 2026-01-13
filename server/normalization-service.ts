import { db } from "./db";
import {
  vehicles,
  rvTypes,
  rvTypeAliases,
  rvMakes,
  rvMakeAliases,
  rvModels,
  rvModelAliases,
  rvFloorplans,
  rvFloorplanAliases,
  boatTypes,
  boatTypeAliases,
  boatMakes,
  boatMakeAliases,
  boatModels,
  boatModelAliases,
  cycleTypes,
  cycleTypeAliases,
  cycleMakes,
  cycleMakeAliases,
  cycleModels,
  cycleModelAliases,
  atvTypes,
  atvTypeAliases,
  atvMakes,
  atvMakeAliases,
  atvModels,
  atvModelAliases,
  autoTypes,
  autoTypeAliases,
  autoMakes,
  autoMakeAliases,
  autoModels,
  autoModelAliases,
  snowmobileTypes,
  snowmobileTypeAliases,
  snowmobileMakes,
  snowmobileMakeAliases,
  snowmobileModels,
  snowmobileModelAliases,
  unmatchedValues,
  vehicleConditions,
  vehicleConditionAliases,
  fuelTypes,
  fuelTypeAliases,
  exteriorColors,
  exteriorColorAliases,
  interiorColors,
  interiorColorAliases,
  type InsertUnmatchedValue,
  type InsertRvMake,
  type InsertRvMakeAlias,
  type InsertRvModel,
  type InsertRvModelAlias,
  type InsertRvFloorplan,
  type InsertRvFloorplanAlias,
} from "@shared/schema";
import { eq, ilike, or, sql, and, desc } from "drizzle-orm";

/**
 * Levenshtein distance algorithm for fuzzy string matching
 * Returns the minimum number of edits needed to transform s1 into s2
 */
function levenshteinDistance(s1: string, s2: string): number {
  const len1 = s1.length;
  const len2 = s2.length;
  const matrix: number[][] = [];

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[len1][len2];
}

/**
 * Calculate similarity score between two strings (0 to 1)
 * Uses normalized Levenshtein distance
 */
function calculateSimilarity(s1: string, s2: string): number {
  const distance = levenshteinDistance(s1.toLowerCase(), s2.toLowerCase());
  const maxLen = Math.max(s1.length, s2.length);
  return maxLen === 0 ? 1 : (maxLen - distance) / maxLen;
}

/**
 * Convert text to proper title case
 * Handles special cases like "RV", acronyms, and common abbreviations
 */
function toTitleCase(text: string): string {
  // Words that should remain uppercase
  const uppercaseWords = new Set(['RV', 'USA', 'LLC', 'INC', 'LTD', 'CO', 'USA']);
  
  // Words that should remain lowercase (unless first word)
  const lowercaseWords = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
  
  const words = text.trim().split(/\s+/);
  
  return words.map((word, index) => {
    // Check if it's an uppercase acronym that should stay uppercase
    if (uppercaseWords.has(word.toUpperCase())) {
      return word.toUpperCase();
    }
    
    // First word is always capitalized
    if (index === 0) {
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }
    
    // Check if it's a lowercase connecting word
    if (lowercaseWords.has(word.toLowerCase())) {
      return word.toLowerCase();
    }
    
    // Default: capitalize first letter, lowercase rest
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(' ');
}

export class NormalizationService {
  /**
   * Normalize Type with fuzzy matching and auto-learning
   * Routes to vertical-specific normalization methods
   */
  async normalizeType(rawType: string | null, vertical: string = 'rv'): Promise<string | null> {
    switch (vertical) {
      case 'boat':
        return this.normalizeBoatType(rawType);
      case 'cycle':
        return this.normalizeCycleType(rawType);
      case 'atv':
        return this.normalizeAtvType(rawType);
      case 'auto':
        return this.normalizeAutoType(rawType);
      case 'snowmobile':
        return this.normalizeSnowmobileType(rawType);
      default:
        return this.normalizeRvType(rawType);
    }
  }

  /**
   * Normalize Make with fuzzy matching and auto-learning
   * Routes to vertical-specific normalization methods
   */
  async normalizeMake(rawMake: string | null, vertical: string = 'rv'): Promise<string | null> {
    switch (vertical) {
      case 'boat':
        return this.normalizeBoatMake(rawMake);
      case 'cycle':
        return this.normalizeCycleMake(rawMake);
      case 'atv':
        return this.normalizeAtvMake(rawMake);
      case 'auto':
        return this.normalizeAutoMake(rawMake);
      case 'snowmobile':
        return this.normalizeSnowmobileMake(rawMake);
      default:
        return this.normalizeRvMake(rawMake);
    }
  }

  /**
   * Normalize Model with fuzzy matching and auto-learning
   * Routes to vertical-specific normalization methods
   */
  async normalizeModel(rawModel: string | null, makeId: string | null, vertical: string = 'rv'): Promise<string | null> {
    switch (vertical) {
      case 'boat':
        return this.normalizeBoatModel(rawModel, makeId);
      case 'cycle':
        return this.normalizeCycleModel(rawModel, makeId);
      case 'atv':
        return this.normalizeAtvModel(rawModel, makeId);
      case 'auto':
        return this.normalizeAutoModel(rawModel, makeId);
      case 'snowmobile':
        return this.normalizeSnowmobileModel(rawModel, makeId);
      default:
        return this.normalizeRvModel(rawModel, makeId);
    }
  }

  /**
   * Normalize RV Type with fuzzy matching and auto-learning
   */
  private async normalizeRvType(rawType: string | null): Promise<string | null> {
    if (!rawType || rawType.trim() === '') return null;

    const cleanType = toTitleCase(rawType.trim());
    const lowerType = cleanType.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        rvTypeId: rvTypeAliases.rvTypeId,
      })
      .from(rvTypeAliases)
      .where(sql`LOWER(${rvTypeAliases.aliasText}) = ${lowerType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].rvTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        rvTypeId: rvTypeAliases.rvTypeId,
        aliasText: rvTypeAliases.aliasText,
      })
      .from(rvTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.rvTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(rvTypeAliases).values({
          rvTypeId: bestMatch.id,
          aliasText: cleanType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned RV type alias: "${cleanType}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('type', cleanType, 'rv');
    return null;
  }

  /**
   * Normalize RV Make with fuzzy matching and auto-learning
   */
  private async normalizeRvMake(rawMake: string | null): Promise<string | null> {
    if (!rawMake || rawMake.trim() === '') return null;

    const cleanMake = toTitleCase(rawMake.trim());
    const lowerMake = cleanMake.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        rvMakeId: rvMakeAliases.rvMakeId,
      })
      .from(rvMakeAliases)
      .where(sql`LOWER(${rvMakeAliases.aliasText}) = ${lowerMake}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].rvMakeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        rvMakeId: rvMakeAliases.rvMakeId,
        aliasText: rvMakeAliases.aliasText,
      })
      .from(rvMakeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanMake, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.rvMakeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(rvMakeAliases).values({
          rvMakeId: bestMatch.id,
          aliasText: cleanMake,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned RV make alias: "${cleanMake}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - check if we should auto-create this make
    // (If it appears in feeds, it's likely a valid make)
    const newMakeId = await this.autoCreateMake(cleanMake);
    if (newMakeId) {
      return newMakeId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('make', cleanMake, 'rv');
    return null;
  }

  /**
   * Normalize RV Model with fuzzy matching and auto-learning
   * Requires makeId for context
   */
  private async normalizeRvModel(rawModel: string | null, makeId: string | null): Promise<string | null> {
    if (!rawModel || rawModel.trim() === '' || !makeId) return null;

    const cleanModel = toTitleCase(rawModel.trim());
    const lowerModel = cleanModel.toLowerCase();

    // 1. Exact match within this make's models
    const exactMatch = await db
      .select({
        rvModelId: rvModelAliases.rvModelId,
      })
      .from(rvModelAliases)
      .innerJoin(rvModels, eq(rvModelAliases.rvModelId, rvModels.id))
      .where(
        and(
          eq(rvModels.rvMakeId, makeId),
          sql`LOWER(${rvModelAliases.aliasText}) = ${lowerModel}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].rvModelId;
    }

    // 2. Fuzzy match within this make's models
    const makeModels = await db
      .select({
        rvModelId: rvModelAliases.rvModelId,
        aliasText: rvModelAliases.aliasText,
      })
      .from(rvModelAliases)
      .innerJoin(rvModels, eq(rvModelAliases.rvModelId, rvModels.id))
      .where(eq(rvModels.rvMakeId, makeId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of makeModels) {
      const score = calculateSimilarity(cleanModel, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.rvModelId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(rvModelAliases).values({
          rvModelId: bestMatch.id,
          aliasText: cleanModel,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned RV model alias: "${cleanModel}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create model for this make
    const newModelId = await this.autoCreateModel(cleanModel, makeId);
    if (newModelId) {
      return newModelId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('model', cleanModel, 'rv');
    return null;
  }

  /**
   * Normalize Floorplan with fuzzy matching and auto-learning
   * Requires modelId for context
   */
  async normalizeFloorplan(rawFloorplan: string | null, modelId: string | null): Promise<string | null> {
    // Track missing floorplan data as unmatched
    if (!rawFloorplan || rawFloorplan.trim() === '') {
      await this.trackUnmatched('floorplan', '(blank)', 'rv');
      return null;
    }
    
    if (!modelId) return null;

    const cleanFloorplan = toTitleCase(rawFloorplan.trim());
    const lowerFloorplan = cleanFloorplan.toLowerCase();

    // 1. Exact match within this model's floorplans
    const exactMatch = await db
      .select({
        rvFloorplanId: rvFloorplanAliases.rvFloorplanId,
      })
      .from(rvFloorplanAliases)
      .innerJoin(rvFloorplans, eq(rvFloorplanAliases.rvFloorplanId, rvFloorplans.id))
      .where(
        and(
          eq(rvFloorplans.rvModelId, modelId),
          sql`LOWER(${rvFloorplanAliases.aliasText}) = ${lowerFloorplan}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].rvFloorplanId;
    }

    // 2. Fuzzy match within this model's floorplans
    const modelFloorplans = await db
      .select({
        rvFloorplanId: rvFloorplanAliases.rvFloorplanId,
        aliasText: rvFloorplanAliases.aliasText,
      })
      .from(rvFloorplanAliases)
      .innerJoin(rvFloorplans, eq(rvFloorplanAliases.rvFloorplanId, rvFloorplans.id))
      .where(eq(rvFloorplans.rvModelId, modelId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of modelFloorplans) {
      const score = calculateSimilarity(cleanFloorplan, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.rvFloorplanId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(rvFloorplanAliases).values({
          rvFloorplanId: bestMatch.id,
          aliasText: cleanFloorplan,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned floorplan alias: "${cleanFloorplan}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create floorplan for this model
    const newFloorplanId = await this.autoCreateFloorplan(cleanFloorplan, modelId);
    if (newFloorplanId) {
      return newFloorplanId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('floorplan', cleanFloorplan, 'rv');
    return null;
  }

  /**
   * Normalize Boat Type with fuzzy matching and auto-learning
   */
  async normalizeBoatType(rawType: string | null): Promise<string | null> {
    if (!rawType || rawType.trim() === '') return null;

    const cleanType = toTitleCase(rawType.trim());
    const lowerType = cleanType.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        boatTypeId: boatTypeAliases.boatTypeId,
      })
      .from(boatTypeAliases)
      .where(sql`LOWER(${boatTypeAliases.aliasText}) = ${lowerType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].boatTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        boatTypeId: boatTypeAliases.boatTypeId,
        aliasText: boatTypeAliases.aliasText,
      })
      .from(boatTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.boatTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(boatTypeAliases).values({
          boatTypeId: bestMatch.id,
          aliasText: cleanType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned boat type alias: "${cleanType}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('type', cleanType, 'boat');
    return null;
  }

  /**
   * Normalize Boat Make with fuzzy matching and auto-learning
   */
  async normalizeBoatMake(rawMake: string | null): Promise<string | null> {
    if (!rawMake || rawMake.trim() === '') return null;

    const cleanMake = toTitleCase(rawMake.trim());
    const lowerMake = cleanMake.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        boatMakeId: boatMakeAliases.boatMakeId,
      })
      .from(boatMakeAliases)
      .where(sql`LOWER(${boatMakeAliases.aliasText}) = ${lowerMake}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].boatMakeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        boatMakeId: boatMakeAliases.boatMakeId,
        aliasText: boatMakeAliases.aliasText,
      })
      .from(boatMakeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanMake, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.boatMakeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(boatMakeAliases).values({
          boatMakeId: bestMatch.id,
          aliasText: cleanMake,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned boat make alias: "${cleanMake}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create make
    const newMakeId = await this.autoCreateBoatMake(cleanMake);
    if (newMakeId) {
      return newMakeId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('make', cleanMake, 'boat');
    return null;
  }

  /**
   * Normalize Boat Model with fuzzy matching and auto-learning
   * Requires makeId for context
   */
  async normalizeBoatModel(rawModel: string | null, makeId: string | null): Promise<string | null> {
    if (!rawModel || rawModel.trim() === '' || !makeId) return null;

    const cleanModel = toTitleCase(rawModel.trim());
    const lowerModel = cleanModel.toLowerCase();

    // 1. Exact match within this make's models
    const exactMatch = await db
      .select({
        boatModelId: boatModelAliases.boatModelId,
      })
      .from(boatModelAliases)
      .innerJoin(boatModels, eq(boatModelAliases.boatModelId, boatModels.id))
      .where(
        and(
          eq(boatModels.boatMakeId, makeId),
          sql`LOWER(${boatModelAliases.aliasText}) = ${lowerModel}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].boatModelId;
    }

    // 2. Fuzzy match within this make's models
    const makeModels = await db
      .select({
        boatModelId: boatModelAliases.boatModelId,
        aliasText: boatModelAliases.aliasText,
      })
      .from(boatModelAliases)
      .innerJoin(boatModels, eq(boatModelAliases.boatModelId, boatModels.id))
      .where(eq(boatModels.boatMakeId, makeId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of makeModels) {
      const score = calculateSimilarity(cleanModel, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.boatModelId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(boatModelAliases).values({
          boatModelId: bestMatch.id,
          aliasText: cleanModel,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned boat model alias: "${cleanModel}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create model for this make
    const newModelId = await this.autoCreateBoatModel(cleanModel, makeId);
    if (newModelId) {
      return newModelId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('model', cleanModel, 'boat');
    return null;
  }

  /**
   * Track unmatched value for admin review
   */
  private async trackUnmatched(entityType: string, rawValue: string, vertical: string = 'rv'): Promise<void> {
    try {
      // Try to insert or increment frequency
      await db
        .insert(unmatchedValues)
        .values({
          vertical,
          entityType,
          rawValue,
          frequency: 1,
          lastSeenAt: new Date(),
          resolved: false,
        })
        .onConflictDoUpdate({
          target: [unmatchedValues.vertical, unmatchedValues.entityType, unmatchedValues.rawValue],
          set: {
            frequency: sql`${unmatchedValues.frequency} + 1`,
            lastSeenAt: new Date(),
          },
        });
    } catch (error) {
      console.error(`[Normalization] Failed to track unmatched ${entityType}:`, error);
    }
  }

  /**
   * Auto-create a new make if it's likely valid
   */
  private async autoCreateMake(cleanMake: string): Promise<string | null> {
    try {
      const searchSlug = cleanMake.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newMake] = await db.insert(rvMakes).values({
        standardName: cleanMake,
        displayName: cleanMake,
        searchSlug,
        sortOrder: 999, // Low priority for auto-created
      }).returning();

      // Add the original text as an alias
      await db.insert(rvMakeAliases).values({
        rvMakeId: newMake.id,
        aliasText: cleanMake,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created make: "${cleanMake}"`);
      return newMake.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing make
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: rvMakes.id })
            .from(rvMakes)
            .where(eq(rvMakes.standardName, cleanMake))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing make "${cleanMake}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create make "${cleanMake}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new model for a make
   */
  private async autoCreateModel(cleanModel: string, makeId: string): Promise<string | null> {
    try {
      const searchSlug = cleanModel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newModel] = await db.insert(rvModels).values({
        rvMakeId: makeId,
        standardName: cleanModel,
        displayName: cleanModel,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(rvModelAliases).values({
        rvModelId: newModel.id,
        aliasText: cleanModel,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created model: "${cleanModel}"`);
      return newModel.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing model
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: rvModels.id })
            .from(rvModels)
            .where(and(
              eq(rvModels.rvMakeId, makeId),
              eq(rvModels.standardName, cleanModel)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing model "${cleanModel}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create model "${cleanModel}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new floorplan for a model
   */
  private async autoCreateFloorplan(cleanFloorplan: string, modelId: string): Promise<string | null> {
    try {
      const searchSlug = cleanFloorplan.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newFloorplan] = await db.insert(rvFloorplans).values({
        rvModelId: modelId,
        standardName: cleanFloorplan,
        displayName: cleanFloorplan,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(rvFloorplanAliases).values({
        rvFloorplanId: newFloorplan.id,
        aliasText: cleanFloorplan,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created floorplan: "${cleanFloorplan}"`);
      return newFloorplan.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing floorplan
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: rvFloorplans.id })
            .from(rvFloorplans)
            .where(and(
              eq(rvFloorplans.rvModelId, modelId),
              eq(rvFloorplans.standardName, cleanFloorplan)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing floorplan "${cleanFloorplan}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create floorplan "${cleanFloorplan}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new boat make if it's likely valid
   */
  private async autoCreateBoatMake(cleanMake: string): Promise<string | null> {
    try {
      const searchSlug = cleanMake.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newMake] = await db.insert(boatMakes).values({
        standardName: cleanMake,
        displayName: cleanMake,
        searchSlug,
        sortOrder: 999, // Low priority for auto-created
      }).returning();

      // Add the original text as an alias
      await db.insert(boatMakeAliases).values({
        boatMakeId: newMake.id,
        aliasText: cleanMake,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created boat make: "${cleanMake}"`);
      return newMake.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing make
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: boatMakes.id })
            .from(boatMakes)
            .where(eq(boatMakes.standardName, cleanMake))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing boat make "${cleanMake}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create boat make "${cleanMake}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new boat model for a make
   */
  private async autoCreateBoatModel(cleanModel: string, makeId: string): Promise<string | null> {
    try {
      const searchSlug = cleanModel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newModel] = await db.insert(boatModels).values({
        boatMakeId: makeId,
        standardName: cleanModel,
        displayName: cleanModel,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(boatModelAliases).values({
        boatModelId: newModel.id,
        aliasText: cleanModel,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created boat model: "${cleanModel}"`);
      return newModel.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing model
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: boatModels.id })
            .from(boatModels)
            .where(and(
              eq(boatModels.boatMakeId, makeId),
              eq(boatModels.standardName, cleanModel)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing boat model "${cleanModel}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create boat model "${cleanModel}":`, error);
      }
      return null;
    }
  }

  /**
   * Normalize Cycle Type with fuzzy matching and auto-learning
   */
  private async normalizeCycleType(rawType: string | null): Promise<string | null> {
    if (!rawType || rawType.trim() === '') return null;

    const cleanType = toTitleCase(rawType.trim());
    const lowerType = cleanType.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        cycleTypeId: cycleTypeAliases.cycleTypeId,
      })
      .from(cycleTypeAliases)
      .where(sql`LOWER(${cycleTypeAliases.aliasText}) = ${lowerType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].cycleTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        cycleTypeId: cycleTypeAliases.cycleTypeId,
        aliasText: cycleTypeAliases.aliasText,
      })
      .from(cycleTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.cycleTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(cycleTypeAliases).values({
          cycleTypeId: bestMatch.id,
          aliasText: cleanType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned cycle type alias: "${cleanType}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('type', cleanType, 'cycle');
    return null;
  }

  /**
   * Normalize Cycle Make with fuzzy matching and auto-learning
   */
  private async normalizeCycleMake(rawMake: string | null): Promise<string | null> {
    if (!rawMake || rawMake.trim() === '') return null;

    const cleanMake = toTitleCase(rawMake.trim());
    const lowerMake = cleanMake.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        cycleMakeId: cycleMakeAliases.cycleMakeId,
      })
      .from(cycleMakeAliases)
      .where(sql`LOWER(${cycleMakeAliases.aliasText}) = ${lowerMake}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].cycleMakeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        cycleMakeId: cycleMakeAliases.cycleMakeId,
        aliasText: cycleMakeAliases.aliasText,
      })
      .from(cycleMakeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanMake, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.cycleMakeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(cycleMakeAliases).values({
          cycleMakeId: bestMatch.id,
          aliasText: cleanMake,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned cycle make alias: "${cleanMake}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create make
    const newMakeId = await this.autoCreateCycleMake(cleanMake);
    if (newMakeId) {
      return newMakeId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('make', cleanMake, 'cycle');
    return null;
  }

  /**
   * Normalize Cycle Model with fuzzy matching and auto-learning
   * Requires makeId for context
   */
  private async normalizeCycleModel(rawModel: string | null, makeId: string | null): Promise<string | null> {
    if (!rawModel || rawModel.trim() === '' || !makeId) return null;

    const cleanModel = toTitleCase(rawModel.trim());
    const lowerModel = cleanModel.toLowerCase();

    // 1. Exact match within this make's models
    const exactMatch = await db
      .select({
        cycleModelId: cycleModelAliases.cycleModelId,
      })
      .from(cycleModelAliases)
      .innerJoin(cycleModels, eq(cycleModelAliases.cycleModelId, cycleModels.id))
      .where(
        and(
          eq(cycleModels.cycleMakeId, makeId),
          sql`LOWER(${cycleModelAliases.aliasText}) = ${lowerModel}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].cycleModelId;
    }

    // 2. Fuzzy match within this make's models
    const makeModels = await db
      .select({
        cycleModelId: cycleModelAliases.cycleModelId,
        aliasText: cycleModelAliases.aliasText,
      })
      .from(cycleModelAliases)
      .innerJoin(cycleModels, eq(cycleModelAliases.cycleModelId, cycleModels.id))
      .where(eq(cycleModels.cycleMakeId, makeId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of makeModels) {
      const score = calculateSimilarity(cleanModel, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.cycleModelId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(cycleModelAliases).values({
          cycleModelId: bestMatch.id,
          aliasText: cleanModel,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned cycle model alias: "${cleanModel}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create model for this make
    const newModelId = await this.autoCreateCycleModel(cleanModel, makeId);
    if (newModelId) {
      return newModelId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('model', cleanModel, 'cycle');
    return null;
  }

  /**
   * Auto-create a new cycle make if it's likely valid
   */
  private async autoCreateCycleMake(cleanMake: string): Promise<string | null> {
    try {
      const searchSlug = cleanMake.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newMake] = await db.insert(cycleMakes).values({
        standardName: cleanMake,
        displayName: cleanMake,
        searchSlug,
        sortOrder: 999, // Low priority for auto-created
      }).returning();

      // Add the original text as an alias
      await db.insert(cycleMakeAliases).values({
        cycleMakeId: newMake.id,
        aliasText: cleanMake,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created cycle make: "${cleanMake}"`);
      return newMake.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing make
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: cycleMakes.id })
            .from(cycleMakes)
            .where(eq(cycleMakes.standardName, cleanMake))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing cycle make "${cleanMake}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create cycle make "${cleanMake}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new cycle model for a make
   */
  private async autoCreateCycleModel(cleanModel: string, makeId: string): Promise<string | null> {
    try {
      const searchSlug = cleanModel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newModel] = await db.insert(cycleModels).values({
        cycleMakeId: makeId,
        standardName: cleanModel,
        displayName: cleanModel,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(cycleModelAliases).values({
        cycleModelId: newModel.id,
        aliasText: cleanModel,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created cycle model: "${cleanModel}"`);
      return newModel.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing model
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: cycleModels.id })
            .from(cycleModels)
            .where(and(
              eq(cycleModels.cycleMakeId, makeId),
              eq(cycleModels.standardName, cleanModel)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing cycle model "${cleanModel}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create cycle model "${cleanModel}":`, error);
      }
      return null;
    }
  }

  /**
   * Normalize Atv Type with fuzzy matching and auto-learning
   */
  private async normalizeAtvType(rawType: string | null): Promise<string | null> {
    if (!rawType || rawType.trim() === '') return null;

    const cleanType = toTitleCase(rawType.trim());
    const lowerType = cleanType.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        atvTypeId: atvTypeAliases.atvTypeId,
      })
      .from(atvTypeAliases)
      .where(sql`LOWER(${atvTypeAliases.aliasText}) = ${lowerType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].atvTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        atvTypeId: atvTypeAliases.atvTypeId,
        aliasText: atvTypeAliases.aliasText,
      })
      .from(atvTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.atvTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(atvTypeAliases).values({
          atvTypeId: bestMatch.id,
          aliasText: cleanType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned atv type alias: "${cleanType}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('type', cleanType, 'atv');
    return null;
  }

  /**
   * Normalize Atv Make with fuzzy matching and auto-learning
   */
  private async normalizeAtvMake(rawMake: string | null): Promise<string | null> {
    if (!rawMake || rawMake.trim() === '') return null;

    const cleanMake = toTitleCase(rawMake.trim());
    const lowerMake = cleanMake.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        atvMakeId: atvMakeAliases.atvMakeId,
      })
      .from(atvMakeAliases)
      .where(sql`LOWER(${atvMakeAliases.aliasText}) = ${lowerMake}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].atvMakeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        atvMakeId: atvMakeAliases.atvMakeId,
        aliasText: atvMakeAliases.aliasText,
      })
      .from(atvMakeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanMake, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.atvMakeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(atvMakeAliases).values({
          atvMakeId: bestMatch.id,
          aliasText: cleanMake,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned atv make alias: "${cleanMake}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create make
    const newMakeId = await this.autoCreateAtvMake(cleanMake);
    if (newMakeId) {
      return newMakeId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('make', cleanMake, 'atv');
    return null;
  }

  /**
   * Normalize Atv Model with fuzzy matching and auto-learning
   * Requires makeId for context
   */
  private async normalizeAtvModel(rawModel: string | null, makeId: string | null): Promise<string | null> {
    if (!rawModel || rawModel.trim() === '' || !makeId) return null;

    const cleanModel = toTitleCase(rawModel.trim());
    const lowerModel = cleanModel.toLowerCase();

    // 1. Exact match within this make's models
    const exactMatch = await db
      .select({
        atvModelId: atvModelAliases.atvModelId,
      })
      .from(atvModelAliases)
      .innerJoin(atvModels, eq(atvModelAliases.atvModelId, atvModels.id))
      .where(
        and(
          eq(atvModels.atvMakeId, makeId),
          sql`LOWER(${atvModelAliases.aliasText}) = ${lowerModel}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].atvModelId;
    }

    // 2. Fuzzy match within this make's models
    const makeModels = await db
      .select({
        atvModelId: atvModelAliases.atvModelId,
        aliasText: atvModelAliases.aliasText,
      })
      .from(atvModelAliases)
      .innerJoin(atvModels, eq(atvModelAliases.atvModelId, atvModels.id))
      .where(eq(atvModels.atvMakeId, makeId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of makeModels) {
      const score = calculateSimilarity(cleanModel, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.atvModelId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(atvModelAliases).values({
          atvModelId: bestMatch.id,
          aliasText: cleanModel,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned atv model alias: "${cleanModel}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create model for this make
    const newModelId = await this.autoCreateAtvModel(cleanModel, makeId);
    if (newModelId) {
      return newModelId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('model', cleanModel, 'atv');
    return null;
  }

  /**
   * Auto-create a new atv make if it's likely valid
   */
  private async autoCreateAtvMake(cleanMake: string): Promise<string | null> {
    try {
      const searchSlug = cleanMake.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newMake] = await db.insert(atvMakes).values({
        standardName: cleanMake,
        displayName: cleanMake,
        searchSlug,
        sortOrder: 999, // Low priority for auto-created
      }).returning();

      // Add the original text as an alias
      await db.insert(atvMakeAliases).values({
        atvMakeId: newMake.id,
        aliasText: cleanMake,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created atv make: "${cleanMake}"`);
      return newMake.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing make
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: atvMakes.id })
            .from(atvMakes)
            .where(eq(atvMakes.standardName, cleanMake))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing atv make "${cleanMake}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create atv make "${cleanMake}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new atv model for a make
   */
  private async autoCreateAtvModel(cleanModel: string, makeId: string): Promise<string | null> {
    try {
      const searchSlug = cleanModel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newModel] = await db.insert(atvModels).values({
        atvMakeId: makeId,
        standardName: cleanModel,
        displayName: cleanModel,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(atvModelAliases).values({
        atvModelId: newModel.id,
        aliasText: cleanModel,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created atv model: "${cleanModel}"`);
      return newModel.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing model
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: atvModels.id })
            .from(atvModels)
            .where(and(
              eq(atvModels.atvMakeId, makeId),
              eq(atvModels.standardName, cleanModel)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing atv model "${cleanModel}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create atv model "${cleanModel}":`, error);
      }
      return null;
    }
  }

  /**
   * Normalize Auto Type with fuzzy matching and auto-learning
   */
  private async normalizeAutoType(rawType: string | null): Promise<string | null> {
    if (!rawType || rawType.trim() === '') return null;

    const cleanType = toTitleCase(rawType.trim());
    const lowerType = cleanType.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        autoTypeId: autoTypeAliases.autoTypeId,
      })
      .from(autoTypeAliases)
      .where(sql`LOWER(${autoTypeAliases.aliasText}) = ${lowerType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].autoTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        autoTypeId: autoTypeAliases.autoTypeId,
        aliasText: autoTypeAliases.aliasText,
      })
      .from(autoTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.autoTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(autoTypeAliases).values({
          autoTypeId: bestMatch.id,
          aliasText: cleanType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned auto type alias: "${cleanType}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('type', cleanType, 'auto');
    return null;
  }

  /**
   * Normalize Auto Make with fuzzy matching and auto-learning
   */
  private async normalizeAutoMake(rawMake: string | null): Promise<string | null> {
    if (!rawMake || rawMake.trim() === '') return null;

    const cleanMake = toTitleCase(rawMake.trim());
    const lowerMake = cleanMake.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        autoMakeId: autoMakeAliases.autoMakeId,
      })
      .from(autoMakeAliases)
      .where(sql`LOWER(${autoMakeAliases.aliasText}) = ${lowerMake}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].autoMakeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        autoMakeId: autoMakeAliases.autoMakeId,
        aliasText: autoMakeAliases.aliasText,
      })
      .from(autoMakeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanMake, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.autoMakeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(autoMakeAliases).values({
          autoMakeId: bestMatch.id,
          aliasText: cleanMake,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned auto make alias: "${cleanMake}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create make
    const newMakeId = await this.autoCreateAutoMake(cleanMake);
    if (newMakeId) {
      return newMakeId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('make', cleanMake, 'auto');
    return null;
  }

  /**
   * Normalize Auto Model with fuzzy matching and auto-learning
   * Requires makeId for context
   */
  private async normalizeAutoModel(rawModel: string | null, makeId: string | null): Promise<string | null> {
    if (!rawModel || rawModel.trim() === '' || !makeId) return null;

    const cleanModel = toTitleCase(rawModel.trim());
    const lowerModel = cleanModel.toLowerCase();

    // 1. Exact match within this make's models
    const exactMatch = await db
      .select({
        autoModelId: autoModelAliases.autoModelId,
      })
      .from(autoModelAliases)
      .innerJoin(autoModels, eq(autoModelAliases.autoModelId, autoModels.id))
      .where(
        and(
          eq(autoModels.autoMakeId, makeId),
          sql`LOWER(${autoModelAliases.aliasText}) = ${lowerModel}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].autoModelId;
    }

    // 2. Fuzzy match within this make's models
    const makeModels = await db
      .select({
        autoModelId: autoModelAliases.autoModelId,
        aliasText: autoModelAliases.aliasText,
      })
      .from(autoModelAliases)
      .innerJoin(autoModels, eq(autoModelAliases.autoModelId, autoModels.id))
      .where(eq(autoModels.autoMakeId, makeId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of makeModels) {
      const score = calculateSimilarity(cleanModel, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.autoModelId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(autoModelAliases).values({
          autoModelId: bestMatch.id,
          aliasText: cleanModel,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned auto model alias: "${cleanModel}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create model for this make
    const newModelId = await this.autoCreateAutoModel(cleanModel, makeId);
    if (newModelId) {
      return newModelId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('model', cleanModel, 'auto');
    return null;
  }

  /**
   * Auto-create a new auto make if it's likely valid
   */
  private async autoCreateAutoMake(cleanMake: string): Promise<string | null> {
    try {
      const searchSlug = cleanMake.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newMake] = await db.insert(autoMakes).values({
        standardName: cleanMake,
        displayName: cleanMake,
        searchSlug,
        sortOrder: 999, // Low priority for auto-created
      }).returning();

      // Add the original text as an alias
      await db.insert(autoMakeAliases).values({
        autoMakeId: newMake.id,
        aliasText: cleanMake,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created auto make: "${cleanMake}"`);
      return newMake.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing make
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: autoMakes.id })
            .from(autoMakes)
            .where(eq(autoMakes.standardName, cleanMake))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing auto make "${cleanMake}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create auto make "${cleanMake}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new auto model for a make
   */
  private async autoCreateAutoModel(cleanModel: string, makeId: string): Promise<string | null> {
    try {
      const searchSlug = cleanModel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newModel] = await db.insert(autoModels).values({
        autoMakeId: makeId,
        standardName: cleanModel,
        displayName: cleanModel,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(autoModelAliases).values({
        autoModelId: newModel.id,
        aliasText: cleanModel,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created auto model: "${cleanModel}"`);
      return newModel.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing model
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: autoModels.id })
            .from(autoModels)
            .where(and(
              eq(autoModels.autoMakeId, makeId),
              eq(autoModels.standardName, cleanModel)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing auto model "${cleanModel}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create auto model "${cleanModel}":`, error);
      }
      return null;
    }
  }

  /**
   * Normalize Snowmobile Type with fuzzy matching and auto-learning
   */
  private async normalizeSnowmobileType(rawType: string | null): Promise<string | null> {
    if (!rawType || rawType.trim() === '') return null;

    const cleanType = toTitleCase(rawType.trim());
    const lowerType = cleanType.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        snowmobileTypeId: snowmobileTypeAliases.snowmobileTypeId,
      })
      .from(snowmobileTypeAliases)
      .where(sql`LOWER(${snowmobileTypeAliases.aliasText}) = ${lowerType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].snowmobileTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        snowmobileTypeId: snowmobileTypeAliases.snowmobileTypeId,
        aliasText: snowmobileTypeAliases.aliasText,
      })
      .from(snowmobileTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.snowmobileTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(snowmobileTypeAliases).values({
          snowmobileTypeId: bestMatch.id,
          aliasText: cleanType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned snowmobile type alias: "${cleanType}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('type', cleanType, 'snowmobile');
    return null;
  }

  /**
   * Normalize Snowmobile Make with fuzzy matching and auto-learning
   */
  private async normalizeSnowmobileMake(rawMake: string | null): Promise<string | null> {
    if (!rawMake || rawMake.trim() === '') return null;

    const cleanMake = toTitleCase(rawMake.trim());
    const lowerMake = cleanMake.toLowerCase();

    // 1. Exact match (case-insensitive) via alias
    const exactMatch = await db
      .select({
        snowmobileMakeId: snowmobileMakeAliases.snowmobileMakeId,
      })
      .from(snowmobileMakeAliases)
      .where(sql`LOWER(${snowmobileMakeAliases.aliasText}) = ${lowerMake}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].snowmobileMakeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({
        snowmobileMakeId: snowmobileMakeAliases.snowmobileMakeId,
        aliasText: snowmobileMakeAliases.aliasText,
      })
      .from(snowmobileMakeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanMake, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.snowmobileMakeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(snowmobileMakeAliases).values({
          snowmobileMakeId: bestMatch.id,
          aliasText: cleanMake,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned snowmobile make alias: "${cleanMake}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create make
    const newMakeId = await this.autoCreateSnowmobileMake(cleanMake);
    if (newMakeId) {
      return newMakeId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('make', cleanMake, 'snowmobile');
    return null;
  }

  /**
   * Normalize Snowmobile Model with fuzzy matching and auto-learning
   * Requires makeId for context
   */
  private async normalizeSnowmobileModel(rawModel: string | null, makeId: string | null): Promise<string | null> {
    if (!rawModel || rawModel.trim() === '' || !makeId) return null;

    const cleanModel = toTitleCase(rawModel.trim());
    const lowerModel = cleanModel.toLowerCase();

    // 1. Exact match within this make's models
    const exactMatch = await db
      .select({
        snowmobileModelId: snowmobileModelAliases.snowmobileModelId,
      })
      .from(snowmobileModelAliases)
      .innerJoin(snowmobileModels, eq(snowmobileModelAliases.snowmobileModelId, snowmobileModels.id))
      .where(
        and(
          eq(snowmobileModels.snowmobileMakeId, makeId),
          sql`LOWER(${snowmobileModelAliases.aliasText}) = ${lowerModel}`
        )
      )
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].snowmobileModelId;
    }

    // 2. Fuzzy match within this make's models
    const makeModels = await db
      .select({
        snowmobileModelId: snowmobileModelAliases.snowmobileModelId,
        aliasText: snowmobileModelAliases.aliasText,
      })
      .from(snowmobileModelAliases)
      .innerJoin(snowmobileModels, eq(snowmobileModelAliases.snowmobileModelId, snowmobileModels.id))
      .where(eq(snowmobileModels.snowmobileMakeId, makeId));

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of makeModels) {
      const score = calculateSimilarity(cleanModel, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.snowmobileModelId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(snowmobileModelAliases).values({
          snowmobileModelId: bestMatch.id,
          aliasText: cleanModel,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned snowmobile model alias: "${cleanModel}" → ${bestMatch.alias}`);
      } catch (error) {
        // Ignore duplicate key errors
      }
      return bestMatch.id;
    }

    // 3. No match found - auto-create model for this make
    const newModelId = await this.autoCreateSnowmobileModel(cleanModel, makeId);
    if (newModelId) {
      return newModelId;
    }

    // Track as unmatched for admin review
    await this.trackUnmatched('model', cleanModel, 'snowmobile');
    return null;
  }

  /**
   * Auto-create a new snowmobile make if it's likely valid
   */
  private async autoCreateSnowmobileMake(cleanMake: string): Promise<string | null> {
    try {
      const searchSlug = cleanMake.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newMake] = await db.insert(snowmobileMakes).values({
        standardName: cleanMake,
        displayName: cleanMake,
        searchSlug,
        sortOrder: 999, // Low priority for auto-created
      }).returning();

      // Add the original text as an alias
      await db.insert(snowmobileMakeAliases).values({
        snowmobileMakeId: newMake.id,
        aliasText: cleanMake,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created snowmobile make: "${cleanMake}"`);
      return newMake.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing make
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: snowmobileMakes.id })
            .from(snowmobileMakes)
            .where(eq(snowmobileMakes.standardName, cleanMake))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing snowmobile make "${cleanMake}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create snowmobile make "${cleanMake}":`, error);
      }
      return null;
    }
  }

  /**
   * Auto-create a new snowmobile model for a make
   */
  private async autoCreateSnowmobileModel(cleanModel: string, makeId: string): Promise<string | null> {
    try {
      const searchSlug = cleanModel.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      const [newModel] = await db.insert(snowmobileModels).values({
        snowmobileMakeId: makeId,
        standardName: cleanModel,
        displayName: cleanModel,
        searchSlug,
        sortOrder: 999,
      }).returning();

      // Add the original text as an alias
      await db.insert(snowmobileModelAliases).values({
        snowmobileModelId: newModel.id,
        aliasText: cleanModel,
        source: "auto-learned",
      });

      console.log(`[Normalization] Auto-created snowmobile model: "${cleanModel}"`);
      return newModel.id;
    } catch (error: any) {
      // If duplicate key error, query for the existing model
      if (error?.code === '23505') {
        try {
          const existing = await db
            .select({ id: snowmobileModels.id })
            .from(snowmobileModels)
            .where(and(
              eq(snowmobileModels.snowmobileMakeId, makeId),
              eq(snowmobileModels.standardName, cleanModel)
            ))
            .limit(1);
          
          if (existing.length > 0) {
            return existing[0].id;
          }
        } catch (queryError) {
          console.error(`[Normalization] Failed to query existing snowmobile model "${cleanModel}":`, queryError);
        }
      } else {
        // Only log non-duplicate errors
        console.error(`[Normalization] Failed to auto-create snowmobile model "${cleanModel}":`, error);
      }
      return null;
    }
  }

  /**
   * Get unmatched values for admin review
   * Excludes values that already have aliases (created but not yet applied to vehicles)
   */
  async getUnmatchedValues(vertical?: string, entityType?: string, limit: number = 100) {
    // Build WHERE conditions
    const conditions = [
      eq(unmatchedValues.resolved, false)
    ];
    
    // Only filter by vertical if a specific one is provided (not 'all' or undefined)
    if (vertical && vertical !== 'all') {
      conditions.push(eq(unmatchedValues.vertical, vertical));
    }
    
    if (entityType && entityType !== "all") {
      conditions.push(eq(unmatchedValues.entityType, entityType));
    }

    let unmatchedList;
    
    // Only use the optimized LEFT JOIN query if BOTH vertical and entityType are specified
    // Otherwise, alias filtering doesn't make sense (we need to know which table to check)
    if (vertical && vertical !== 'all' && entityType && entityType !== 'all') {
      // Use a single SQL query with LEFT JOIN to filter out values with aliases
      // This is MUCH faster than checking each value individually
      const aliasTableName = `${vertical}_${entityType}_aliases`;
      
      try {
        // Use raw SQL for efficient LEFT JOIN anti-pattern
        const result = await db.execute(sql.raw(`
          SELECT uv.*
          FROM unmatched_values uv
          LEFT JOIN ${aliasTableName} a ON LOWER(a.alias_text) = LOWER(uv.raw_value)
          WHERE uv.resolved = false
            AND uv.vertical = '${vertical}'
            AND uv.entity_type = '${entityType}'
            AND a.alias_text IS NULL
          ORDER BY uv.frequency DESC, uv.last_seen_at DESC
          LIMIT ${limit}
        `));
        
        unmatchedList = result.rows as any[];
      } catch (error) {
        // If alias table doesn't exist (e.g., for types), fall back to basic query
        console.log(`[Normalization] Alias table ${aliasTableName} doesn't exist, using basic query`);
        unmatchedList = await db
          .select()
          .from(unmatchedValues)
          .where(and(...conditions))
          .orderBy(desc(unmatchedValues.frequency), desc(unmatchedValues.lastSeenAt))
          .limit(limit);
      }
    } else {
      // Fall back to basic query when vertical/entityType not specified
      unmatchedList = await db
        .select()
        .from(unmatchedValues)
        .where(and(...conditions))
        .orderBy(desc(unmatchedValues.frequency), desc(unmatchedValues.lastSeenAt))
        .limit(limit);
    }

    // Enrich with make and floorplan reference data from sample vehicles
    // Process in batches to avoid connection pool exhaustion
    const enriched = [];
    const BATCH_SIZE = 50;
    
    for (let i = 0; i < unmatchedList.length; i += BATCH_SIZE) {
      const batch = unmatchedList.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          // Convert snake_case to camelCase if needed
          const normalizedItem = {
            id: item.id,
            vertical: item.vertical,
            entityType: item.entity_type || item.entityType,
            rawValue: item.raw_value || item.rawValue,
            frequency: item.frequency,
            firstSeenAt: item.first_seen_at || item.firstSeenAt,
            lastSeenAt: item.last_seen_at || item.lastSeenAt,
            resolved: item.resolved,
            resolvedAt: item.resolved_at || item.resolvedAt,
            resolvedToId: item.resolved_to_id || item.resolvedToId
          };
          
          // Skip if not a model (we only show make/floorplan for models)
          if (normalizedItem.entityType !== 'model') {
            return { ...normalizedItem, referenceMake: null, referenceFloorplan: null };
          }

          try {
            // Get a sample vehicle with this raw value to extract make and floorplan
            const sampleVehicle = await db
              .select({
                make: vehicles.make,
                floorplan: vehicles.floorplan
              })
              .from(vehicles)
              .where(
                and(
                  eq(vehicles.vertical, normalizedItem.vertical),
                  sql`LOWER(${vehicles.model}) = LOWER(${normalizedItem.rawValue})`
                )
              )
              .limit(1);

            if (sampleVehicle.length > 0) {
              return {
                ...normalizedItem,
                referenceMake: sampleVehicle[0].make,
                referenceFloorplan: sampleVehicle[0].floorplan
              };
            }
          } catch (error) {
            // Silently skip errors to avoid log spam
          }

          return { ...normalizedItem, referenceMake: null, referenceFloorplan: null };
        })
      );
      enriched.push(...batchResults);
    }

    return enriched;
  }

  /**
   * Resolve an unmatched value by mapping it to a normalized ID
   * This updates ALL vehicles with the raw value to use the normalized ID
   */
  async resolveUnmatched(unmatchedId: string, resolvedToId: string) {
    const unmatchedValue = await db
      .select()
      .from(unmatchedValues)
      .where(eq(unmatchedValues.id, unmatchedId))
      .limit(1);

    if (!unmatchedValue.length) {
      throw new Error("Unmatched value not found");
    }

    const { vertical, entityType, rawValue } = unmatchedValue[0];

    // Map entity types to their corresponding foreign key and raw value columns
    const columnMap: Record<string, Record<string, string>> = {
      rv: { type: 'rv_type_id', make: 'rv_make_id', model: 'rv_model_id', floorplan: 'rv_floorplan_id' },
      boat: { type: 'boat_type_id', make: 'boat_make_id', model: 'boat_model_id' },
      cycle: { type: 'cycle_type_id', make: 'cycle_make_id', model: 'cycle_model_id' },
      atv: { type: 'atv_type_id', make: 'atv_make_id', model: 'atv_model_id' },
      auto: { type: 'auto_type_id', make: 'auto_make_id', model: 'auto_model_id' },
      snowmobile: { type: 'snowmobile_type_id', make: 'snowmobile_make_id', model: 'snowmobile_model_id' },
    };

    const sourceFieldMap: Record<string, string> = {
      type: 'type',
      make: 'make',
      model: 'model',
      floorplan: 'floorplan',
    };

    const targetColumn = columnMap[vertical]?.[entityType];
    const sourceField = sourceFieldMap[entityType];

    if (!targetColumn || !sourceField) {
      throw new Error(`Invalid vertical or entity type: ${vertical}, ${entityType}`);
    }

    // Update all vehicles with this raw value to use the normalized ID
    // Using ILIKE for case-insensitive matching to handle variations like "ATV Utility" vs "Atv Utility"
    const result = await db.execute(sql.raw(`
      UPDATE vehicles 
      SET ${targetColumn} = '${resolvedToId}'
      WHERE vertical = '${vertical}' 
        AND ${sourceField} ILIKE '${rawValue.replace(/'/g, "''")}'
        AND ${targetColumn} IS NULL
    `));

    console.log(`[Resolve] Updated ${result.rowCount} vehicles: ${entityType} "${rawValue}" -> ${resolvedToId} (${vertical})`);

    // Mark the unmatched value as resolved
    await db
      .update(unmatchedValues)
      .set({
        resolved: true,
        resolvedToId,
      })
      .where(eq(unmatchedValues.id, unmatchedId));
  }

  // ============================================================================
  // UNIVERSAL NORMALIZATION METHODS (Apply to All Verticals)
  // ============================================================================

  /**
   * Normalize Year - Simple validation (4-digit year between 1900-2030)
   */
  normalizeYear(rawYear: string | number | null): number | null {
    if (rawYear === null || rawYear === undefined || rawYear === '') return null;
    
    // Convert to number
    const yearNum = typeof rawYear === 'string' ? parseInt(rawYear.trim(), 10) : rawYear;
    
    // Validate range
    if (isNaN(yearNum) || yearNum < 1900 || yearNum > 2030) {
      return null;
    }
    
    return yearNum;
  }

  /**
   * Normalize Model Number - Uppercase, remove special chars except alphanumeric and hyphens
   */
  normalizeModelNumber(rawModelNumber: string | null): string | null {
    if (!rawModelNumber || rawModelNumber.trim() === '') return null;
    
    // Uppercase and clean
    return rawModelNumber.trim().toUpperCase().replace(/[^A-Z0-9\-\s]/g, '').trim();
  }

  /**
   * Normalize Gross Vehicle Weight - Parse to integer pounds
   */
  normalizeGrossVehicleWeight(rawGvw: string | number | null): number | null {
    if (rawGvw === null || rawGvw === undefined || rawGvw === '') return null;
    
    let gvwStr = typeof rawGvw === 'number' ? String(rawGvw) : rawGvw.trim();
    
    // Remove common suffixes and commas
    gvwStr = gvwStr.replace(/,/g, '').replace(/\s*(lbs?|pounds?|kg|kilograms?)\s*$/i, '');
    
    // Check if it's in kg and convert
    const isKg = /kg|kilograms?/i.test(String(rawGvw));
    
    const gvwNum = parseFloat(gvwStr);
    if (isNaN(gvwNum) || gvwNum <= 0 || gvwNum > 100000) return null;
    
    // Convert kg to lbs if needed
    return isKg ? Math.round(gvwNum * 2.20462) : Math.round(gvwNum);
  }

  /**
   * Normalize Length - Parse to feet (handles feet, inches, meters)
   */
  normalizeLength(rawLength: string | number | null): number | null {
    if (rawLength === null || rawLength === undefined || rawLength === '') return null;
    
    let lengthStr = typeof rawLength === 'number' ? String(rawLength) : rawLength.trim();
    
    // Handle feet and inches format (e.g., "32' 6\"" or "32ft 6in")
    const feetInchesMatch = lengthStr.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in|inches?)?)?/i);
    if (feetInchesMatch) {
      const feet = parseFloat(feetInchesMatch[1]);
      const inches = feetInchesMatch[2] ? parseFloat(feetInchesMatch[2]) : 0;
      const totalFeet = feet + (inches / 12);
      return totalFeet > 0 && totalFeet < 500 ? Math.round(totalFeet * 10) / 10 : null;
    }
    
    // Handle meters
    const metersMatch = lengthStr.match(/(\d+(?:\.\d+)?)\s*(?:m|meters?)/i);
    if (metersMatch) {
      const meters = parseFloat(metersMatch[1]);
      const feet = meters * 3.28084;
      return feet > 0 && feet < 500 ? Math.round(feet * 10) / 10 : null;
    }
    
    // Just a number - assume feet
    const numMatch = lengthStr.match(/(\d+(?:\.\d+)?)/);
    if (numMatch) {
      const num = parseFloat(numMatch[1]);
      return num > 0 && num < 500 ? Math.round(num * 10) / 10 : null;
    }
    
    return null;
  }

  /**
   * Normalize Sleeps - Parse to integer (1-20 range)
   */
  normalizeSleeps(rawSleeps: string | number | null): number | null {
    if (rawSleeps === null || rawSleeps === undefined || rawSleeps === '') return null;
    
    let sleepsStr = typeof rawSleeps === 'number' ? String(rawSleeps) : rawSleeps.trim();
    
    // Extract first number
    const match = sleepsStr.match(/(\d+)/);
    if (!match) return null;
    
    const sleepsNum = parseInt(match[1], 10);
    
    // Validate range (1-20 is reasonable for any vehicle)
    if (sleepsNum < 1 || sleepsNum > 20) return null;
    
    return sleepsNum;
  }

  /**
   * Normalize Condition - Fuzzy match to standard values (New, Used, Certified Pre-Owned)
   */
  async normalizeCondition(rawCondition: string | null): Promise<string | null> {
    if (!rawCondition || rawCondition.trim() === '') return null;

    const cleanCondition = toTitleCase(rawCondition.trim());
    const lowerCondition = cleanCondition.toLowerCase();

    // 1. Exact match via alias
    const exactMatch = await db
      .select({ conditionId: vehicleConditionAliases.conditionId })
      .from(vehicleConditionAliases)
      .where(sql`LOWER(${vehicleConditionAliases.aliasText}) = ${lowerCondition}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].conditionId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({ conditionId: vehicleConditionAliases.conditionId, aliasText: vehicleConditionAliases.aliasText })
      .from(vehicleConditionAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanCondition, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.conditionId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(vehicleConditionAliases).values({
          conditionId: bestMatch.id,
          aliasText: cleanCondition,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned condition alias: "${cleanCondition}" → ${bestMatch.alias}`);
      } catch (error) {}
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('condition', cleanCondition, 'all');
    return null;
  }

  /**
   * Normalize Fuel Type - Fuzzy match to standard values (Gasoline, Diesel, Electric, etc.)
   */
  async normalizeFuelType(rawFuelType: string | null): Promise<string | null> {
    if (!rawFuelType || rawFuelType.trim() === '') return null;

    const cleanFuelType = toTitleCase(rawFuelType.trim());
    const lowerFuelType = cleanFuelType.toLowerCase();

    // 1. Exact match via alias
    const exactMatch = await db
      .select({ fuelTypeId: fuelTypeAliases.fuelTypeId })
      .from(fuelTypeAliases)
      .where(sql`LOWER(${fuelTypeAliases.aliasText}) = ${lowerFuelType}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].fuelTypeId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({ fuelTypeId: fuelTypeAliases.fuelTypeId, aliasText: fuelTypeAliases.aliasText })
      .from(fuelTypeAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanFuelType, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.fuelTypeId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(fuelTypeAliases).values({
          fuelTypeId: bestMatch.id,
          aliasText: cleanFuelType,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned fuel type alias: "${cleanFuelType}" → ${bestMatch.alias}`);
      } catch (error) {}
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('fuel_type', cleanFuelType, 'all');
    return null;
  }

  /**
   * Normalize Exterior Color - Fuzzy match to standard color values
   */
  async normalizeExteriorColor(rawColor: string | null): Promise<string | null> {
    if (!rawColor || rawColor.trim() === '') return null;

    const cleanColor = toTitleCase(rawColor.trim());
    const lowerColor = cleanColor.toLowerCase();

    // 1. Exact match via alias
    const exactMatch = await db
      .select({ colorId: exteriorColorAliases.colorId })
      .from(exteriorColorAliases)
      .where(sql`LOWER(${exteriorColorAliases.aliasText}) = ${lowerColor}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].colorId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({ colorId: exteriorColorAliases.colorId, aliasText: exteriorColorAliases.aliasText })
      .from(exteriorColorAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanColor, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.colorId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(exteriorColorAliases).values({
          colorId: bestMatch.id,
          aliasText: cleanColor,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned exterior color alias: "${cleanColor}" → ${bestMatch.alias}`);
      } catch (error) {}
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('exterior_color', cleanColor, 'all');
    return null;
  }

  /**
   * Normalize Interior Color - Fuzzy match to standard color values
   */
  async normalizeInteriorColor(rawColor: string | null): Promise<string | null> {
    if (!rawColor || rawColor.trim() === '') return null;

    const cleanColor = toTitleCase(rawColor.trim());
    const lowerColor = cleanColor.toLowerCase();

    // 1. Exact match via alias
    const exactMatch = await db
      .select({ colorId: interiorColorAliases.colorId })
      .from(interiorColorAliases)
      .where(sql`LOWER(${interiorColorAliases.aliasText}) = ${lowerColor}`)
      .limit(1);

    if (exactMatch.length > 0) {
      return exactMatch[0].colorId;
    }

    // 2. Fuzzy match with high confidence threshold (0.85)
    const allAliases = await db
      .select({ colorId: interiorColorAliases.colorId, aliasText: interiorColorAliases.aliasText })
      .from(interiorColorAliases);

    let bestMatch: { id: string; score: number; alias: string } | null = null;

    for (const alias of allAliases) {
      const score = calculateSimilarity(cleanColor, alias.aliasText);
      if (score >= 0.85 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { id: alias.colorId, score, alias: alias.aliasText };
      }
    }

    if (bestMatch) {
      // Auto-learn this new alias
      try {
        await db.insert(interiorColorAliases).values({
          colorId: bestMatch.id,
          aliasText: cleanColor,
          source: "auto-learned",
        }).onConflictDoNothing();
        console.log(`[Normalization] Auto-learned interior color alias: "${cleanColor}" → ${bestMatch.alias}`);
      } catch (error) {}
      return bestMatch.id;
    }

    // 3. No match found - track as unmatched
    await this.trackUnmatched('interior_color', cleanColor, 'all');
    return null;
  }
}

// Export singleton instance
export const normalizationService = new NormalizationService();
