import { db } from "./db";
import { vehicles, dealers, scraperDealerMappings, scraperDealerMappingRules, scraperFieldMappings, scraperImportLogs, unmatchedValues, 
  rvTypes, rvMakes, rvModels, rvFloorplans, rvTypeAliases, rvMakeAliases } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { fetchScraperInventory, abortImportRequests, createImportAbortController, cleanupImportAbortController } from "./scraper-api-service";
import { cacheService } from "./cache-service";
import { filterValidImageUrls } from "./import-processor";
import { queueVehicleForImageAnalysis } from "./imageAnalysisQueue";
import { ensureImageUrls, ensureFeatures, detectDelimiter, parseDelimitedString } from "./utils/delimiter-parser";

// Track cancelled imports - used to stop imports mid-process
const cancelledImports = new Set<string>();

/**
 * Request cancellation of an active import - also aborts any in-flight API requests
 */
export function cancelImport(importId: string): boolean {
  cancelledImports.add(importId);
  // Also abort any in-flight API requests for immediate cancellation
  abortImportRequests(importId);
  console.log(`[SCRAPER IMPORT] Cancel requested for import ${importId} (API requests aborted)`);
  return true;
}

/**
 * Check if an import has been cancelled
 */
export function isImportCancelled(importId: string): boolean {
  return cancelledImports.has(importId);
}

/**
 * Clear cancellation flag for an import (called when import completes or starts)
 */
function clearCancellation(importId: string): void {
  cancelledImports.delete(importId);
}

interface ScraperVehicle {
  vin: string;
  Make?: string;
  Model?: string;
  Year?: string;
  Price?: string;
  MSRP?: string;
  Stock_Number?: string;
  Source_URL?: string;
  Images?: string; // Changed from Images_List to match API
  Dealer_Name?: string;
  Body_Style?: string;
  Description?: string;
  Condition?: string;
  Mileage?: string;
  [key: string]: any;
}

interface ImportProgress {
  processed: number;
  created: number;
  updated: number;
  restored: number; // Previously sold vehicles restored to stock
  skipped: number;
  failed: number;
  markedSold: number; // Vehicles marked as sold during reconciliation
  errors: Array<{ 
    vin: string; 
    error: string;
    make?: string;
    model?: string;
    year?: string;
    stockNumber?: string;
    dealerName?: string;
  }>;
}

/**
 * Custom error class for scraper import errors
 */
class ScraperImportError extends Error {
  code: string;
  
  constructor(message: string, code: string = 'unknown') {
    super(message);
    this.name = 'ScraperImportError';
    this.code = code;
  }
}

interface ImportOptions {
  dealer?: string;
  vertical?: string;
  limit?: number;
  offset?: number;
  dryRun?: boolean;
  userId?: string;
  importId?: string; // Optional: if provided, use existing log record instead of creating new one
  forceNew?: boolean; // If true, start fresh (ignore saved cursors); if false/undefined, try to resume
}

/**
 * Sanitize a value for numeric database fields
 * Handles common bad data: "N/A", "None", "nan", empty strings, and dimension strings
 */
function sanitizeNumericValue(value: any): number | null {
  if (value === null || value === undefined) return null;
  
  const strValue = String(value).trim().toLowerCase();
  
  // Common non-numeric placeholders that should become null
  const invalidValues = ['n/a', 'na', 'none', 'null', 'nan', 'unknown', '-', '--', ''];
  if (invalidValues.includes(strValue)) {
    return null;
  }
  
  // Check if this is a dimension string (e.g., "36 ft 3 in", "31 ft", "7 ft 6 in")
  // Try to parse and convert to numeric feet value
  const dimensionMatch = strValue.match(/^(\d+(?:\.\d+)?)\s*(?:ft|foot|feet)?\s*(?:(\d+(?:\.\d+)?)\s*(?:in|inch|inches)?)?$/i);
  if (dimensionMatch) {
    const feet = parseFloat(dimensionMatch[1]) || 0;
    const inches = parseFloat(dimensionMatch[2]) || 0;
    const totalFeet = feet + (inches / 12);
    return totalFeet > 0 ? Math.round(totalFeet * 10) / 10 : null; // Round to 1 decimal
  }
  
  // Strip all non-numeric characters except period and minus
  const cleaned = strValue.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? null : parsed;
}

/**
 * Sanitize a value for integer database fields
 */
function sanitizeIntegerValue(value: any): number | null {
  const num = sanitizeNumericValue(value);
  return num !== null ? Math.round(num) : null;
}

/**
 * Sanitize all numeric fields in transformed vehicle data
 * This prevents database errors from bad API data
 */
function sanitizeTransformedData(data: any): any {
  // Fields that should be numeric (decimal/float)
  const numericFields = [
    'advertisedPrice', 'retailPrice', 'invoicePrice', 'listPrice',
    'length', 'width', 'height', 'weight', 'gvwr', 'uvw',
    'freshWater', 'grayWater', 'blackWater', 'fuelCapacity',
    'latitude', 'longitude',
    'exteriorHeight', 'interiorHeight', 'exteriorWidth', 'interiorWidth',
    'exteriorLength', 'interiorLength', 'hitchWeight', 'cargoWeight',
    'beam', 'draft', 'bridgeClearance'
  ];
  
  // Fields that should be integers (includes ALL integer columns from vehicles schema)
  const integerFields = [
    'year', 'mileage', 'hours', 'sleeps', 'seats', 'slideouts',
    'engineHorsepower', 'axles', 'passengers', 'engineCount',
    'width', 'interiorHeight', 'exteriorHeight', 'seatHeight', 'wheelbase', 'weight',
    'doors', 'horsepower', 'engineCC', 'percentBelowMarket', 'similarVehicleCount'
  ];
  
  for (const field of numericFields) {
    if (data[field] !== undefined) {
      data[field] = sanitizeNumericValue(data[field]);
    }
  }
  
  for (const field of integerFields) {
    if (data[field] !== undefined) {
      data[field] = sanitizeIntegerValue(data[field]);
    }
  }
  
  // CRITICAL: mileage is a NOT NULL field in the database
  // Default to 0 if sanitization resulted in null (e.g., height "13 ft 5 in" was parsed as null)
  // This is appropriate for towable RVs, boats, and other non-motorized vehicles without odometers
  if (data.mileage === null || data.mileage === undefined) {
    data.mileage = 0;
  }
  
  // CRITICAL: year is a NOT NULL field in the database
  // Try to extract year from title if missing, or default to current year
  if (data.year === null || data.year === undefined) {
    // Try to extract year from title (e.g., "2023 BMW 5 Series")
    if (data.title) {
      const yearMatch = data.title.match(/\b(19|20)\d{2}\b/);
      if (yearMatch) {
        data.year = parseInt(yearMatch[0]);
      }
    }
    // If still no year, use current year as fallback
    if (data.year === null || data.year === undefined) {
      data.year = new Date().getFullYear();
    }
  }
  
  // CRITICAL: make is a NOT NULL field - default to "Unknown" if missing
  if (!data.make || data.make.trim() === '') {
    data.make = 'Unknown';
  }
  
  // CRITICAL: model is a NOT NULL field - default to "Unknown" if missing
  if (!data.model || data.model.trim() === '') {
    data.model = 'Unknown';
  }
  
  // CRITICAL: type is a NOT NULL field - default to "Other" if missing
  if (!data.type || data.type.trim() === '') {
    data.type = 'Other';
  }
  
  // CRITICAL: title is a NOT NULL field - build from year/make/model if missing
  if (!data.title || data.title.trim() === '') {
    data.title = `${data.year} ${data.make} ${data.model}`.trim();
  }
  
  // CRITICAL: location is a NOT NULL field - default to "Unknown" if missing
  if (!data.location || data.location.trim() === '') {
    data.location = 'Unknown';
  }
  
  // CRITICAL: imageUrls is a NOT NULL array - ensure it's always an array
  if (!Array.isArray(data.imageUrls)) {
    data.imageUrls = [];
  }
  
  // Special handling for VIN - "nan" or "unknown" should become empty
  if (data.vin) {
    const vinLower = String(data.vin).toLowerCase().trim();
    if (['nan', 'unknown', 'n/a', 'none', ''].includes(vinLower)) {
      data.vin = '';
    }
  }
  
  return data;
}

// Cache for website domain to dealer ID mappings
const websiteDomainCache = new Map<string, string | null>();
let websiteDomainCacheLoaded = false;

/**
 * Load all dealer website domains into cache for fast lookups
 */
async function loadWebsiteDomainCache(): Promise<void> {
  if (websiteDomainCacheLoaded) return;
  
  try {
    const allDealers = await db
      .select({ id: dealers.id, website: dealers.website })
      .from(dealers)
      .where(sql`${dealers.website} IS NOT NULL AND ${dealers.website} != ''`);
    
    for (const dealer of allDealers) {
      if (dealer.website) {
        // Extract domain from website URL
        const domainMatch = dealer.website.match(/https?:\/\/(?:www\.)?([^\/]+)/);
        if (domainMatch) {
          const domain = domainMatch[1].toLowerCase();
          websiteDomainCache.set(domain, dealer.id);
          console.log(`[AUTO-MAP CACHE] ${domain} → ${dealer.id}`);
        }
      }
    }
    
    websiteDomainCacheLoaded = true;
    console.log(`[AUTO-MAP] Loaded ${websiteDomainCache.size} dealer website domains into cache`);
  } catch (error) {
    console.error('[AUTO-MAP] Failed to load website domain cache:', error);
  }
}

/**
 * Auto-map vehicle to dealer by matching Source_URL domain to dealer website
 * This is the MOST RELIABLE mapping method as it uses the actual dealer's website domain
 */
async function autoMapByWebsiteDomain(sourceUrl: string | undefined): Promise<string | null> {
  if (!sourceUrl) return null;
  
  // Ensure cache is loaded
  await loadWebsiteDomainCache();
  
  // Extract domain from Source_URL
  const urlMatch = sourceUrl.match(/https?:\/\/(?:www\.)?([^\/]+)/);
  if (!urlMatch) return null;
  
  const domain = urlMatch[1].toLowerCase();
  
  // Check if it's an aggregator (skip these)
  const aggregators = [
    'rvtrader.com', 'rvusa.com', 'autotrader.com', 'cars.com', 'cargurus.com',
    'boattrader.com', 'boats.com', 'cycletrader.com', 'atvtrader.com',
    'truecar.com', 'carmax.com', 'vroom.com', 'carvana.com', 'shift.com',
    'facebook.com', 'craigslist.org', 'ebay.com', 'kijiji.ca'
  ];
  
  if (aggregators.some(agg => domain.includes(agg))) {
    return null;
  }
  
  // Check cache for matching dealer
  const dealerId = websiteDomainCache.get(domain);
  if (dealerId) {
    console.log(`[AUTO-MAP] ✓ Matched ${domain} → dealer ${dealerId}`);
    return dealerId;
  }
  
  return null;
}

/**
 * Invalidate the website domain cache (call when dealers are updated)
 */
export function invalidateWebsiteDomainCache(): void {
  websiteDomainCache.clear();
  websiteDomainCacheLoaded = false;
  console.log('[AUTO-MAP] Website domain cache invalidated');
}

/**
 * Automatically track unmatched values when a vehicle is imported
 * This keeps the unmatched_values table in sync without manual recalculation
 */
async function trackUnmatchedValues(vehicleData: any): Promise<void> {
  try {
    const { vertical, type, make, model, floorplan, rvTypeId, rvMakeId, rvModelId, rvFloorplanId,
            boatTypeId, boatMakeId, boatModelId, cycleTypeId, cycleMakeId, cycleModelId,
            atvTypeId, atvMakeId, atvModelId, autoTypeId, autoMakeId, autoModelId,
            snowmobileTypeId, snowmobileMakeId, snowmobileModelId } = vehicleData;
    
    // Map vertical to FK columns
    const fkMap: Record<string, { type: string; make: string; model: string; floorplan?: string }> = {
      rv: { type: 'rvTypeId', make: 'rvMakeId', model: 'rvModelId', floorplan: 'rvFloorplanId' },
      boat: { type: 'boatTypeId', make: 'boatMakeId', model: 'boatModelId' },
      cycle: { type: 'cycleTypeId', make: 'cycleMakeId', model: 'cycleModelId' },
      atv: { type: 'atvTypeId', make: 'atvMakeId', model: 'atvModelId' },
      auto: { type: 'autoTypeId', make: 'autoMakeId', model: 'autoModelId' },
      snowmobile: { type: 'snowmobileTypeId', make: 'snowmobileMakeId', model: 'snowmobileModelId' },
    };
    
    const fks = fkMap[vertical];
    if (!fks) return;
    
    // Check each entity type and track if unmatched
    const entitiesToCheck = [
      { entityType: 'type', rawValue: type, fkValue: vehicleData[fks.type] },
      { entityType: 'make', rawValue: make, fkValue: vehicleData[fks.make] },
      { entityType: 'model', rawValue: model, fkValue: vehicleData[fks.model] },
    ];
    
    // Add floorplan for RVs
    if (vertical === 'rv' && fks.floorplan) {
      entitiesToCheck.push({ entityType: 'floorplan', rawValue: floorplan, fkValue: vehicleData[fks.floorplan] });
    }
    
    for (const { entityType, rawValue, fkValue } of entitiesToCheck) {
      // Skip if value is empty or already matched
      if (!rawValue || rawValue === '' || fkValue) continue;
      
      // Check if unmatched value already exists
      const existing = await db
        .select()
        .from(unmatchedValues)
        .where(
          and(
            eq(unmatchedValues.vertical, vertical),
            eq(unmatchedValues.entityType, entityType),
            eq(unmatchedValues.rawValue, rawValue)
          )
        );
      
      if (existing.length === 0) {
        // Add new unmatched value with frequency 1 (will be updated by recalculate)
        await db.insert(unmatchedValues).values({
          vertical,
          entityType,
          rawValue,
          frequency: 1,
          lastSeenAt: new Date(),
          resolved: false
        });
        console.log(`[Unmatched] Discovered ${vertical} ${entityType}: "${rawValue}"`);
      } else {
        // Update last seen timestamp
        await db
          .update(unmatchedValues)
          .set({ lastSeenAt: new Date() })
          .where(eq(unmatchedValues.id, existing[0].id));
      }
    }
  } catch (error) {
    // Don't fail import if tracking fails
    console.error("[Unmatched] Error tracking unmatched values:", error);
  }
}

/**
 * Extract website domain from a URL string
 */
function extractWebsiteDomain(url: string | null): string | null {
  if (!url) return null;
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, '');
  } catch {
    // Try to extract domain from malformed URL
    const match = url.match(/(?:https?:\/\/)?(?:www\.)?([^\/\s]+)/i);
    return match ? match[1].replace(/^www\./, '') : null;
  }
}

/**
 * Apply dealer mapping rules to determine which dealer a vehicle should be assigned to
 * Priority order:
 * 1. Match by website domain from Source_URL to dealer website (highest priority)
 * 2. Apply explicit mapping rules in priority order (highest first)
 */
export async function applyDealerMappingRules(scraperVehicle: ScraperVehicle): Promise<string | null> {
  try {
    // FIRST PRIORITY: Try to match by website domain from Source_URL
    const sourceUrl = scraperVehicle.Source_URL;
    if (sourceUrl) {
      const domain = extractWebsiteDomain(sourceUrl);
      if (domain) {
        // Look for a dealer with matching website
        const [matchedDealer] = await db
          .select({ id: dealers.id })
          .from(dealers)
          .where(sql`LOWER(${dealers.website}) ILIKE LOWER(${`%${domain}%`})`)
          .limit(1);
        
        if (matchedDealer) {
          console.log(`Auto-mapped vehicle by website domain "${domain}" to dealer ${matchedDealer.id}`);
          return matchedDealer.id;
        }
      }
    }
    
    // SECOND PRIORITY: Apply explicit mapping rules in priority order
    const rules = await db
      .select()
      .from(scraperDealerMappingRules)
      .where(eq(scraperDealerMappingRules.isActive, true))
      .orderBy(desc(scraperDealerMappingRules.priority));

    // Apply rules in priority order
    for (const rule of rules) {
      // Find the field value with case-insensitive lookup
      let fieldValue: any = null;
      const sourceFieldLower = rule.sourceField.toLowerCase();
      
      // Search for matching field name (case-insensitive)
      for (const key in scraperVehicle) {
        if (key.toLowerCase() === sourceFieldLower) {
          fieldValue = scraperVehicle[key];
          break;
        }
      }
      
      if (!fieldValue) continue; // Skip if field doesn't exist
      
      const fieldValueStr = String(fieldValue).toLowerCase();
      const matchValueStr = rule.matchValue.toLowerCase();
      
      let matches = false;
      
      if (rule.matchType === "equals") {
        matches = fieldValueStr === matchValueStr;
      } else if (rule.matchType === "contains") {
        matches = fieldValueStr.includes(matchValueStr);
      }
      
      if (matches) {
        console.log(`Matched rule "${rule.ruleName}" for vehicle - assigning to dealer ${rule.dealerId}`);
        return rule.dealerId;
      }
    }
    
    return null; // No website match and no rules matched
  } catch (error) {
    console.error("Error applying dealer mapping rules:", error);
    return null;
  }
}

/**
 * Auto-normalize a vehicle (type, make, model, floorplan)
 * Called after import when dealer is assigned to make vehicle marketplace-ready
 */
async function normalizeVehicle(vehicleId: string, vertical: string): Promise<void> {
  try {
    // Get the vehicle
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, vehicleId));
    
    if (!vehicle) return;

    const updates: any = {};
    
    // Only normalize RV for now (can expand to other verticals later)
    if (vertical.toLowerCase() === 'rv') {
      // Normalize Type
      if (vehicle.type && !vehicle.rvTypeId) {
        // Try direct match first
        const [typeMatch] = await db
          .select({ id: rvTypes.id })
          .from(rvTypes)
          .where(sql`LOWER(${rvTypes.standardName}) = LOWER(${vehicle.type})`)
          .limit(1);
        
        if (typeMatch) {
          updates.rvTypeId = typeMatch.id;
        } else {
          // Try aliases
          const [aliasMatch] = await db
            .select({ rvTypeId: rvTypeAliases.rvTypeId })
            .from(rvTypeAliases)
            .where(eq(rvTypeAliases.aliasText, vehicle.type))
            .limit(1);
          
          if (aliasMatch) {
            updates.rvTypeId = aliasMatch.rvTypeId;
          }
        }
      }

      // Normalize Make
      if (vehicle.make && !vehicle.rvMakeId) {
        // Try direct match first
        const [makeMatch] = await db
          .select({ id: rvMakes.id })
          .from(rvMakes)
          .where(sql`LOWER(${rvMakes.standardName}) = LOWER(${vehicle.make})`)
          .limit(1);
        
        if (makeMatch) {
          updates.rvMakeId = makeMatch.id;
        } else {
          // Try aliases
          const [aliasMatch] = await db
            .select({ rvMakeId: rvMakeAliases.rvMakeId })
            .from(rvMakeAliases)
            .where(eq(rvMakeAliases.aliasText, vehicle.make))
            .limit(1);
          
          if (aliasMatch) {
            updates.rvMakeId = aliasMatch.rvMakeId;
          }
        }
      }

      // Normalize Model (requires make first)
      const makeId = updates.rvMakeId || vehicle.rvMakeId;
      if (vehicle.model && makeId && !vehicle.rvModelId) {
        const [modelMatch] = await db
          .select({ id: rvModels.id })
          .from(rvModels)
          .where(and(
            eq(rvModels.rvMakeId, makeId),
            sql`LOWER(${rvModels.standardName}) = LOWER(${vehicle.model})`
          ))
          .limit(1);
        
        if (modelMatch) {
          updates.rvModelId = modelMatch.id;
        }
      }

      // Normalize Floorplan (requires model first)
      const modelId = updates.rvModelId || vehicle.rvModelId;
      if (vehicle.floorplan && modelId && !vehicle.rvFloorplanId) {
        // First, try existing floorplan
        const [floorplanMatch] = await db
          .select({ id: rvFloorplans.id })
          .from(rvFloorplans)
          .where(and(
            eq(rvFloorplans.rvModelId, modelId),
            eq(rvFloorplans.standardName, vehicle.floorplan)
          ))
          .limit(1);
        
        if (floorplanMatch) {
          updates.rvFloorplanId = floorplanMatch.id;
        } else {
          // Create new floorplan for this model
          const floorplanId = crypto.randomUUID();
          await db
            .insert(rvFloorplans)
            .values({
              id: floorplanId,
              rvModelId: modelId,
              standardName: vehicle.floorplan,
              displayName: vehicle.floorplan,
              searchSlug: vehicle.floorplan.toLowerCase().replace(/\s+/g, '-'),
              description: 'Auto-generated from scraper import',
              sortOrder: 0
            });
          
          updates.rvFloorplanId = floorplanId;
          console.log(`[AUTO-NORMALIZE] Created new floorplan: ${vehicle.floorplan} for model ${modelId}`);
        }
      }
    }
    
    // Apply updates if any
    if (Object.keys(updates).length > 0) {
      await db
        .update(vehicles)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(vehicles.id, vehicleId));
      
      console.log(`[AUTO-NORMALIZE] Normalized vehicle ${vehicleId}:`, Object.keys(updates).join(', '));
    }
    
    // After normalization, check if vehicle should be auto-activated
    // Re-fetch vehicle to get latest state with normalization updates
    const [updatedVehicle] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, vehicleId));
    
    if (updatedVehicle && !updatedVehicle.isActive) {
      const shouldActivate = checkVehicleActivationCriteria(updatedVehicle, vertical);
      
      if (shouldActivate) {
        await db
          .update(vehicles)
          .set({ 
            isActive: true, 
            status: 'In Stock',
            updatedAt: new Date() 
          })
          .where(eq(vehicles.id, vehicleId));
        
        console.log(`[AUTO-ACTIVATE] Vehicle ${vehicleId} activated - meets all quality criteria`);
      }
    }
  } catch (error) {
    console.error(`[AUTO-NORMALIZE] Error normalizing vehicle ${vehicleId}:`, error);
    // Don't throw - normalization failure shouldn't stop import
  }
}

/**
 * Check if a vehicle meets the criteria for auto-activation
 * Criteria:
 * 1. Has dealer_id (mapped to a dealer)
 * 2. Has taxonomy IDs (at least type and make for the vertical)
 * 3. Has price (advertisedPrice or retailPrice > 0)
 * 4. Has at least one image
 * 5. Has stock number
 */
function checkVehicleActivationCriteria(vehicle: any, vertical: string): boolean {
  // Must have dealer
  if (!vehicle.dealerId) {
    return false;
  }
  
  // Must have price
  const price = parseFloat(vehicle.advertisedPrice) || parseFloat(vehicle.retailPrice) || 0;
  if (price <= 0) {
    return false;
  }
  
  // Must have at least one image
  const hasImages = vehicle.imageUrls && vehicle.imageUrls.length > 0;
  if (!hasImages) {
    return false;
  }
  
  // Must have stock number (always available per business rules)
  if (!vehicle.stockNumber || vehicle.stockNumber.length === 0) {
    return false;
  }
  
  // Check vertical-specific taxonomy requirements
  const v = vertical.toLowerCase();
  if (v === 'rv') {
    if (!vehicle.rvTypeId || !vehicle.rvMakeId) return false;
  } else if (v === 'boat') {
    if (!vehicle.boatTypeId || !vehicle.boatMakeId) return false;
  } else if (v === 'cycle') {
    if (!vehicle.cycleTypeId || !vehicle.cycleMakeId) return false;
  } else if (v === 'atv') {
    if (!vehicle.atvTypeId || !vehicle.atvMakeId) return false;
  } else if (v === 'auto') {
    if (!vehicle.autoTypeId || !vehicle.autoMakeId) return false;
  } else if (v === 'snowmobile') {
    if (!vehicle.snowmobileTypeId || !vehicle.snowmobileMakeId) return false;
  }
  // Unknown verticals pass through without taxonomy check
  
  return true;
}

/**
 * Transform scraper vehicle data to our vehicle schema using field mappings
 */
async function transformVehicleData(
  scraperVehicle: ScraperVehicle,
  fieldMappings: Map<string, string>,
  dealerId: string | null,
  vertical: string,
  scraperName: string = "Scraper API"
): Promise<any> {
  const transformed: any = {
    dealerId: dealerId,
    vertical: vertical,
    // AUTO-ACTIVATE if dealer mapping succeeded
    status: dealerId ? "In Stock" : "pending",
    isActive: dealerId ? true : false, // Active if dealer assigned
    scraperName: scraperName, // Track which scraper imported this vehicle
    rawApiData: scraperVehicle, // Store original API response for review purposes
    source: "scraper",
  };

  // Apply field mappings
  for (const [scraperField, targetField] of Array.from(fieldMappings.entries())) {
    const value = scraperVehicle[scraperField];
    if (value !== undefined && value !== null && value !== "") {
      transformed[targetField] = value;
    }
  }

  // Special handling for common fields
  
  // VIN (required)
  transformed.vin = scraperVehicle.vin || scraperVehicle.VIN || "";

  // Make/Model/Year
  transformed.make = scraperVehicle.Make || transformed.make || "";
  transformed.model = scraperVehicle.Model || transformed.model || "";
  
  // Year - safely parse and check for NaN
  if (scraperVehicle.Year) {
    const year = parseInt(String(scraperVehicle.Year).replace(/[^0-9]/g, ""));
    transformed.year = !isNaN(year) ? year : null;
  } else {
    transformed.year = transformed.year || null;
  }

  // Type (required field) - map Body_Style to type
  transformed.type = scraperVehicle.Body_Style || transformed.type || "RV";

  // Stock Number
  transformed.stockNumber = scraperVehicle.Stock_Number || transformed.stockNumber || "";

  // Pricing - map to our streamlined pricing model
  if (scraperVehicle.Price) {
    // Handle both string and number formats
    const priceStr = typeof scraperVehicle.Price === 'string' 
      ? scraperVehicle.Price.replace(/[^0-9.]/g, "") 
      : String(scraperVehicle.Price);
    const price = parseFloat(priceStr);
    if (!isNaN(price)) {
      transformed.advertisedPrice = price;
    }
  }

  if (scraperVehicle.MSRP) {
    // Handle both string and number formats
    const msrpStr = typeof scraperVehicle.MSRP === 'string'
      ? scraperVehicle.MSRP.replace(/[^0-9.]/g, "")
      : String(scraperVehicle.MSRP);
    const msrp = parseFloat(msrpStr);
    if (!isNaN(msrp)) {
      transformed.retailPrice = msrp;
    }
  }

  // Condition
  if (scraperVehicle.Condition) {
    const condition = scraperVehicle.Condition.toLowerCase();
    if (condition.includes("new")) {
      transformed.condition = "new";
    } else if (condition.includes("used")) {
      transformed.condition = "used";
    }
  }

  // Mileage (required field - default to 0 if missing)
  if (scraperVehicle.Mileage) {
    const mileage = parseInt(scraperVehicle.Mileage.replace(/[^0-9]/g, ""));
    transformed.mileage = !isNaN(mileage) ? mileage : 0;
  } else {
    transformed.mileage = 0;
  }

  // Location (required field - build from dealer location)
  transformed.location = [
    scraperVehicle.Dealer_City,
    scraperVehicle.Dealer_State
  ].filter(Boolean).join(", ") || "Unknown";

  // Images - API returns "Images" field as string, array, or object
  // Uses robust delimiter parser to handle pipe, semicolon, newline, tab, comma
  if (scraperVehicle.Images) {
    try {
      let imageUrls: string[] = ensureImageUrls(scraperVehicle.Images);
      
      // Additional filter for non-image URLs (YouTube videos, social links, etc.)
      imageUrls = filterValidImageUrls(imageUrls);
      
      console.log(`[SCRAPER IMPORT] VIN ${scraperVehicle.vin}: Parsed ${imageUrls.length} valid image URLs`);
      if (imageUrls.length > 0) {
        transformed.imageUrls = imageUrls;
      }
    } catch (error: any) {
      console.error(`[SCRAPER IMPORT] Error parsing images for VIN ${scraperVehicle.vin}:`, error.message);
    }
  }

  // Description/Title
  transformed.description = scraperVehicle.Description || transformed.description || "";
  transformed.title = scraperVehicle.Title || transformed.title || `${transformed.year || ""} ${transformed.make || ""} ${transformed.model || ""}`.trim();

  // Source URL
  if (scraperVehicle.Source_URL) {
    transformed.sourceUrl = scraperVehicle.Source_URL;
  }

  // FINAL VALIDATION: Ensure ALL array fields are properly formatted
  // Uses robust delimiter parser to handle all delimiter formats (pipe, semicolon, newline, tab, comma)
  // Field mappings might set these to strings instead of arrays
  
  // Handle image URLs with URL validation
  if (transformed.imageUrls !== undefined) {
    const before = Array.isArray(transformed.imageUrls) ? transformed.imageUrls.length : 'not array';
    transformed.imageUrls = ensureImageUrls(transformed.imageUrls);
    if (before !== 'not array' && before !== transformed.imageUrls.length) {
      console.log(`[SCRAPER IMPORT] VIN ${transformed.vin}: imageUrls converted from ${before} to ${transformed.imageUrls.length} items`);
    }
  } else {
    transformed.imageUrls = [];
  }
  
  // Handle feature arrays
  const featureFields = ['features', 'standardFeatures', 'optionalFeatures'];
  for (const field of featureFields) {
    if (transformed[field] !== undefined) {
      const before = Array.isArray(transformed[field]) ? transformed[field].length : 'not array';
      transformed[field] = ensureFeatures(transformed[field]);
      if (before === 'not array') {
        console.log(`[SCRAPER IMPORT] VIN ${transformed.vin}: ${field} converted to ${transformed[field].length} items`);
      }
    } else {
      transformed[field] = [];
    }
  }

  // SANITIZE ALL NUMERIC FIELDS before returning
  // This handles bad API data like "N/A", "None", "nan", "36 ft 3 in" etc.
  return sanitizeTransformedData(transformed);
}

/**
 * Process a single vehicle import
 */
async function processVehicle(
  scraperVehicle: ScraperVehicle,
  dealerMappings: Map<string, string>,
  fieldMappings: Map<string, string>,
  vertical: string,
  dryRun: boolean = false,
  scraperName: string = "Scraper API"
): Promise<{ 
  success: boolean; 
  action: "created" | "updated" | "skipped" | "restored"; 
  error?: string;
  make?: string;
  model?: string;
  year?: string;
  stockNumber?: string;
  dealerName?: string;
  dealerId?: string;
  updatedFields?: string[]; // List of fields that were updated
}> {
  try {
    // Get VIN (optional - vehicles without VIN will use stock number as fallback identifier)
    // Sanitize VIN - treat "nan", "unknown", "n/a" as null
    let vin = scraperVehicle.vin || scraperVehicle.VIN || null;
    if (vin) {
      const vinLower = String(vin).toLowerCase().trim();
      if (['nan', 'unknown', 'n/a', 'none', 'null', ''].includes(vinLower)) {
        vin = null;
      }
    }
    
    // Sanitize stock number similarly
    let stockNumber = scraperVehicle.Stock_Number || null;
    if (stockNumber) {
      const stockLower = String(stockNumber).toLowerCase().trim();
      if (['nan', 'unknown', 'n/a', 'none', 'null', ''].includes(stockLower)) {
        stockNumber = null;
      }
    }
    
    const dealerNameFromData = scraperVehicle.Dealer_Name || null;

    // For vehicles without VIN, we need at least a stock number to create a unique identifier
    if (!vin && !stockNumber) {
      return { 
        success: false, 
        action: "skipped", 
        error: "Missing both VIN and Stock Number - cannot create unique identifier",
        make: scraperVehicle.Make,
        model: scraperVehicle.Model,
        year: scraperVehicle.Year,
        stockNumber: scraperVehicle.Stock_Number,
        dealerName: scraperVehicle.Dealer_Name
      };
    }

    // Resolve dealer mapping (OPTIONAL - vehicles can be imported without a dealer)
    // 1. Try AUTO-MAPPING by Source_URL website domain first (most reliable)
    let dealerId = await autoMapByWebsiteDomain(scraperVehicle.Source_URL);
    
    // 2. Try flexible field-based mapping rules
    if (!dealerId) {
      dealerId = await applyDealerMappingRules(scraperVehicle);
    }
    
    // 3. Fall back to exact name matching if no rules matched
    if (!dealerId) {
      const dealerName = scraperVehicle.Dealer_Name;
      dealerId = dealerName ? (dealerMappings.get(dealerName) || null) : null;
    }
    
    // Note: dealerId can be null - vehicles without dealer mappings will still be imported

    // Transform data
    const transformedData = await transformVehicleData(
      scraperVehicle,
      fieldMappings,
      dealerId,
      vertical,
      scraperName
    );

    if (dryRun) {
      return { success: true, action: "skipped" };
    }

    // Check if vehicle already exists
    // Priority: VIN > Source_URL > Stock# + Dealer
    let existingVehicle;
    
    // Get Source_URL from API data - this is the most reliable identifier for VIN-less vehicles
    const sourceUrl = scraperVehicle.Source_URL || '';
    const apiDealerName = scraperVehicle.Dealer_Name || '';
    
    if (vin) {
      // Primary: Check by VIN (VINs are globally unique)
      // Check all scraper sources, not just current one
      [existingVehicle] = await db
        .select()
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vin, vin),
            sql`${vehicles.scraperName} IS NOT NULL` // Any scraper source
          )
        )
        .limit(1);
    } else if (sourceUrl) {
      // Secondary: Check by Source_URL - unique listing URL
      // This is the most reliable identifier for VIN-less vehicles
      [existingVehicle] = await db
        .select()
        .from(vehicles)
        .where(
          and(
            sql`${vehicles.rawApiData}->>'Source_URL' = ${sourceUrl}`,
            sql`${vehicles.scraperName} IS NOT NULL`
          )
        )
        .limit(1);
    } else if (stockNumber && apiDealerName) {
      // Tertiary: Check by stock number + dealer name (least reliable)
      [existingVehicle] = await db
        .select()
        .from(vehicles)
        .where(
          and(
            eq(vehicles.stockNumber, stockNumber),
            sql`${vehicles.vin} IS NULL OR ${vehicles.vin} = ''`,
            sql`${vehicles.rawApiData}->>'Dealer_Name' = ${apiDealerName}`,
            sql`${vehicles.scraperName} IS NOT NULL`
          )
        )
        .limit(1);
    }

    if (existingVehicle) {
      // Track which fields were updated
      const updatedFields: string[] = [];
      const significantFields = ['advertisedPrice', 'retailPrice', 'mileage', 'description', 'photoUrls', 'condition'];
      
      for (const field of significantFields) {
        const oldValue = existingVehicle[field as keyof typeof existingVehicle];
        const newValue = transformedData[field as keyof typeof transformedData];
        
        // Check if value changed
        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          updatedFields.push(field);
        }
      }

      // Check if this was a previously sold vehicle being restored
      const wasRestored = existingVehicle.status === 'Sold';
      if (wasRestored) {
        console.log(`[SCRAPER IMPORT] Restoring previously sold vehicle ${vin || stockNumber} back to inventory`);
      }

      // Update existing vehicle from same scraper source
      // IMPORTANT: If vehicle was "Sold", restore it to "In Stock" (wipe sold status)
      await db
        .update(vehicles)
        .set({
          ...transformedData,
          // Restore sold vehicles back to active status
          status: dealerId ? "In Stock" : "pending",
          isActive: dealerId ? true : false,
          soldDate: null, // Clear sold date when vehicle reappears
          updatedAt: new Date(),
        })
        .where(eq(vehicles.id, existingVehicle.id));

      // Track any unmatched values from updated vehicle
      await trackUnmatchedValues(transformedData);

      // Auto-normalize if dealer is assigned
      if (dealerId) {
        await normalizeVehicle(existingVehicle.id, vertical);
      }

      return { 
        success: true, 
        action: wasRestored ? "restored" : "updated",
        dealerId: dealerId || undefined,
        updatedFields: updatedFields.length > 0 ? updatedFields : undefined
      };
    } else {
      // Create new vehicle
      const [newVehicle] = await db.insert(vehicles).values(transformedData).returning({ id: vehicles.id });
      
      // Track any unmatched values from new vehicle
      await trackUnmatchedValues(transformedData);
      
      // Auto-normalize if dealer is assigned
      if (dealerId && newVehicle) {
        await normalizeVehicle(newVehicle.id, vertical);
      }
      
      // Queue images for AI analysis (runs in background)
      if (newVehicle && transformedData.imageUrls && transformedData.imageUrls.length > 0) {
        queueVehicleForImageAnalysis(newVehicle.id, transformedData.imageUrls);
      }
      
      return { success: true, action: "created", dealerId: dealerId || undefined };
    }
  } catch (error: any) {
    console.error("Error processing vehicle:", error);
    return { 
      success: false, 
      action: "skipped", 
      error: error.message,
      make: scraperVehicle.Make,
      model: scraperVehicle.Model,
      year: scraperVehicle.Year,
      stockNumber: scraperVehicle.Stock_Number,
      dealerName: scraperVehicle.Dealer_Name
    };
  }
}

/**
 * Update dealer mapping statistics after import
 */
async function updateDealerMappingStatistics(scraperName: string): Promise<void> {
  try {
    console.log("[DEALER MAPPING STATS] Updating statistics...");
    
    // Get all active dealer mappings
    const mappings = await db
      .select()
      .from(scraperDealerMappings)
      .where(eq(scraperDealerMappings.isActive, true));
    
    // Update stats for each mapping
    for (const mapping of mappings) {
      // Count total vehicles currently mapped to this dealer from scraper
      const totalMapped = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(and(
          eq(vehicles.scraperName, mapping.scraperDealerName),
          eq(vehicles.dealerId, mapping.dealerId)
        ))
        .then(result => Number(result[0]?.count || 0));
      
      // Count new vehicles added in the last hour (approximation of this import)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const newRecords = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(and(
          eq(vehicles.scraperName, mapping.scraperDealerName),
          eq(vehicles.dealerId, mapping.dealerId),
          sql`${vehicles.createdAt} > ${oneHourAgo}`
        ))
        .then(result => Number(result[0]?.count || 0));
      
      // Update dealer mapping with stats
      await db
        .update(scraperDealerMappings)
        .set({
          lastImportAt: new Date(),
          newRecordsCount: newRecords,
          totalRecordsMapped: totalMapped,
          updatedAt: new Date(),
        })
        .where(eq(scraperDealerMappings.id, mapping.id));
      
      console.log(`[DEALER MAPPING STATS] ${mapping.scraperDealerName}: ${newRecords} new, ${totalMapped} total`);
    }
    
    console.log("[DEALER MAPPING STATS] Statistics updated successfully");
  } catch (error) {
    console.error("[DEALER MAPPING STATS] Error updating statistics:", error);
    // Don't throw - this is not critical enough to fail the import
  }
}

/**
 * Main import function
 */
export async function importScraperInventory(options: ImportOptions): Promise<string> {
  const {
    dealer,
    vertical = "rv",
    limit = 500,
    offset,
    dryRun = false,
    userId,
    importId: providedImportId,
    forceNew = false, // If true, start fresh; if false, try to resume from last available cursor
  } = options;

  // Use provided importId or generate one for cancellation checks
  const importId = providedImportId || `temp-${Date.now()}`;
  
  // Clear any previous cancellation for this import
  clearCancellation(importId);
  
  // PRE-FLIGHT HEALTH CHECK: Verify API is healthy before starting import
  // Retry up to 3 times with increasing delays - external APIs can be slow to warm up
  console.log("[SCRAPER IMPORT] Running pre-flight health check...");
  const { checkScraperAPIHealth } = await import("./scraper-api-service");
  
  let health;
  let healthCheckAttempt = 0;
  const maxHealthCheckAttempts = 3;
  const healthCheckDelays = [0, 5000, 10000]; // 0s, 5s, 10s delays between attempts
  
  while (healthCheckAttempt < maxHealthCheckAttempts) {
    // Check for cancellation before each attempt
    if (isImportCancelled(importId)) {
      console.log(`[SCRAPER IMPORT] Import ${importId} cancelled during health check`);
      // Update the import log to show it was cancelled
      if (providedImportId) {
        await db
          .update(scraperImportLogs)
          .set({
            status: "partial",
            completedAt: new Date(),
            errorMessage: "Import cancelled during startup",
          })
          .where(eq(scraperImportLogs.id, providedImportId));
      }
      throw new ScraperImportError('Import cancelled by user', 'cancelled');
    }
    
    if (healthCheckAttempt > 0) {
      console.log(`[SCRAPER IMPORT] Health check attempt ${healthCheckAttempt + 1}/${maxHealthCheckAttempts} after ${healthCheckDelays[healthCheckAttempt]}ms delay...`);
      // Use small intervals to check for cancellation during delay
      const delayMs = healthCheckDelays[healthCheckAttempt];
      const checkInterval = 500;
      for (let elapsed = 0; elapsed < delayMs; elapsed += checkInterval) {
        if (isImportCancelled(importId)) {
          console.log(`[SCRAPER IMPORT] Import ${importId} cancelled during health check delay`);
          if (providedImportId) {
            await db
              .update(scraperImportLogs)
              .set({
                status: "partial",
                completedAt: new Date(),
                errorMessage: "Import cancelled during startup",
              })
              .where(eq(scraperImportLogs.id, providedImportId));
          }
          throw new ScraperImportError('Import cancelled by user', 'cancelled');
        }
        await new Promise(resolve => setTimeout(resolve, Math.min(checkInterval, delayMs - elapsed)));
      }
    }
    
    try {
      health = await checkScraperAPIHealth();
      
      if (health.isHealthy && health.inventoryEndpoint.status === 'ok') {
        console.log("[SCRAPER IMPORT] Pre-flight health check passed - API is healthy");
        break;
      } else {
        const errorMessage = health.inventoryEndpoint.error || 
          `Inventory endpoint returned status ${health.inventoryEndpoint.statusCode}`;
        console.warn(`[SCRAPER IMPORT] Health check attempt ${healthCheckAttempt + 1} failed: ${errorMessage}`);
      }
    } catch (healthError: any) {
      // Check if it's a cancellation error
      if ((healthError as ScraperImportError).code === 'cancelled') {
        throw healthError;
      }
      console.warn(`[SCRAPER IMPORT] Health check attempt ${healthCheckAttempt + 1} threw error: ${healthError.message}`);
    }
    
    healthCheckAttempt++;
  }
  
  // Final cancellation check
  if (isImportCancelled(importId)) {
    console.log(`[SCRAPER IMPORT] Import ${importId} cancelled after health checks`);
    if (providedImportId) {
      await db
        .update(scraperImportLogs)
        .set({
          status: "partial",
          completedAt: new Date(),
          errorMessage: "Import cancelled during startup",
        })
        .where(eq(scraperImportLogs.id, providedImportId));
    }
    throw new ScraperImportError('Import cancelled by user', 'cancelled');
  }
  
  // Final check after all attempts
  if (!health || !health.isHealthy || health.inventoryEndpoint.status !== 'ok') {
    const errorMessage = health?.inventoryEndpoint?.error || 
      health?.inventoryEndpoint?.statusCode ? `Inventory endpoint returned status ${health.inventoryEndpoint.statusCode}` : 
      'API health check failed after multiple attempts';
    console.error(`[SCRAPER IMPORT] Pre-flight health check failed after ${maxHealthCheckAttempts} attempts: ${errorMessage}`);
    
    // Update import log with error
    if (providedImportId) {
      await db
        .update(scraperImportLogs)
        .set({
          status: "failed",
          completedAt: new Date(),
          errorMessage: `API health check failed: ${errorMessage}`,
        })
        .where(eq(scraperImportLogs.id, providedImportId));
    }
    
    throw new ScraperImportError(
      `Cannot start import: Scraper API is not healthy after ${maxHealthCheckAttempts} attempts. ${errorMessage}`,
      'api_unavailable'
    );
  }

  // If importId wasn't provided, create new import log (legacy behavior)
  // Note: importId is already set at the top of the function
  if (!providedImportId) {
    // Create new import log (legacy behavior)
    const [importLog] = await db
      .insert(scraperImportLogs)
      .values({
        status: "running",
        startedAt: new Date(),
        vehiclesProcessed: 0,
        vehiclesCreated: 0,
        vehiclesUpdated: 0,
        vehiclesSkipped: 0,
        vehiclesFailed: 0,
        importedBy: userId || null,
        importSettings: {
          dealer,
          vertical,
          limit,
          offset,
          dryRun,
        } as any,
      })
      .returning();

    // Note: We can't reassign importId since it's const, but we use providedImportId 
    // which should always be provided by routes.ts now
    console.log(`[SCRAPER IMPORT] Created new import log: ${importLog.id}`);
  } else {
    console.log(`[SCRAPER IMPORT] Using pre-created import log: ${importId}`);
  }
  const progress: ImportProgress = {
    processed: 0,
    created: 0,
    updated: 0,
    restored: 0,
    skipped: 0,
    failed: 0,
    markedSold: 0,
    errors: [],
  };

  // Track before count
  const [beforeCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(vehicles)
    .where(eq(vehicles.scraperName, dealer ? dealer : "Scraper API"));
  const totalCountBefore = Number(beforeCount?.count || 0);

  // Track per-dealer statistics
  const dealerStatsMap = new Map<string, {
    dealerId: string;
    dealerName: string;
    countBefore: number;
    countAfter: number;
    created: number;
    updated: number;
    updatedFieldsSummary: Record<string, number>; // Track which fields were updated and how many times
  }>();

  // Initialize dealer stats helper function
  const initDealerStats = async (dealerId: string) => {
    if (!dealerStatsMap.has(dealerId)) {
      const [dealer] = await db
        .select({ name: dealers.name })
        .from(dealers)
        .where(eq(dealers.id, dealerId))
        .limit(1);
      
      const [countResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(and(
          eq(vehicles.dealerId, dealerId),
          eq(vehicles.scraperName, dealer ? dealer.name : "Scraper API")
        ));

      dealerStatsMap.set(dealerId, {
        dealerId,
        dealerName: dealer?.name || 'Unknown',
        countBefore: Number(countResult?.count || 0),
        countAfter: Number(countResult?.count || 0),
        created: 0,
        updated: 0,
        updatedFieldsSummary: {},
      });
    }
  };

  // Create abort controller for this import to enable immediate cancellation
  const abortController = createImportAbortController(importId);
  
  try {
    // Fetch dealer mappings
    const dealerMappingsData = await db
      .select({
        scraperDealerName: scraperDealerMappings.scraperDealerName,
        dealerId: scraperDealerMappings.dealerId,
      })
      .from(scraperDealerMappings)
      .where(eq(scraperDealerMappings.isActive, true));

    const dealerMappingsMap = new Map<string, string>(
      dealerMappingsData.map(m => [m.scraperDealerName, m.dealerId])
    );

    // Fetch field mappings
    const fieldMappingsData = await db
      .select({
        scraperFieldName: scraperFieldMappings.scraperFieldName,
        targetFieldName: scraperFieldMappings.targetFieldName,
      })
      .from(scraperFieldMappings)
      .where(eq(scraperFieldMappings.status, "active"));

    const fieldMappingsMap = new Map<string, string>(
      fieldMappingsData.map(m => [m.scraperFieldName, m.targetFieldName])
    );

    // Fetch inventory from scraper API using cursor-based pagination for best performance
    console.log(`Fetching scraper inventory (dealer: ${dealer || "all"}, using cursor-based pagination)...`);
    
    // Determine scraper name for tracking
    const scraperName = dealer ? `Scraper API (${dealer})` : "Scraper API";
    
    // Track identifiers seen in this import for "Sold" detection
    const seenVINs = new Set<string>();
    const seenSourceUrls = new Set<string>(); // For VIN-less vehicles
    
    // Check for resumable import - look for partial/running/completed import to resume from
    let currentCursor: string | null | undefined = null;
    let pageNumber = 1;
    let allVehiclesFetched = false;
    
    // Only check for resume if forceNew is false
    if (forceNew) {
      console.log(`[SCRAPER IMPORT] ========================================`);
      console.log(`[SCRAPER IMPORT] STARTING FRESH (forceNew=true)`);
      console.log(`[SCRAPER IMPORT] Ignoring any previous imports/cursors`);
      console.log(`[SCRAPER IMPORT] ========================================`);
    } else {
      // Check if there's ANY incomplete import with a resumable cursor
      // Look for running, partial, failed, or even completed imports with resumable cursor
      // No time limit - user explicitly chose "Resume Previous"
      const resumableImports = await db
        .select()
        .from(scraperImportLogs)
        .where(
          and(
            sql`${scraperImportLogs.vehiclesProcessed} > 0`,
            sql`(${scraperImportLogs.importSettings}->>'resumable')::boolean = true`,
            sql`${scraperImportLogs.importSettings}->>'lastCursor' IS NOT NULL`
          )
        )
        .orderBy(sql`${scraperImportLogs.startedAt} DESC`)
        .limit(1);
      
      if (resumableImports.length > 0 && resumableImports[0].id !== importId) {
        const lastImport = resumableImports[0];
        const settings = lastImport.importSettings as any;
        
        console.log(`[SCRAPER IMPORT] ========================================`);
        console.log(`[SCRAPER IMPORT] RESUMING FROM PREVIOUS IMPORT`);
        console.log(`[SCRAPER IMPORT] Previous import: ${lastImport.id}`);
        console.log(`[SCRAPER IMPORT] Previous status: ${lastImport.status}`);
        console.log(`[SCRAPER IMPORT] Vehicles already processed: ${lastImport.vehiclesProcessed}`);
        console.log(`[SCRAPER IMPORT] Resuming from page ${settings.pageNumber || 'unknown'}`);
        console.log(`[SCRAPER IMPORT] ========================================`);
        
        currentCursor = settings.lastCursor;
        pageNumber = settings.pageNumber || 1; // Use saved pageNumber directly (cursor already points to next page)
        
        // Copy progress from previous import
        progress.processed = lastImport.vehiclesProcessed || 0;
        progress.created = lastImport.vehiclesCreated || 0;
        progress.updated = lastImport.vehiclesUpdated || 0;
        progress.skipped = lastImport.vehiclesSkipped || 0;
        progress.failed = lastImport.vehiclesFailed || 0;
        
        // Mark the old import as superseded if it wasn't already completed
        if (lastImport.status !== 'completed') {
          await db
            .update(scraperImportLogs)
            .set({ 
              status: "partial",
              errorMessage: `Resumed in import ${importId}`,
            })
            .where(eq(scraperImportLogs.id, lastImport.id));
        }
        
        console.log(`[SCRAPER IMPORT] Resuming with progress: ${progress.processed} processed, starting page ${pageNumber}`);
      } else {
        console.log(`[SCRAPER IMPORT] No resumable import found with saved cursor, starting fresh`);
      }
    }
    
    // Use cursor-based pagination to fetch all pages
    while (!allVehiclesFetched) {
      // Check for cancellation before each API fetch
      if (isImportCancelled(importId)) {
        console.log(`[SCRAPER IMPORT] Import ${importId} cancelled before API fetch - stopping immediately`);
        throw { isCancelled: true, message: "Import cancelled by user" };
      }
      
      console.log(`[SCRAPER IMPORT] Fetching page ${pageNumber} (cursor: ${currentCursor ? 'present' : 'initial'})...`);
      
      const inventoryData = await fetchScraperInventory(dealer, limit || 500, undefined, currentCursor, abortController.signal);

      // Guard against missing vehicles array
      if (!inventoryData || !Array.isArray(inventoryData.vehicles)) {
        if (pageNumber === 1) {
          throw new Error('No vehicles returned from scraper API. Please check the scraper service or try again later.');
        }
        // If we're on a later page and get no vehicles, we're done
        break;
      }

      const vehicleCount = inventoryData.vehicles.length;
      console.log(`[SCRAPER IMPORT] Page ${pageNumber}: Fetched ${vehicleCount} vehicles`);
      
      // If no vehicles on first page, throw error
      if (pageNumber === 1 && vehicleCount === 0) {
        throw new Error('No vehicles returned from scraper API. Please check the scraper service or try again later.');
      }

      // Process vehicles in parallel batches for 10-20x speed improvement
      const BATCH_SIZE = 50; // Process 50 vehicles at once
      const vehicleBatches: any[][] = [];
      
      for (let i = 0; i < inventoryData.vehicles.length; i += BATCH_SIZE) {
        vehicleBatches.push(inventoryData.vehicles.slice(i, i + BATCH_SIZE));
      }
      
      console.log(`[SCRAPER IMPORT] Page ${pageNumber}: Processing ${vehicleBatches.length} batches of up to ${BATCH_SIZE} vehicles in parallel`);
      
      for (const batch of vehicleBatches) {
        // Check for cancellation BEFORE starting the batch
        if (isImportCancelled(importId)) {
          console.log(`[SCRAPER IMPORT] Import ${importId} cancelled by user before batch - stopping immediately`);
          console.log(`[SCRAPER IMPORT] Saving cursor for resume: page ${pageNumber}, cursor ${currentCursor ? 'present' : 'initial'}`);
          
          // Get existing importSettings to merge with cursor data
          const [currentLog] = await db
            .select({ importSettings: scraperImportLogs.importSettings })
            .from(scraperImportLogs)
            .where(eq(scraperImportLogs.id, importId));
          
          const existingSettings = (currentLog?.importSettings as any) || {};
          
          await db
            .update(scraperImportLogs)
            .set({
              status: "partial",
              completedAt: new Date(),
              errorDetails: progress.errors.length > 0 ? progress.errors.slice(0, 100) as any : null,
              errorMessage: "Import cancelled by user",
              importSettings: {
                ...existingSettings,
                lastCursor: currentCursor,
                pageNumber: pageNumber,
                resumable: true,
              } as any,
            })
            .where(eq(scraperImportLogs.id, importId));
          
          clearCancellation(importId);
          return `Import cancelled. Processed ${progress.processed} vehicles (${progress.created} created, ${progress.updated} updated, ${progress.failed} failed)`;
        }
        
        // Process vehicles sequentially within batch to allow immediate cancellation
        const batchResults: Array<{ scraperVehicle: any; result: any }> = [];
        
        for (const scraperVehicle of batch) {
          // Check for cancellation before processing each vehicle
          if (isImportCancelled(importId)) {
            console.log(`[SCRAPER IMPORT] Import ${importId} cancelled mid-batch - stopping immediately`);
            console.log(`[SCRAPER IMPORT] Saving cursor for resume: page ${pageNumber}, cursor ${currentCursor ? 'present' : 'initial'}`);
            
            // Get existing importSettings to merge with cursor data
            const [currentLog] = await db
              .select({ importSettings: scraperImportLogs.importSettings })
              .from(scraperImportLogs)
              .where(eq(scraperImportLogs.id, importId));
            
            const existingSettings = (currentLog?.importSettings as any) || {};
            
            await db
              .update(scraperImportLogs)
              .set({
                status: "partial",
                completedAt: new Date(),
                vehiclesProcessed: progress.processed,
                vehiclesCreated: progress.created,
                vehiclesUpdated: progress.updated,
                vehiclesSkipped: progress.skipped,
                vehiclesFailed: progress.failed,
                errorDetails: progress.errors.length > 0 ? progress.errors.slice(0, 100) as any : null,
                errorMessage: "Import cancelled by user",
                importSettings: {
                  ...existingSettings,
                  lastCursor: currentCursor,
                  pageNumber: pageNumber,
                  resumable: true,
                } as any,
              })
              .where(eq(scraperImportLogs.id, importId));
            
            clearCancellation(importId);
            return `Import cancelled. Processed ${progress.processed} vehicles (${progress.created} created, ${progress.updated} updated, ${progress.failed} failed)`;
          }
          
          // Track identifiers for reconciliation
          const vin = scraperVehicle.vin || scraperVehicle.VIN;
          const sourceUrl = scraperVehicle.Source_URL;
          
          if (vin && vin.trim()) {
            seenVINs.add(vin);
          }
          if (sourceUrl && sourceUrl.trim()) {
            seenSourceUrls.add(sourceUrl);
          }

          const result = await processVehicle(
            scraperVehicle,
            dealerMappingsMap,
            fieldMappingsMap,
            vertical,
            dryRun,
            scraperName
          );
          
          batchResults.push({ scraperVehicle, result });
        }
        
        // Update stats after batch completes
        for (const { scraperVehicle, result } of batchResults) {
          progress.processed++;
          
          if (result.success) {
            // Update dealer statistics
            if (result.dealerId) {
              await initDealerStats(result.dealerId);
              const stats = dealerStatsMap.get(result.dealerId);
              
              if (stats) {
                if (result.action === "created") {
                  stats.created++;
                  stats.countAfter++;
                } else if (result.action === "updated") {
                  stats.updated++;
                  // Track which fields were updated
                  if (result.updatedFields) {
                    for (const field of result.updatedFields) {
                      stats.updatedFieldsSummary[field] = (stats.updatedFieldsSummary[field] || 0) + 1;
                    }
                  }
                }
              }
            }

            if (result.action === "created") {
              progress.created++;
            } else if (result.action === "updated") {
              progress.updated++;
            } else if (result.action === "restored") {
              progress.restored++;
              progress.updated++; // Also count as updated for total stats
            } else {
              progress.skipped++;
            }
          } else {
            progress.failed++;
            if (result.error) {
              progress.errors.push({
                vin: scraperVehicle.vin || scraperVehicle.VIN || "unknown",
                error: result.error,
                make: result.make || scraperVehicle.Make,
                model: result.model || scraperVehicle.Model,
                year: result.year || scraperVehicle.Year,
                stockNumber: result.stockNumber || scraperVehicle.Stock_Number,
                dealerName: result.dealerName || scraperVehicle.Dealer_Name,
              });
            }
          }
        }
        
        // Update progress after each batch (stats only, cursor saved after full page)
        await db
          .update(scraperImportLogs)
          .set({
            vehiclesProcessed: progress.processed,
            vehiclesCreated: progress.created,
            vehiclesUpdated: progress.updated,
            vehiclesSkipped: progress.skipped,
            vehiclesFailed: progress.failed,
          })
          .where(eq(scraperImportLogs.id, importId));
          
        console.log(`[SCRAPER IMPORT] Batch ${Math.ceil(progress.processed / BATCH_SIZE)} complete: ${progress.processed} total processed (${progress.created} created, ${progress.updated} updated, ${progress.failed} failed)`);
      }
      
      // Check if there are more pages
      if (inventoryData.nextCursor) {
        currentCursor = inventoryData.nextCursor;
        pageNumber++;
        
        // Save cursor for resume AFTER completing full page - save nextCursor so resume starts from next page
        // Get existing importSettings to merge with cursor data
        const [currentLog] = await db
          .select({ importSettings: scraperImportLogs.importSettings })
          .from(scraperImportLogs)
          .where(eq(scraperImportLogs.id, importId));
        
        const existingSettings = (currentLog?.importSettings as any) || {};
        
        await db
          .update(scraperImportLogs)
          .set({
            importSettings: {
              ...existingSettings,
              lastCursor: currentCursor, // This is now the NEXT page's cursor
              pageNumber: pageNumber,
              resumable: true,
            } as any,
          })
          .where(eq(scraperImportLogs.id, importId));
        
        console.log(`[SCRAPER IMPORT] More pages available, saved cursor for page ${pageNumber}`);
      } else {
        console.log(`[SCRAPER IMPORT] No more pages, import complete after ${pageNumber} page(s)`);
        allVehiclesFetched = true;
      }
      
      // If user specified offset-based pagination (legacy), only fetch one page
      if (offset !== undefined) {
        console.log(`[SCRAPER IMPORT] Using offset-based pagination, stopping after first page`);
        allVehiclesFetched = true;
      }
    }

    // Mark vehicles not in this import as "Sold" (inventory reconciliation)
    // This ensures our inventory count matches the API snapshot
    if (!dryRun && (seenVINs.size > 0 || seenSourceUrls.size > 0)) {
      console.log(`[SCRAPER IMPORT] Starting inventory reconciliation...`);
      console.log(`[SCRAPER IMPORT] API snapshot: ${seenVINs.size} unique VINs, ${seenSourceUrls.size} unique Source URLs`);
      
      // Get all existing vehicles from ANY scraper source that are "In Stock" or "pending"
      const existingVehicles = await db
        .select({ 
          id: vehicles.id, 
          vin: vehicles.vin, 
          stockNumber: vehicles.stockNumber, 
          dealerId: vehicles.dealerId,
          sourceUrl: sql<string>`${vehicles.rawApiData}->>'Source_URL'`
        })
        .from(vehicles)
        .where(
          and(
            sql`${vehicles.scraperName} IS NOT NULL`, // All scraped vehicles
            sql`${vehicles.status} IN ('In Stock', 'pending')`
          )
        );
      
      console.log(`[SCRAPER IMPORT] Found ${existingVehicles.length} existing "In Stock" or "pending" scraped vehicles`);
      
      // Mark vehicles not seen in this import as "Sold"
      // Check both VIN (for vehicles with VIN) and Source_URL (for VIN-less vehicles)
      let markedAsSold = 0;
      let markedByVin = 0;
      let markedByUrl = 0;
      
      for (const existing of existingVehicles) {
        const hasVin = existing.vin && existing.vin.trim();
        const hasUrl = existing.sourceUrl && existing.sourceUrl.trim();
        
        let shouldMarkSold = false;
        
        if (hasVin) {
          // Vehicle has VIN - check if VIN is in the API snapshot
          if (!seenVINs.has(existing.vin!)) {
            shouldMarkSold = true;
            markedByVin++;
          }
        } else if (hasUrl) {
          // Vehicle has no VIN but has Source URL - check if URL is in the API snapshot
          if (!seenSourceUrls.has(existing.sourceUrl!)) {
            shouldMarkSold = true;
            markedByUrl++;
          }
        }
        // Vehicles with neither VIN nor Source URL can't be reliably tracked
        
        if (shouldMarkSold) {
          await db
            .update(vehicles)
            .set({ 
              status: "Sold",
              isActive: false,
              soldDate: new Date() 
            })
            .where(eq(vehicles.id, existing.id));
          markedAsSold++;
        }
      }
      
      progress.markedSold = markedAsSold;
      
      if (markedAsSold > 0) {
        console.log(`[SCRAPER IMPORT] Marked ${markedAsSold} vehicle(s) as Sold (${markedByVin} by VIN, ${markedByUrl} by URL)`);
      } else {
        console.log(`[SCRAPER IMPORT] No vehicles marked as Sold - all existing vehicles still in feed`);
      }
      
      // Log reconciliation summary
      console.log(`[SCRAPER IMPORT] Reconciliation complete: ${progress.restored} restored, ${markedAsSold} marked sold`);
    }

    // Calculate after count
    const [afterCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehicles)
      .where(eq(vehicles.scraperName, dealer ? dealer : "Scraper API"));
    const totalCountAfter = Number(afterCount?.count || 0);

    // Convert dealer stats to array for storage
    const dealerStatsArray = Array.from(dealerStatsMap.values()).map(stats => ({
      dealerId: stats.dealerId,
      dealerName: stats.dealerName,
      countBefore: stats.countBefore,
      countAfter: stats.countAfter,
      created: stats.created,
      updated: stats.updated,
      updatedFieldsSummary: stats.updatedFieldsSummary,
    }));

    // Finalize import log with reconciliation stats
    await db
      .update(scraperImportLogs)
      .set({
        status: "completed",
        completedAt: new Date(),
        vehiclesProcessed: progress.processed,
        vehiclesCreated: progress.created,
        vehiclesUpdated: progress.updated,
        vehiclesSkipped: progress.skipped,
        vehiclesFailed: progress.failed,
        totalCountBefore,
        totalCountAfter,
        dealerStats: dealerStatsArray as any,
        errorDetails: progress.errors.length > 0 ? progress.errors as any : null,
        // Reconciliation stats stored in importSettings for now (until schema update)
        importSettings: {
          dealer,
          vertical,
          limit,
          offset,
          dryRun,
          reconciliation: {
            restored: progress.restored,
            markedSold: progress.markedSold,
            apiVinCount: seenVINs.size,
            apiSourceUrlCount: seenSourceUrls.size,
          }
        } as any,
      })
      .where(eq(scraperImportLogs.id, importId));

    // Update dealer mapping statistics
    if (!dryRun) {
      await updateDealerMappingStatistics(scraperName);
    }

    // Invalidate cache after successful import
    if (!dryRun && (progress.created > 0 || progress.updated > 0)) {
      console.log("Invalidating cache after scraper import...");
      await cacheService.invalidateAll();
    }

    console.log(
      `Import completed: ${progress.processed} processed, ${progress.created} created, ` +
      `${progress.updated} updated (${progress.restored} restored from sold), ` +
      `${progress.markedSold} marked sold, ${progress.skipped} skipped, ${progress.failed} failed`
    );

    return importId;
  } catch (error: any) {
    // Check if this is a cancellation (from abort controller or manual check)
    const isCancelled = error.isCancelled || isImportCancelled(importId);
    
    if (isCancelled) {
      console.log(`[SCRAPER IMPORT] Import ${importId} cancelled by user - processed ${progress.processed} vehicles`);
      
      // Update import log with cancelled status
      await db
        .update(scraperImportLogs)
        .set({
          status: "partial",
          completedAt: new Date(),
          errorMessage: "Import cancelled by user",
          vehiclesProcessed: progress.processed,
          vehiclesCreated: progress.created,
          vehiclesUpdated: progress.updated,
          vehiclesSkipped: progress.skipped,
          vehiclesFailed: progress.failed,
          errorDetails: progress.errors.length > 0 ? progress.errors.slice(0, 100) as any : null,
        })
        .where(eq(scraperImportLogs.id, importId));
      
      clearCancellation(importId);
      return `Import cancelled. Processed ${progress.processed} vehicles (${progress.created} created, ${progress.updated} updated, ${progress.failed} failed)`;
    }
    
    console.error("Import failed:", error);

    // Determine if this is a partial import (some progress was made) or complete failure
    const hasProgress = progress.processed > 0;
    const status = hasProgress ? "partial" : "failed";
    
    // Build a descriptive error message
    let errorMessage = error.message;
    if (error.isTimeout) {
      errorMessage = `API timeout after ${progress.processed} vehicles processed. The scraper service may be experiencing issues.`;
    } else if (error.statusCode) {
      errorMessage = `API error (${error.statusCode}) after ${progress.processed} vehicles processed: ${error.message}`;
    }

    console.log(`[SCRAPER IMPORT] Marking import as "${status}" - processed ${progress.processed} vehicles before error`);

    // Mark import as failed or partial
    await db
      .update(scraperImportLogs)
      .set({
        status: status,
        completedAt: new Date(),
        errorMessage: errorMessage,
        vehiclesProcessed: progress.processed,
        vehiclesCreated: progress.created,
        vehiclesUpdated: progress.updated,
        vehiclesSkipped: progress.skipped,
        vehiclesFailed: progress.failed,
        errorDetails: progress.errors.length > 0 ? progress.errors.slice(0, 100) as any : null,
      })
      .where(eq(scraperImportLogs.id, importId));

    throw error;
  } finally {
    // Always cleanup the abort controller
    cleanupImportAbortController(importId);
    clearCancellation(importId);
  }
}
