import { db } from "@/lib/db";
import { 
  vehicles, dealers, importJobs, feedConfigs, scraperDealerMappings, scraperDealerMappingRules, scraperFieldMappings, scraperImportLogs, columnMappings,
  rvTypeAliases, rvMakeAliases, rvModelAliases, rvFloorplanAliases,
  boatTypeAliases, boatMakeAliases, boatModelAliases,
  cycleTypeAliases, cycleMakeAliases, cycleModelAliases,
  atvTypeAliases, atvMakeAliases, atvModelAliases,
  autoTypeAliases, autoMakeAliases, autoModelAliases,
  snowmobileTypeAliases, snowmobileMakeAliases, snowmobileModelAliases
} from "@/lib/db/schema";
import { eq, and, desc, sql, inArray, isNull } from "drizzle-orm";
import { fetchScraperInventory, checkScraperAPIHealth, createImportAbortController, cleanupImportAbortController, abortImportRequests, type ScraperVehicle } from "./scraper-api-service";
import { fetchFeedData } from "./feed-sources";
import { cacheService } from "./cache-service";
import { sortImagesByPriority, filterValidImages } from "@/lib/image-utils";
import { discoverHostsFromImportedVehicles } from "./image-host-service";

function normalizeVerticalFromApiData(scraperVehicle: ScraperVehicle): string {
  const apiVertical = scraperVehicle._vertical || '';
  const typeMain = scraperVehicle['Type (Main)'] || '';
  const typeLower = typeMain.toLowerCase();
  
  if (!apiVertical) {
    return 'rv';
  }
  
  const verticalLower = apiVertical.toLowerCase();
  
  if (verticalLower === 'rv') return 'rv';
  if (verticalLower === 'auto') return 'auto';
  if (verticalLower === 'boat') return 'boat';
  if (verticalLower === 'cycle') return 'cycle';
  if (verticalLower === 'atv') return 'atv';
  if (verticalLower === 'snowmobile') return 'snowmobile';
  
  if (verticalLower.includes('atv') && verticalLower.includes('boat') && verticalLower.includes('cycle')) {
    const cycleTypes = ['cruiser', 'standard', 'touring', 'adventure', 'dual sport', 'super sport', 
                        'motorcycle', 'scooter', '3-wheel', 'sport', 'naked', 'sportbike'];
    const atvTypes = ['utility', 'side by side', 'off-road', 'youth', 'atv', '2-passenger', '3-passenger'];
    const boatTypes = ['pontoon', 'bowrider', 'deck boat', 'fishing', 'ski', 'wakeboard', 'cruiser boat'];
    const snowmobileTypes = ['snowmobile', 'trail', 'crossover', 'mountain'];
    
    for (const t of cycleTypes) {
      if (typeLower.includes(t)) return 'cycle';
    }
    for (const t of atvTypes) {
      if (typeLower.includes(t)) return 'atv';
    }
    for (const t of boatTypes) {
      if (typeLower.includes(t)) return 'boat';
    }
    for (const t of snowmobileTypes) {
      if (typeLower.includes(t)) return 'snowmobile';
    }
    
    const make = (scraperVehicle.Make || '').toLowerCase();
    const cycleManufacturers = ['harley-davidson', 'harley', 'honda', 'yamaha', 'kawasaki', 'suzuki', 
                                'indian', 'ducati', 'triumph', 'bmw', 'ktm', 'aprilia', 'vespa'];
    const atvManufacturers = ['can-am', 'polaris', 'arctic cat', 'cfmoto', 'honda', 'yamaha', 'kawasaki'];
    const boatManufacturers = ['sea ray', 'bayliner', 'boston whaler', 'grady-white', 'chaparral', 
                               'cobalt', 'nautique', 'malibu', 'mastercraft', 'regal', 'barletta'];
    
    for (const m of boatManufacturers) {
      if (make.includes(m)) return 'boat';
    }
    
    if (make.includes('can-am') || make.includes('polaris') || make.includes('arctic cat')) return 'atv';
    
    for (const m of cycleManufacturers) {
      if (make.includes(m)) return 'cycle';
    }
    
    return 'atv';
  }
  
  return 'rv';
}

// Cache for normalization lookups (alias_text -> normalized_id)
const normalizationCache: Record<string, Map<string, string>> = {};

// Get alias table for a vertical and field type
function getAliasTable(vertical: string, field: 'type' | 'make' | 'model' | 'floorplan') {
  const tables: Record<string, Record<string, any>> = {
    rv: { type: rvTypeAliases, make: rvMakeAliases, model: rvModelAliases, floorplan: rvFloorplanAliases },
    boat: { type: boatTypeAliases, make: boatMakeAliases, model: boatModelAliases },
    cycle: { type: cycleTypeAliases, make: cycleMakeAliases, model: cycleModelAliases },
    atv: { type: atvTypeAliases, make: atvMakeAliases, model: atvModelAliases },
    auto: { type: autoTypeAliases, make: autoMakeAliases, model: autoModelAliases },
    snowmobile: { type: snowmobileTypeAliases, make: snowmobileMakeAliases, model: snowmobileModelAliases },
  };
  return tables[vertical.toLowerCase()]?.[field];
}

// Get the ID column name for a vertical and field type
function getNormalizedIdColumn(vertical: string, field: 'type' | 'make' | 'model' | 'floorplan'): string {
  return `${vertical.toLowerCase()}_${field}_id`;
}

// Load all aliases for a vertical into cache
async function loadAliasCache(vertical: string): Promise<void> {
  const cacheKey = vertical.toLowerCase();
  if (normalizationCache[cacheKey]) return; // Already loaded
  
  normalizationCache[cacheKey] = new Map();
  
  const fields: Array<'type' | 'make' | 'model' | 'floorplan'> = 
    vertical.toLowerCase() === 'rv' ? ['type', 'make', 'model', 'floorplan'] : ['type', 'make', 'model'];
  
  for (const field of fields) {
    const aliasTable = getAliasTable(vertical, field);
    if (!aliasTable) continue;
    
    try {
      // Query all aliases for this field
      const aliases = await db
        .select({
          aliasText: aliasTable.aliasText,
          normalizedId: field === 'type' ? aliasTable[`${vertical.toLowerCase()}TypeId`] :
                        field === 'make' ? aliasTable[`${vertical.toLowerCase()}MakeId`] :
                        field === 'model' ? aliasTable[`${vertical.toLowerCase()}ModelId`] :
                        aliasTable[`${vertical.toLowerCase()}FloorplanId`]
        })
        .from(aliasTable);
      
      for (const alias of aliases) {
        if (alias.aliasText && alias.normalizedId) {
          // Store with lowercase key for case-insensitive lookup
          const key = `${field}:${alias.aliasText.toLowerCase().trim()}`;
          normalizationCache[cacheKey].set(key, alias.normalizedId);
        }
      }
    } catch (err) {
      console.error(`[NORMALIZATION] Failed to load ${field} aliases for ${vertical}:`, err);
    }
  }
  
  console.log(`[NORMALIZATION] Loaded ${normalizationCache[cacheKey].size} aliases for ${vertical}`);
}

// Look up normalized ID for a value
function lookupNormalizedId(vertical: string, field: 'type' | 'make' | 'model' | 'floorplan', value: string): string | null {
  if (!value) return null;
  const cacheKey = vertical.toLowerCase();
  const cache = normalizationCache[cacheKey];
  if (!cache) return null;
  
  const lookupKey = `${field}:${value.toLowerCase().trim()}`;
  return cache.get(lookupKey) || null;
}

// Apply normalization to vehicle data
async function applyNormalization(data: any, vertical: string): Promise<any> {
  if (!vertical) return data;
  
  // Ensure cache is loaded
  await loadAliasCache(vertical);
  
  const v = vertical.toLowerCase();
  
  // Look up type
  if (data.type) {
    const typeId = lookupNormalizedId(vertical, 'type', data.type);
    if (typeId) {
      data[`${v}TypeId`] = typeId;
    }
  }
  
  // Look up make
  if (data.make) {
    const makeId = lookupNormalizedId(vertical, 'make', data.make);
    if (makeId) {
      data[`${v}MakeId`] = makeId;
    }
  }
  
  // Look up model
  if (data.model) {
    const modelId = lookupNormalizedId(vertical, 'model', data.model);
    if (modelId) {
      data[`${v}ModelId`] = modelId;
    }
  }
  
  // Look up floorplan (RV only)
  if (v === 'rv' && data.floorplan) {
    const floorplanId = lookupNormalizedId(vertical, 'floorplan', data.floorplan);
    if (floorplanId) {
      data.rvFloorplanId = floorplanId;
    }
  }
  
  return data;
}

// Clear normalization cache (call when aliases are updated)
export function clearNormalizationCache(vertical?: string): void {
  if (vertical) {
    delete normalizationCache[vertical.toLowerCase()];
  } else {
    for (const key of Object.keys(normalizationCache)) {
      delete normalizationCache[key];
    }
  }
}

const cancelledImports = new Set<string>();

export function cancelImport(importId: string): boolean {
  cancelledImports.add(importId);
  abortImportRequests(importId);
  console.log(`[IMPORT] Cancel requested for import ${importId}`);
  return true;
}

export function isImportCancelled(importId: string): boolean {
  return cancelledImports.has(importId);
}

function clearCancellation(importId: string): void {
  cancelledImports.delete(importId);
}

interface ImportProgress {
  processed: number;
  created: number;
  updated: number;
  restored: number;
  skipped: number;
  failed: number;
  markedSold: number;
  errors: Array<{ vin: string; error: string; make?: string; model?: string; stockNumber?: string; dealerName?: string }>;
}

function sanitizeNumericValue(value: any): number | null {
  if (value === null || value === undefined) return null;
  const strValue = String(value).trim().toLowerCase();
  const invalidValues = ['n/a', 'na', 'none', 'null', 'nan', 'unknown', '-', '--', ''];
  if (invalidValues.includes(strValue)) return null;
  const cleaned = strValue.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? null : parsed;
}

function sanitizeTransformedData(data: any): any {
  // Strip date fields that could be strings from CSV/FTP - they'll be set properly during upsert
  const dateFields = [
    'createdAt', 'created_at', 'CreatedAt', 'created',
    'updatedAt', 'updated_at', 'UpdatedAt', 'updated',
    'soldDate', 'sold_date', 'SoldDate',
    'listedAt', 'listed_at', 'ListedAt',
    'lastSeen', 'last_seen', 'LastSeen',
    'firstSeen', 'first_seen', 'FirstSeen',
    'inventorySince', 'inventory_since', 'InventorySince',
    'marketCalculatedAt', 'market_calculated_at',
    'date', 'Date', 'timestamp', 'Timestamp'
  ];
  for (const field of dateFields) {
    delete data[field];
  }
  
  // Also remove id field to prevent conflicts
  delete data.id;
  delete data.Id;
  delete data.ID;
  
  // Decimal fields (can have fractional values)
  const numericFields = [
    'advertisedPrice', 'retailPrice', 'marketMedianPrice', 'marketSavingsAmount',
    'length', 'mpgCity', 'mpgHighway'
  ];
  
  // Integer fields (must be whole numbers)
  const integerFields = [
    'year', 'mileage', 'sleeps', 'seats', 'horsepower', 'doors',
    'width', 'interiorHeight', 'exteriorHeight', 'wheelbase', 'weight',
    'percentBelowMarket', 'similarVehicleCount', 'views', 'saves'
  ];
  
  // Array fields (must be arrays, not strings)
  const arrayFields = ['imageUrls', 'features', 'highlights', 'amenities'];

  for (const field of numericFields) {
    if (data[field] !== undefined) {
      data[field] = sanitizeNumericValue(data[field]);
    }
  }
  
  // Cap numeric values to prevent PostgreSQL decimal overflow errors
  // length: decimal(5,1) = max 9999.9
  if (data.length !== null && data.length !== undefined) {
    // If length > 200 feet, it's probably in inches - convert
    if (data.length > 200 && data.length < 2000) {
      data.length = Math.round((data.length / 12) * 10) / 10; // Convert inches to feet
    }
    // Cap at max value for decimal(5,1)
    if (data.length > 9999.9) data.length = null;
    if (data.length < 0) data.length = null;
  }
  
  // mpgCity/mpgHighway: decimal(5,2) = max 999.99
  if (data.mpgCity !== null && data.mpgCity !== undefined) {
    if (data.mpgCity > 999.99 || data.mpgCity < 0) data.mpgCity = null;
  }
  if (data.mpgHighway !== null && data.mpgHighway !== undefined) {
    if (data.mpgHighway > 999.99 || data.mpgHighway < 0) data.mpgHighway = null;
  }

  for (const field of integerFields) {
    if (data[field] !== undefined) {
      const num = sanitizeNumericValue(data[field]);
      data[field] = num !== null ? Math.round(num) : null;
    }
  }
  
  // Ensure array fields are proper arrays
  for (const field of arrayFields) {
    if (data[field] !== undefined) {
      if (Array.isArray(data[field])) {
        // Filter out invalid values from arrays
        data[field] = data[field].filter((v: any) => v != null && v !== '');
      } else if (typeof data[field] === 'string') {
        // Convert comma/pipe/semicolon separated strings to arrays
        const strValue = data[field].trim();
        if (strValue === '' || strValue.toLowerCase() === 'n/a' || strValue.toLowerCase() === 'none') {
          data[field] = [];
        } else {
          data[field] = strValue.split(/[|;\n\t,]+/).map((s: string) => s.trim()).filter(Boolean);
        }
      } else {
        data[field] = [];
      }
    }
  }

  if (data.mileage === null || data.mileage === undefined) data.mileage = 0;
  if (data.year === null || data.year === undefined) {
    if (data.title) {
      const yearMatch = data.title.match(/\b(19|20)\d{2}\b/);
      if (yearMatch) data.year = parseInt(yearMatch[0]);
    }
    if (data.year === null || data.year === undefined) data.year = new Date().getFullYear();
  }
  if (!data.make || data.make.trim() === '') data.make = 'Unknown';
  if (!data.model || data.model.trim() === '') data.model = 'Unknown';
  if (!data.type || data.type.trim() === '') data.type = 'Other';
  if (!data.title || data.title.trim() === '') data.title = `${data.year} ${data.make} ${data.model}`.trim();
  if (!data.location || data.location.trim() === '') data.location = 'Unknown';
  if (!Array.isArray(data.imageUrls)) data.imageUrls = [];

  return data;
}

function isValidImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmedUrl = url.trim().toLowerCase();
  if (!trimmedUrl) return false;
  const videoPatterns = ['youtube.com', 'youtu.be', 'vimeo.com', 'tiktok.com', 'facebook.com/watch'];
  if (videoPatterns.some(p => trimmedUrl.includes(p))) return false;
  const nonImageExtensions = ['.pdf', '.doc', '.mp4', '.avi', '.mov', '.mp3'];
  if (nonImageExtensions.some(ext => trimmedUrl.endsWith(ext))) return false;
  if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) return false;
  return true;
}

function parseImageUrls(imagesField: any): string[] {
  if (!imagesField) return [];
  let urls: string[] = [];
  
  if (Array.isArray(imagesField)) {
    // Handle array of URLs or array of objects with url property
    for (const item of imagesField) {
      if (typeof item === 'string') {
        urls.push(item);
      } else if (typeof item === 'object' && item !== null) {
        // Extract URL from nested object properties (url, image, photo, etc.)
        const url = item.url || item.image || item.photo || item.imageUrl || item.image_url;
        if (typeof url === 'string') {
          urls.push(url);
        }
      }
    }
  } else if (typeof imagesField === 'object' && imagesField !== null) {
    // Handle single object with url property
    const url = imagesField.url || imagesField.image || imagesField.photo || imagesField.imageUrl || imagesField.image_url;
    if (typeof url === 'string') {
      urls.push(url);
    }
  } else if (typeof imagesField === 'string') {
    // Handle delimited strings
    const delimiters = /[|;\n\t,]+/;
    urls = imagesField.split(delimiters).map(u => u.trim()).filter(Boolean);
  }
  
  return urls.filter(isValidImageUrl);
}

async function applyDealerMappingRules(scraperVehicle: ScraperVehicle): Promise<string | null> {
  try {
    // Only use explicit mapping rules - no automatic website domain matching
    const rules = await db
      .select()
      .from(scraperDealerMappingRules)
      .where(eq(scraperDealerMappingRules.isActive, true))
      .orderBy(desc(scraperDealerMappingRules.priority));

    for (const rule of rules) {
      let fieldValue: any = null;
      const sourceFieldLower = rule.sourceField.toLowerCase();
      for (const key in scraperVehicle) {
        if (key.toLowerCase() === sourceFieldLower) {
          fieldValue = scraperVehicle[key];
          break;
        }
      }
      if (!fieldValue) continue;

      const fieldValueStr = String(fieldValue).toLowerCase();
      const matchValueStr = rule.matchValue.toLowerCase();
      let matches = false;
      if (rule.matchType === "equals") matches = fieldValueStr === matchValueStr;
      else if (rule.matchType === "contains") matches = fieldValueStr.includes(matchValueStr);

      if (matches) return rule.dealerId;
    }
    return null;
  } catch (error) {
    console.error("Error applying dealer mapping rules:", error);
    return null;
  }
}

// Marketplace readiness check - vehicles must meet minimum requirements to be active
// Requirements: 2+ valid images AND valid price (advertisedPrice > 0 OR retailPrice > 0)
function checkMarketplaceReadiness(data: any): { ready: boolean; reason?: string } {
  // Check images: must have at least 2 valid images
  const imageUrls = Array.isArray(data.imageUrls) ? data.imageUrls : [];
  const validImages = imageUrls.filter((url: string) => url && typeof url === 'string' && url.trim() !== '');
  if (validImages.length < 2) {
    return { ready: false, reason: `Only ${validImages.length} image(s), need at least 2` };
  }
  
  // Check price: must have a valid price > 0
  const advertisedPrice = parseFloat(data.advertisedPrice) || 0;
  const retailPrice = parseFloat(data.retailPrice) || 0;
  if (advertisedPrice <= 0 && retailPrice <= 0) {
    return { ready: false, reason: 'No valid price' };
  }
  
  return { ready: true };
}

function applyTransformation(value: any, transformRule: string | null): any {
  if (value === undefined || value === null || value === "") return value;
  if (!transformRule) return value;
  
  switch (transformRule) {
    case "parseInt":
      const intVal = parseInt(String(value).replace(/[^0-9]/g, ""));
      return !isNaN(intVal) ? intVal : null;
      
    case "parsePrice":
      const priceStr = typeof value === 'string' ? value.replace(/[^0-9.]/g, "") : String(value);
      const price = parseFloat(priceStr);
      return !isNaN(price) ? price : null;
      
    case "parseMileage":
      const mileageStr = typeof value === 'string' ? value.replace(/[^0-9]/g, "") : String(value);
      const mileage = parseInt(mileageStr);
      return !isNaN(mileage) ? mileage : 0;
      
    case "normalizeCondition":
      const condition = String(value).toLowerCase();
      if (condition.includes("new")) return "new";
      if (condition.includes("used")) return "used";
      return value;
      
    case "parseImages":
      return parseImageUrls(value);
      
    case "parseArray":
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        return value.split(/[|;\n\t,]+/).map((s: string) => s.trim()).filter(Boolean);
      }
      return [value];
      
    default:
      return value;
  }
}

async function transformVehicleData(
  scraperVehicle: ScraperVehicle,
  fieldMappings: Map<string, { target: string; transform: string | null }>,
  dealerId: string | null,
  vertical: string,
  scraperName: string = "Scraper API"
): Promise<any> {
  const actualVertical = normalizeVerticalFromApiData(scraperVehicle);
  
  const transformed: any = {
    dealerId,
    vertical: actualVertical,
    status: dealerId ? "In Stock" : "pending",
    isActive: !!dealerId,
    scraperName,
    rawApiData: scraperVehicle,
    source: "scraper",
  };

  // Temporary storage for location building
  let dealerCity: string | null = null;
  let dealerState: string | null = null;

  // Apply all field mappings from database with transformations
  for (const [scraperField, mapping] of Array.from(fieldMappings.entries())) {
    const rawValue = scraperVehicle[scraperField];
    if (rawValue === undefined || rawValue === null || rawValue === "") continue;
    
    const transformedValue = applyTransformation(rawValue, mapping.transform);
    if (transformedValue === undefined || transformedValue === null) continue;
    
    // Handle special internal fields for location building
    if (mapping.target === "_dealerCity") {
      dealerCity = String(transformedValue);
    } else if (mapping.target === "_dealerState") {
      dealerState = String(transformedValue);
    } else {
      transformed[mapping.target] = transformedValue;
    }
  }

  // Build location from city/state if not directly mapped
  if (!transformed.location && (dealerCity || dealerState)) {
    transformed.location = [dealerCity, dealerState].filter(Boolean).join(", ") || "Unknown";
  }

  // Generate title if not mapped
  if (!transformed.title && (transformed.year || transformed.make || transformed.model)) {
    transformed.title = `${transformed.year || ""} ${transformed.make || ""} ${transformed.model || ""}`.trim();
  }

  // Ensure imageUrls is always an array, filter invalid images, and sort for front exterior first
  if (!Array.isArray(transformed.imageUrls)) transformed.imageUrls = [];
  transformed.imageUrls = sortImagesByPriority(filterValidImages(transformed.imageUrls));
  
  // Set primaryImageUrl to the first (best) image for quick access
  if (transformed.imageUrls.length > 0) {
    transformed.primaryImageUrl = transformed.imageUrls[0];
  }
  
  // Default mileage to 0 if not set
  if (transformed.mileage === undefined) transformed.mileage = 0;

  // Sanitize data first so prices are properly parsed
  const sanitized = sanitizeTransformedData(transformed);
  
  // Apply marketplace readiness check - vehicle must have 2+ images AND valid price
  // This happens AFTER field mappings and sanitization so we have accurate data
  const marketplaceCheck = checkMarketplaceReadiness(sanitized);
  if (dealerId && !marketplaceCheck.ready) {
    // Has dealer but doesn't meet marketplace requirements - set inactive
    sanitized.isActive = false;
    sanitized.status = "pending"; // Keep as pending until requirements are met
    console.log(`[IMPORT-QUALITY] Vehicle marked inactive: ${marketplaceCheck.reason} | VIN: ${sanitized.vin || 'N/A'} | ${sanitized.make} ${sanitized.model}`);
  }
  
  return sanitized;
}

// Pre-loaded vehicle cache for fast lookups (eliminates per-vehicle DB queries)
interface VehicleCache {
  byVin: Map<string, { id: string; status: string }>;
  bySourceUrl: Map<string, { id: string; status: string }>;
}

async function loadVehicleCache(): Promise<VehicleCache> {
  console.log(`[IMPORT] Pre-loading existing vehicle VINs for fast lookups...`);
  const startTime = Date.now();
  
  // Only load scraper-sourced vehicles (feedConfigId IS NULL)
  const existingVehicles = await db
    .select({ 
      id: vehicles.id, 
      vin: vehicles.vin, 
      status: vehicles.status,
      sourceUrl: sql<string>`${vehicles.rawApiData}->>'Source_URL'`
    })
    .from(vehicles)
    .where(and(
      sql`${vehicles.scraperName} IS NOT NULL`,
      isNull(vehicles.feedConfigId)
    ));
  
  const cache: VehicleCache = {
    byVin: new Map(),
    bySourceUrl: new Map(),
  };
  
  for (const v of existingVehicles) {
    if (v.vin) {
      cache.byVin.set(v.vin, { id: v.id, status: v.status || '' });
    }
    if (v.sourceUrl) {
      cache.bySourceUrl.set(v.sourceUrl, { id: v.id, status: v.status || '' });
    }
  }
  
  console.log(`[IMPORT] Loaded ${cache.byVin.size} VINs and ${cache.bySourceUrl.size} Source URLs in ${Date.now() - startTime}ms`);
  return cache;
}

// Build a cache for just the VINs/URLs in the current page (avoids loading entire table)
async function buildPageVehicleCache(vins: string[], sourceUrls: string[]): Promise<VehicleCache> {
  const cache: VehicleCache = {
    byVin: new Map(),
    bySourceUrl: new Map(),
  };

  // Query for existing vehicles by VIN (batch query)
  // Only match scraper-sourced vehicles (feedConfigId IS NULL), not feed-sourced ones
  if (vins.length > 0) {
    const existingByVin = await db
      .select({ 
        id: vehicles.id, 
        vin: vehicles.vin, 
        status: vehicles.status 
      })
      .from(vehicles)
      .where(and(
        inArray(vehicles.vin, vins),
        sql`${vehicles.scraperName} IS NOT NULL`,
        isNull(vehicles.feedConfigId)
      ));
    
    for (const v of existingByVin) {
      if (v.vin) {
        cache.byVin.set(v.vin, { id: v.id, status: v.status || '' });
      }
    }
  }

  // Query for existing vehicles by Source URL (batch query)
  // Only match scraper-sourced vehicles (feedConfigId IS NULL), not feed-sourced ones
  if (sourceUrls.length > 0) {
    const existingByUrl = await db
      .select({ 
        id: vehicles.id,
        status: vehicles.status,
        sourceUrl: sql<string>`${vehicles.rawApiData}->>'Source_URL'`
      })
      .from(vehicles)
      .where(and(
        sql`${vehicles.rawApiData}->>'Source_URL' = ANY(${sql`ARRAY[${sql.join(sourceUrls.map(u => sql`${u}`), sql`, `)}]::text[]`})`,
        sql`${vehicles.scraperName} IS NOT NULL`,
        isNull(vehicles.feedConfigId)
      ));
    
    for (const v of existingByUrl) {
      if (v.sourceUrl) {
        cache.bySourceUrl.set(v.sourceUrl, { id: v.id, status: v.status || '' });
      }
    }
  }

  return cache;
}

async function processVehicle(
  scraperVehicle: ScraperVehicle,
  dealerMappings: Map<string, string>,
  fieldMappings: Map<string, { target: string; transform: string | null }>,
  vertical: string,
  scraperName: string = "Scraper API",
  vehicleCache?: VehicleCache
): Promise<{ success: boolean; action: "created" | "updated" | "skipped" | "restored"; error?: string }> {
  try {
    let vin = scraperVehicle.vin || scraperVehicle.VIN || null;
    if (vin) {
      const vinLower = String(vin).toLowerCase().trim();
      // Exclude placeholder VINs that would cause false deduplication matches
      if (['nan', 'unknown', 'n/a', 'none', 'null', '', 'tbd', 'pending', 'na', 'vin'].includes(vinLower)) vin = null;
    }

    let stockNumber = scraperVehicle.Stock_Number || null;
    if (stockNumber) {
      const stockLower = String(stockNumber).toLowerCase().trim();
      if (['nan', 'unknown', 'n/a', 'none', 'null', ''].includes(stockLower)) stockNumber = null;
    }

    if (!vin && !stockNumber) {
      return { success: false, action: "skipped", error: "Missing both VIN and Stock Number" };
    }

    let dealerId = await applyDealerMappingRules(scraperVehicle);
    if (!dealerId) {
      const dealerName = scraperVehicle.Dealer_Name;
      dealerId = dealerName ? (dealerMappings.get(dealerName) || null) : null;
    }

    const transformedData = await transformVehicleData(scraperVehicle, fieldMappings, dealerId, vertical, scraperName);

    // Apply normalization to set type/make/model IDs based on aliases
    // Use the actual vertical from transformed data (derived from API's _vertical field)
    const actualVertical = transformedData.vertical || vertical;
    if (actualVertical) {
      await applyNormalization(transformedData, actualVertical);
    }

    const sourceUrl = scraperVehicle.Source_URL || '';
    let existingVehicle: { id: string; status: string } | undefined;

    // Use pre-loaded cache for fast lookups (no DB query needed!)
    if (vehicleCache) {
      if (vin) {
        existingVehicle = vehicleCache.byVin.get(vin);
      } else if (sourceUrl) {
        existingVehicle = vehicleCache.bySourceUrl.get(sourceUrl);
      }
    } else {
      // Fallback to DB query if no cache provided
      if (vin) {
        const [result] = await db
          .select({ id: vehicles.id, status: vehicles.status })
          .from(vehicles)
          .where(and(eq(vehicles.vin, vin), sql`${vehicles.scraperName} IS NOT NULL`))
          .limit(1);
        if (result) existingVehicle = { id: result.id, status: result.status || '' };
      } else if (sourceUrl) {
        const [result] = await db
          .select({ id: vehicles.id, status: vehicles.status })
          .from(vehicles)
          .where(and(sql`${vehicles.rawApiData}->>'Source_URL' = ${sourceUrl}`, sql`${vehicles.scraperName} IS NOT NULL`))
          .limit(1);
        if (result) existingVehicle = { id: result.id, status: result.status || '' };
      }
    }

    if (existingVehicle) {
      const wasRestored = existingVehicle.status === 'Sold';
      const matchType = vin ? 'VIN' : 'Source_URL';
      const matchValue = vin || sourceUrl;
      console.log(`[IMPORT-DUP] ${wasRestored ? 'RESTORED' : 'UPDATED'} existing vehicle - Match: ${matchType}="${matchValue}" | Dealer: ${scraperVehicle.Dealer_Name || 'unknown'} | ID: ${existingVehicle.id}`);
      
      // Use transformedData's isActive and status which already include marketplace readiness check
      // Only override to pending/inactive if no dealer, otherwise trust the transformed values
      const finalStatus = transformedData.status || (dealerId ? "In Stock" : "pending");
      const finalIsActive = transformedData.isActive !== undefined ? transformedData.isActive : !!dealerId;
      
      await db
        .update(vehicles)
        .set({
          ...transformedData,
          status: finalStatus,
          isActive: finalIsActive,
          soldDate: null,
          updatedAt: new Date(),
        })
        .where(eq(vehicles.id, existingVehicle.id));

      // Update cache with new status
      if (vehicleCache && vin) {
        vehicleCache.byVin.set(vin, { id: existingVehicle.id, status: finalStatus });
      }

      return { success: true, action: wasRestored ? "restored" : "updated" };
    } else {
      const [inserted] = await db.insert(vehicles).values(transformedData).returning({ id: vehicles.id });
      
      // Add to cache for future lookups
      if (vehicleCache && inserted) {
        if (vin) vehicleCache.byVin.set(vin, { id: inserted.id, status: transformedData.status });
        if (sourceUrl) vehicleCache.bySourceUrl.set(sourceUrl, { id: inserted.id, status: transformedData.status });
      }
      
      return { success: true, action: "created" };
    }
  } catch (error: any) {
    console.error("Error processing vehicle:", error);
    return { success: false, action: "skipped", error: error.message };
  }
}

export interface ImportOptions {
  dealer?: string;
  vertical?: string;
  limit?: number;
  importId: string;
  userId?: string;
}

export async function processScraperImport(options: ImportOptions): Promise<string> {
  // API max limit is 5000 with always-on server
  const { dealer, vertical = "rv", limit = 5000, importId, userId } = options;

  clearCancellation(importId);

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

  const abortController = createImportAbortController(importId);
  
  // Persistent error type aggregation - declared outside try block for catch access
  const errorTypeCounts = new Map<string, number>();

  try {
    // Count in-stock vehicles BEFORE import (scraper vehicles only)
    const [beforeCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(eq(vehicles.status, 'In Stock'), sql`${vehicles.scraperName} IS NOT NULL`));
    const inStockBefore = beforeCount?.count || 0;

    await db
      .update(scraperImportLogs)
      .set({ status: "running", startedAt: new Date(), totalCountBefore: inStockBefore })
      .where(eq(scraperImportLogs.id, importId));

    const dealerMappingsData = await db
      .select({ scraperDealerName: scraperDealerMappings.scraperDealerName, dealerId: scraperDealerMappings.dealerId })
      .from(scraperDealerMappings)
      .where(eq(scraperDealerMappings.isActive, true));

    const dealerMappingsMap = new Map<string, string>(
      dealerMappingsData.map(m => [m.scraperDealerName, m.dealerId])
    );

    const fieldMappingsData = await db
      .select({ 
        scraperFieldName: scraperFieldMappings.scraperFieldName, 
        targetFieldName: scraperFieldMappings.targetFieldName,
        transformationRule: scraperFieldMappings.transformationRule 
      })
      .from(scraperFieldMappings)
      .where(eq(scraperFieldMappings.status, "active"));

    const fieldMappingsMap = new Map<string, { target: string; transform: string | null }>(
      fieldMappingsData.map(m => [m.scraperFieldName, { target: m.targetFieldName, transform: m.transformationRule }])
    );
    
    console.log(`[IMPORT] Loaded ${fieldMappingsMap.size} field mappings from database`);

    const scraperName = dealer ? `Scraper API (${dealer})` : "Scraper API";
    const seenVINs = new Set<string>();

    // STREAMING APPROACH: Fetch and process one page at a time to minimize memory usage
    // This allows handling 300K+ vehicles without memory pressure
    console.log(`[IMPORT] Using STREAMING PAGINATED API (memory-efficient mode)...`);
    
    // Get total count from health check first
    let apiVehicleCount = 0;
    try {
      const healthCheck = await checkScraperAPIHealth();
      apiVehicleCount = healthCheck.feedEndpoint?.vehicleCount || 0;
      console.log(`[IMPORT] Paginated API reports ${apiVehicleCount} total vehicles`);
    } catch (e) {
      console.log(`[IMPORT] Could not check API count, proceeding anyway:`, (e as Error).message);
    }
    
    // Streaming pagination - process each page immediately, don't accumulate in memory
    const PAGE_SIZE = 1000;
    let offset = 0;
    let hasMore = true;
    let pageNum = 0;
    let totalProcessed = 0;
    
    while (hasMore) {
      if (isImportCancelled(importId)) {
        console.log(`[IMPORT] Import cancelled during paginated fetch`);
        break;
      }
      
      pageNum++;
      console.log(`[IMPORT] Fetching and processing page ${pageNum} (offset: ${offset}, limit: ${PAGE_SIZE})...`);
      
      let pageData;
      try {
        pageData = await fetchScraperInventory(dealer, PAGE_SIZE, offset, abortController.signal);
      } catch (fetchError: any) {
        console.error(`[IMPORT] Error fetching page ${pageNum}:`, fetchError.message);
        // Save checkpoint for resume and continue with partial import
        await db
          .update(scraperImportLogs)
          .set({ 
            status: "partial",
            vehiclesProcessed: totalProcessed,
            importSettings: {
              vertical,
              dealer,
              lastOffset: offset,
              pageNumber: pageNum,
              canResume: true,
              error: fetchError.message
            } as any
          })
          .where(eq(scraperImportLogs.id, importId));
        throw fetchError;
      }
      
      if (!pageData.vehicles || pageData.vehicles.length === 0) {
        console.log(`[IMPORT] No more vehicles on page ${pageNum}`);
        hasMore = false;
        break;
      }
      
      // Filter by dealer if specified (before processing)
      let pageVehicles = pageData.vehicles;
      if (dealer) {
        pageVehicles = pageVehicles.filter((v: ScraperVehicle) => {
          const dealerName = v.dealerName || v.Dealer_Name || '';
          return dealerName.toLowerCase().includes(dealer.toLowerCase());
        });
      }
      
      offset += pageData.vehicles.length;
      
      // Check if there are more pages
      const expectedTotal = apiVehicleCount || pageData.total || 0;
      hasMore = pageData.nextCursor !== undefined || (expectedTotal > 0 && offset < expectedTotal);
      
      console.log(`[IMPORT] Processing ${pageVehicles.length} vehicles from page ${pageNum} (total offset: ${offset}/${expectedTotal || '?'})...`);
      
      // PROCESS THIS PAGE IMMEDIATELY - don't accumulate in memory
      // Process vehicles in smaller batches for this page
      const BATCH_SIZE = 100; // Smaller batches for more frequent commits
      const pageBatches = Math.ceil(pageVehicles.length / BATCH_SIZE);
      
      for (let batchNum = 0; batchNum < pageBatches; batchNum++) {
        if (isImportCancelled(importId)) {
          console.log(`[IMPORT] Import ${importId} cancelled`);
          hasMore = false;
          break;
        }

        const batchStart = batchNum * BATCH_SIZE;
        const batchEnd = Math.min(batchStart + BATCH_SIZE, pageVehicles.length);
        const batchVehicles = pageVehicles.slice(batchStart, batchEnd);

        // Build per-batch cache for fast lookups
        const batchVins = batchVehicles
          .map(v => v.vin || v.VIN)
          .filter((vin): vin is string => !!vin && !['nan', 'unknown', 'n/a', 'none', 'null', ''].includes(String(vin).toLowerCase().trim()));
        
        const batchSourceUrls = batchVehicles
          .map(v => v.Source_URL)
          .filter((url): url is string => !!url);

        const pageCache = await buildPageVehicleCache(batchVins, batchSourceUrls);

        // Process all vehicles in this batch
        const results = await Promise.all(
          batchVehicles.map(scraperVehicle => 
            processVehicle(scraperVehicle, dealerMappingsMap, fieldMappingsMap, vertical, scraperName, pageCache)
              .then(result => ({ result, scraperVehicle }))
              .catch(error => ({ result: { success: false as const, action: undefined as any, error: error.message }, scraperVehicle }))
          )
        );

        for (const { result, scraperVehicle } of results) {
          progress.processed++;
          totalProcessed++;
          if (result.success && result.action) {
            if (result.action === "created") progress.created++;
            else if (result.action === "updated") progress.updated++;
            else if (result.action === "restored") progress.restored++;
          } else if (!result.success) {
            progress.failed++;
            if (result.error) {
              const errorType = result.error.substring(0, 100);
              errorTypeCounts.set(errorType, (errorTypeCounts.get(errorType) || 0) + 1);
              
              if (progress.errors.length < 100) {
                progress.errors.push({
                  vin: scraperVehicle.vin || scraperVehicle.VIN || '',
                  error: result.error,
                  make: scraperVehicle.Make,
                  model: scraperVehicle.Model,
                  stockNumber: scraperVehicle.Stock_Number || scraperVehicle['Stock Number'],
                  dealerName: scraperVehicle.Dealer_Name,
                });
              }
            }
          }
          const vehicleVin = scraperVehicle.vin || scraperVehicle.VIN;
          if (vehicleVin) seenVINs.add(vehicleVin);
        }
      } // End batch loop within page
      
      // Update progress after each page (more frequent checkpoints)
      const errorSummary = Object.fromEntries(errorTypeCounts);
      await db
        .update(scraperImportLogs)
        .set({
          vehiclesProcessed: progress.processed,
          vehiclesCreated: progress.created,
          vehiclesUpdated: progress.updated,
          vehiclesSkipped: progress.skipped,
          vehiclesFailed: progress.failed,
          errorDetails: {
            errors: progress.errors.slice(-50),
            errorTypeSummary: errorSummary,
            totalErrorCount: progress.errors.length,
          } as any,
          importSettings: {
            pageNumber: pageNum,
            lastOffset: offset,
            dealer,
            vertical,
            apiVehicleCount,
            canResume: true,
          } as any,
        })
        .where(eq(scraperImportLogs.id, importId));
        
      console.log(`[IMPORT] Completed page ${pageNum}: ${progress.processed} total processed (${progress.created} created, ${progress.updated} updated)`);
    } // End page loop

    if (seenVINs.size > 0 && !isImportCancelled(importId)) {
      console.log(`[IMPORT] Running inventory reconciliation...`);
      const existingVehicles = await db
        .select({ id: vehicles.id, vin: vehicles.vin })
        .from(vehicles)
        .where(and(sql`${vehicles.scraperName} IS NOT NULL`, sql`${vehicles.status} IN ('In Stock', 'pending')`));

      for (const existing of existingVehicles) {
        if (existing.vin && !seenVINs.has(existing.vin)) {
          await db
            .update(vehicles)
            .set({ status: "Sold", isActive: false, soldDate: new Date() })
            .where(eq(vehicles.id, existing.id));
          progress.markedSold++;
        }
      }
    }

    const isCancelled = isImportCancelled(importId);

    // Count in-stock vehicles AFTER import (scraper vehicles only)
    const [afterCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(eq(vehicles.status, 'In Stock'), sql`${vehicles.scraperName} IS NOT NULL`));
    const inStockAfter = afterCount?.count || 0;

    // Build final error summary with exact counts
    const finalErrorSummary = Object.fromEntries(errorTypeCounts);
    const totalErrors = Array.from(errorTypeCounts.values()).reduce((sum, count) => sum + count, 0);
    
    await db
      .update(scraperImportLogs)
      .set({
        status: isCancelled ? "partial" : "completed",
        completedAt: new Date(),
        vehiclesProcessed: progress.processed,
        vehiclesCreated: progress.created,
        vehiclesUpdated: progress.updated,
        vehiclesSkipped: progress.skipped,
        vehiclesFailed: progress.failed,
        totalCountAfter: inStockAfter,
        errorDetails: {
          errors: progress.errors.slice(0, 100),
          errorTypeSummary: finalErrorSummary,
          totalErrorCount: totalErrors,
        } as any,
        errorMessage: isCancelled ? "Import cancelled by user" : null,
      })
      .where(eq(scraperImportLogs.id, importId));

    if (progress.created > 0 || progress.updated > 0) {
      cacheService.invalidateAll();
      
      // Auto-discover new image hosts from imported vehicles
      try {
        const { discovered } = await discoverHostsFromImportedVehicles({ limit: 500 });
        if (discovered.size > 0) {
          console.log(`[IMPORT] Auto-discovered ${discovered.size} new image host(s): ${Array.from(discovered).join(', ')}`);
        }
      } catch (error) {
        console.error('[IMPORT] Failed to discover image hosts:', error);
      }
    }

    console.log(`[IMPORT] Completed: ${progress.processed} processed, ${progress.created} created, ${progress.updated} updated, ${progress.failed} failed`);

    return importId;
  } catch (error: any) {
    console.error("[IMPORT] Error:", error);

    // Preserve error tracking even on failure
    const catchErrorSummary = Object.fromEntries(errorTypeCounts);
    const catchTotalErrors = Array.from(errorTypeCounts.values()).reduce((sum, count) => sum + count, 0);
    
    await db
      .update(scraperImportLogs)
      .set({
        status: progress.processed > 0 ? "partial" : "failed",
        completedAt: new Date(),
        errorMessage: error.message || "Import interrupted - can be resumed",
        vehiclesProcessed: progress.processed,
        vehiclesCreated: progress.created,
        vehiclesUpdated: progress.updated,
        vehiclesSkipped: progress.skipped,
        vehiclesFailed: progress.failed,
        errorDetails: {
          errors: progress.errors.slice(0, 100),
          errorTypeSummary: catchErrorSummary,
          totalErrorCount: catchTotalErrors,
        } as any,
      })
      .where(eq(scraperImportLogs.id, importId));

    throw error;
  } finally {
    cleanupImportAbortController(importId);
    clearCancellation(importId);
  }
}

// Resume a partial import from where it left off
export async function resumePartialImport(partialImportId: string, preCreatedLogId?: string): Promise<string> {
  // Get the partial import details
  const [partialImport] = await db
    .select()
    .from(scraperImportLogs)
    .where(eq(scraperImportLogs.id, partialImportId))
    .limit(1);

  if (!partialImport) {
    throw new Error("Import not found");
  }

  if (partialImport.status !== "partial") {
    throw new Error(`Cannot resume import with status: ${partialImport.status}`);
  }

  const settings = partialImport.importSettings as any || {};
  // Support both cursor-based (lastCursor) and offset-based (lastOffset) pagination
  if (!settings.canResume || (!settings.lastCursor && !settings.lastOffset)) {
    throw new Error("This import cannot be resumed - no cursor or offset saved");
  }

  const resumePoint = settings.lastCursor || settings.lastOffset;
  console.log(`[IMPORT] Resuming import ${partialImportId} from offset/cursor ${resumePoint}, page ${settings.pageNumber}`);

  let newLog: any;
  
  // Use pre-created log if provided, otherwise create new one
  if (preCreatedLogId) {
    await db
      .update(scraperImportLogs)
      .set({
        vehiclesProcessed: partialImport.vehiclesProcessed,
        vehiclesCreated: partialImport.vehiclesCreated,
        vehiclesUpdated: partialImport.vehiclesUpdated,
        vehiclesSkipped: partialImport.vehiclesSkipped,
        vehiclesFailed: partialImport.vehiclesFailed,
        importSettings: {
          ...settings,
          resumedFrom: partialImportId,
        } as any,
      })
      .where(eq(scraperImportLogs.id, preCreatedLogId));
    newLog = { id: preCreatedLogId };
  } else {
    // Create a new import log for the resumed import
    [newLog] = await db
      .insert(scraperImportLogs)
      .values({
        status: "running",
        startedAt: new Date(),
        vehiclesProcessed: partialImport.vehiclesProcessed,
        vehiclesCreated: partialImport.vehiclesCreated,
        vehiclesUpdated: partialImport.vehiclesUpdated,
        vehiclesSkipped: partialImport.vehiclesSkipped,
        vehiclesFailed: partialImport.vehiclesFailed,
        importSettings: {
          ...settings,
          resumedFrom: partialImportId,
        } as any,
      })
      .returning();
  }

  // Mark the old import as superseded
  await db
    .update(scraperImportLogs)
    .set({
      errorMessage: `Resumed in new import ${newLog.id}`,
    })
    .where(eq(scraperImportLogs.id, partialImportId));

  // Continue processing from where we left off
  const { dealer, vertical = "rv", limit = 500 } = settings;
  const importId = newLog.id;

  clearCancellation(importId);

  const progress: ImportProgress = {
    processed: partialImport.vehiclesProcessed || 0,
    created: partialImport.vehiclesCreated || 0,
    updated: partialImport.vehiclesUpdated || 0,
    restored: 0,
    skipped: partialImport.vehiclesSkipped || 0,
    failed: partialImport.vehiclesFailed || 0,
    markedSold: 0,
    errors: [],
  };

  const abortController = createImportAbortController(importId);
  
  // Persistent error type aggregation - declared outside try block for catch access
  const errorTypeCounts = new Map<string, number>();

  try {
    const dealerMappingsData = await db
      .select({ scraperDealerName: scraperDealerMappings.scraperDealerName, dealerId: scraperDealerMappings.dealerId })
      .from(scraperDealerMappings)
      .where(eq(scraperDealerMappings.isActive, true));

    const dealerMappingsMap = new Map<string, string>(
      dealerMappingsData.map(m => [m.scraperDealerName, m.dealerId])
    );

    const fieldMappingsData = await db
      .select({ 
        scraperFieldName: scraperFieldMappings.scraperFieldName, 
        targetFieldName: scraperFieldMappings.targetFieldName,
        transformationRule: scraperFieldMappings.transformationRule 
      })
      .from(scraperFieldMappings)
      .where(eq(scraperFieldMappings.status, "active"));

    const fieldMappingsMap = new Map<string, { target: string; transform: string | null }>(
      fieldMappingsData.map(m => [m.scraperFieldName, { target: m.targetFieldName, transform: m.transformationRule }])
    );
    
    console.log(`[IMPORT] Loaded ${fieldMappingsMap.size} field mappings from database`);

    console.log(`[IMPORT] Resuming from page ${settings.pageNumber}...`);

    const scraperName = dealer ? `Scraper API (${dealer})` : "Scraper API";
    const seenVINs = new Set<string>();
    let currentCursor: string | null = settings.lastCursor;
    let allVehiclesFetched = false;
    let pageNumber = settings.pageNumber || 1;

    while (!allVehiclesFetched) {
      if (isImportCancelled(importId)) {
        console.log(`[IMPORT] Resumed import ${importId} cancelled`);
        break;
      }

      console.log(`[IMPORT] Fetching page ${pageNumber}...`);
      const currentOffset = (pageNumber - 1) * limit;
      const inventoryData = await fetchScraperInventory(dealer, limit, currentOffset, abortController.signal);

      if (!inventoryData.vehicles || inventoryData.vehicles.length === 0) {
        console.log(`[IMPORT] No more vehicles to process`);
        break;
      }

      console.log(`[IMPORT] Processing ${inventoryData.vehicles.length} vehicles (resumed)...`);

      // Build per-page cache for fast lookups
      const pageVins = inventoryData.vehicles
        .map(v => v.vin || v.VIN)
        .filter((vin): vin is string => !!vin && !['nan', 'unknown', 'n/a', 'none', 'null', ''].includes(String(vin).toLowerCase().trim()));
      
      const pageSourceUrls = inventoryData.vehicles
        .map(v => v.Source_URL)
        .filter((url): url is string => !!url);

      const pageCache = await buildPageVehicleCache(pageVins, pageSourceUrls);
      console.log(`[IMPORT] Page cache: ${pageCache.byVin.size} VINs, ${pageCache.bySourceUrl.size} URLs`);

      // Process vehicles in parallel batches of 100 (with cache, no per-vehicle DB lookups needed)
      const BATCH_SIZE = 100;
      for (let i = 0; i < inventoryData.vehicles.length; i += BATCH_SIZE) {
        if (isImportCancelled(importId)) break;

        const batch = inventoryData.vehicles.slice(i, i + BATCH_SIZE);
        const results = await Promise.all(
          batch.map(scraperVehicle => 
            processVehicle(scraperVehicle, dealerMappingsMap, fieldMappingsMap, vertical, scraperName, pageCache)
              .then(result => ({ result, scraperVehicle }))
              .catch(error => ({ result: { success: false as const, action: undefined as any, error: error.message }, scraperVehicle }))
          )
        );

        for (const { result, scraperVehicle } of results) {
          progress.processed++;
          if (result.success && result.action) {
            if (result.action === "created") progress.created++;
            else if (result.action === "updated") progress.updated++;
            else if (result.action === "restored") progress.restored++;
          } else if (!result.success) {
            progress.failed++;
            if (result.error) {
              // Real-time error type aggregation
              const errorType = result.error.substring(0, 100);
              errorTypeCounts.set(errorType, (errorTypeCounts.get(errorType) || 0) + 1);
              
              if (progress.errors.length < 100) {
                progress.errors.push({
                  vin: scraperVehicle.vin || scraperVehicle.VIN || '',
                  error: result.error,
                  make: scraperVehicle.Make,
                  model: scraperVehicle.Model,
                  stockNumber: scraperVehicle.Stock_Number || scraperVehicle['Stock Number'],
                  dealerName: scraperVehicle.Dealer_Name,
                });
              }
            }
          }
          const vehicleVin = scraperVehicle.vin || scraperVehicle.VIN;
          if (vehicleVin) seenVINs.add(vehicleVin);
        }
      }

      // Update progress once per page
      if (inventoryData.nextCursor) {
        currentCursor = inventoryData.nextCursor;
        pageNumber++;
      }
      
      // Build error summary from persistent counter
      const errorSummary = Object.fromEntries(errorTypeCounts);
      
      // Single DB update per page with all progress and cursor info
      await db
        .update(scraperImportLogs)
        .set({
          vehiclesProcessed: progress.processed,
          vehiclesCreated: progress.created,
          vehiclesUpdated: progress.updated,
          vehiclesSkipped: progress.skipped,
          vehiclesFailed: progress.failed,
          errorDetails: {
            errors: progress.errors.slice(-50),
            errorTypeSummary: errorSummary,
            totalErrorCount: Array.from(errorTypeCounts.values()).reduce((sum, count) => sum + count, 0),
          } as any,
          importSettings: {
            lastCursor: currentCursor,
            pageNumber,
            dealer,
            vertical,
            limit,
            canResume: true,
            resumedFrom: partialImportId,
          } as any,
        })
        .where(eq(scraperImportLogs.id, importId));

      if (!inventoryData.nextCursor) {
        allVehiclesFetched = true;
      }
    }

    const isCancelled = isImportCancelled(importId);
    
    // Build final error summary
    const finalErrorSummary = Object.fromEntries(errorTypeCounts);
    const totalErrors = Array.from(errorTypeCounts.values()).reduce((sum, count) => sum + count, 0);

    await db
      .update(scraperImportLogs)
      .set({
        status: isCancelled ? "partial" : "completed",
        completedAt: new Date(),
        vehiclesProcessed: progress.processed,
        vehiclesCreated: progress.created,
        vehiclesUpdated: progress.updated,
        vehiclesSkipped: progress.skipped,
        vehiclesFailed: progress.failed,
        errorDetails: {
          errors: progress.errors.slice(0, 100),
          errorTypeSummary: finalErrorSummary,
          totalErrorCount: totalErrors,
        } as any,
        errorMessage: isCancelled ? "Import cancelled by user" : null,
      })
      .where(eq(scraperImportLogs.id, importId));

    if (progress.created > 0 || progress.updated > 0) {
      cacheService.invalidateAll();
    }

    console.log(`[IMPORT] Resumed import completed: ${progress.processed} processed, ${progress.created} created, ${progress.updated} updated, ${progress.failed} failed`);

    return importId;
  } catch (error: any) {
    console.error("[IMPORT] Resume error:", error);

    // Preserve error tracking even on failure
    const catchErrorSummary = Object.fromEntries(errorTypeCounts);
    const catchTotalErrors = Array.from(errorTypeCounts.values()).reduce((sum, count) => sum + count, 0);

    await db
      .update(scraperImportLogs)
      .set({
        status: progress.processed > 0 ? "partial" : "failed",
        completedAt: new Date(),
        errorMessage: error.message || "Import interrupted - can be resumed",
        vehiclesProcessed: progress.processed,
        vehiclesCreated: progress.created,
        vehiclesUpdated: progress.updated,
        vehiclesSkipped: progress.skipped,
        vehiclesFailed: progress.failed,
        errorDetails: {
          errors: progress.errors.slice(0, 100),
          errorTypeSummary: catchErrorSummary,
          totalErrorCount: catchTotalErrors,
        } as any,
      })
      .where(eq(scraperImportLogs.id, importId));

    throw error;
  } finally {
    cleanupImportAbortController(importId);
    clearCancellation(importId);
  }
}

// Process a single import job
async function processSingleImportJob(job: { id: string; feedConfigId: string }): Promise<boolean> {
  console.log(`[CRON] Processing import job ${job.id}...`);

  const [feedConfig] = await db
    .select({
      id: feedConfigs.id,
      dealerId: feedConfigs.dealerId,
      vertical: feedConfigs.vertical,
      feedType: feedConfigs.feedType,
      connectionConfig: feedConfigs.connectionConfig,
      locationFilterEnabled: feedConfigs.locationFilterEnabled,
      locationFilterField: feedConfigs.locationFilterField,
      locationFilterOperator: feedConfigs.locationFilterOperator,
      locationFilterValue: feedConfigs.locationFilterValue,
      status: feedConfigs.status,
    })
    .from(feedConfigs)
    .where(eq(feedConfigs.id, job.feedConfigId))
    .limit(1);

  if (!feedConfig) {
    console.error(`[CRON] Feed config not found for job ${job.id}`);
    await db
      .update(importJobs)
      .set({ status: "failed", completedAt: new Date() })
      .where(eq(importJobs.id, job.id));
    return false;
  }

  // Get in-stock count BEFORE import
  const [beforeCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(vehicles)
    .where(and(
      eq(vehicles.feedConfigId, job.feedConfigId),
      eq(vehicles.isActive, true)
    ));
  const inStockBefore = beforeCount?.count || 0;
  console.log(`[CRON] In-stock count before import: ${inStockBefore}`);

  await db
    .update(importJobs)
    .set({ status: "running", startedAt: new Date(), inStockBefore })
    .where(eq(importJobs.id, job.id));

  try {
    const [logEntry] = await db
      .insert(scraperImportLogs)
      .values({
        status: "running",
        startedAt: new Date(),
        vehiclesProcessed: 0,
        vehiclesCreated: 0,
        vehiclesUpdated: 0,
        vehiclesSkipped: 0,
        vehiclesFailed: 0,
        totalCountBefore: inStockBefore,
        importSettings: {
          feedConfigId: feedConfig.id,
          dealerId: feedConfig.dealerId,
          vertical: feedConfig.vertical,
          feedType: feedConfig.feedType,
        } as any,
      })
      .returning();

    const feedType = feedConfig.feedType;
    const isDirectFeedType = ['ftp', 'csv', 'xml', 'json', 'api', 'manual_upload'].includes(feedType);

    if (isDirectFeedType && feedConfig.connectionConfig) {
      console.log(`[CRON] Processing ${feedType} feed for dealer ${feedConfig.dealerId}`);
      await processFeedConfigImport({
        importId: logEntry.id,
        feedConfig,
        jobId: job.id,
      });
    } else {
      await processScraperImport({
        importId: logEntry.id,
        vertical: feedConfig.vertical || "rv",
        limit: 500,
      });
    }

    // Get in-stock count AFTER import
    const [afterCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.feedConfigId, job.feedConfigId),
        eq(vehicles.isActive, true)
      ));
    const inStockAfter = afterCount?.count || 0;
    console.log(`[CRON] In-stock count after import: ${inStockAfter} (was ${inStockBefore})`);

    await db
      .update(importJobs)
      .set({ status: "completed", completedAt: new Date(), inStockAfter })
      .where(eq(importJobs.id, job.id));

    // Also update the scraperImportLogs entry with the after count
    await db
      .update(scraperImportLogs)
      .set({ totalCountAfter: inStockAfter })
      .where(eq(scraperImportLogs.id, logEntry.id));

    await db
      .update(feedConfigs)
      .set({ lastRunAt: new Date(), lastSuccessAt: new Date() })
      .where(eq(feedConfigs.id, feedConfig.id));

    return true;
  } catch (error: any) {
    console.error(`[CRON] Import job ${job.id} failed:`, error);

    await db
      .update(importJobs)
      .set({ status: "failed", completedAt: new Date() })
      .where(eq(importJobs.id, job.id));

    await db
      .update(feedConfigs)
      .set({ lastRunAt: new Date(), errorMessage: error.message })
      .where(eq(feedConfigs.id, job.feedConfigId));

    return false;
  }
}

export async function processPendingImportJobs(): Promise<number> {
  const pendingJobs = await db
    .select({
      id: importJobs.id,
      feedConfigId: importJobs.feedConfigId,
      status: importJobs.status,
    })
    .from(importJobs)
    .where(eq(importJobs.status, "pending"))
    .orderBy(importJobs.createdAt);

  if (pendingJobs.length === 0) {
    return 0;
  }

  console.log(`[CRON] Found ${pendingJobs.length} pending import jobs, processing in parallel...`);

  // Process all pending jobs in parallel
  const results = await Promise.all(
    pendingJobs.map(job => processSingleImportJob(job))
  );

  const successCount = results.filter(Boolean).length;
  console.log(`[CRON] Completed ${successCount}/${pendingJobs.length} import jobs`);
  
  return successCount;
}

interface FeedConfigForImport {
  id: string;
  dealerId: string | null;
  vertical: string | null;
  feedType: string;
  connectionConfig: string | null;
  locationFilterEnabled: boolean | null;
  locationFilterField: string | null;
  locationFilterOperator: string | null;
  locationFilterValue: string | null;
  status: string | null;
}

async function processFeedConfigImport(params: {
  importId: string;
  feedConfig: FeedConfigForImport;
  jobId: string;
}): Promise<void> {
  const { importId, feedConfig, jobId } = params;
  
  console.log(`[IMPORT] Starting ${feedConfig.feedType} import for feed ${feedConfig.id}`);
  
  if (!feedConfig.connectionConfig) {
    throw new Error("Feed config missing connection configuration");
  }
  
  let records = await fetchFeedData(feedConfig.feedType, feedConfig.connectionConfig);
  console.log(`[IMPORT] Fetched ${records.length} records from ${feedConfig.feedType} feed`);
  
  if (feedConfig.locationFilterEnabled && feedConfig.locationFilterField && feedConfig.locationFilterValue) {
    const field = feedConfig.locationFilterField;
    const operator = feedConfig.locationFilterOperator || 'equals';
    const value = feedConfig.locationFilterValue;
    
    const originalCount = records.length;
    records = records.filter((record: any) => {
      const fieldValue = String(record[field] || '').toLowerCase();
      const filterValue = value.toLowerCase();
      
      switch (operator) {
        case 'equals':
          return fieldValue === filterValue;
        case 'contains':
          return fieldValue.includes(filterValue);
        case 'starts_with':
          return fieldValue.startsWith(filterValue);
        case 'ends_with':
          return fieldValue.endsWith(filterValue);
        default:
          return fieldValue === filterValue;
      }
    });
    
    console.log(`[IMPORT] Location filter applied: ${originalCount} -> ${records.length} records (field: ${field}, operator: ${operator}, value: ${value})`);
  }
  
  const feedMappings = await db
    .select()
    .from(columnMappings)
    .where(eq(columnMappings.feedConfigId, feedConfig.id));
  
  const mappingDict = new Map<string, { target: string; transform: string | null }>();
  for (const mapping of feedMappings) {
    if (mapping.sourceColumn && mapping.targetField) {
      mappingDict.set(mapping.sourceColumn, { 
        target: mapping.targetField, 
        transform: mapping.transformationType 
      });
    }
  }
  
  console.log(`[IMPORT] Found ${mappingDict.size} column mappings`);
  
  await db
    .update(importJobs)
    .set({ totalRecords: records.length })
    .where(eq(importJobs.id, jobId));
  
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
  
  for (const record of records) {
    try {
      const transformed = transformRecordWithMappings(record, mappingDict, feedConfig.vertical || 'rv');
      
      if (!transformed.vin && !transformed.stockNumber) {
        progress.skipped++;
        progress.processed++;
        continue;
      }
      
      transformed.dealerId = feedConfig.dealerId;
      transformed.vertical = feedConfig.vertical || 'rv';
      transformed.dataSource = 'feed';
      transformed.feedConfigId = feedConfig.id;
      
      // Only activate vehicles if feed status is 'active'
      const shouldActivate = feedConfig.status === 'active';
      const result = await upsertVehicleFromFeed(transformed, shouldActivate);
      
      if (result === 'created') {
        progress.created++;
      } else if (result === 'updated') {
        progress.updated++;
      } else {
        progress.skipped++;
      }
      
      progress.processed++;
      
      if (progress.processed % 50 === 0) {
        console.log(`[IMPORT] Progress: ${progress.processed}/${records.length}`);
        await db
          .update(importJobs)
          .set({ 
            processedRecords: progress.processed,
            successfulRecords: progress.created + progress.updated,
            failedRecords: progress.failed,
          })
          .where(eq(importJobs.id, jobId));
      }
    } catch (error: any) {
      progress.failed++;
      progress.processed++;
      progress.errors.push({
        vin: record.vin || record.VIN || 'unknown',
        error: error.message,
      });
    }
  }
  
  // Mark missing vehicles as sold - collect identifiers from import
  const importedIdentifiers = new Set<string>();
  for (const record of records) {
    const transformed = transformRecordWithMappings(record, mappingDict, feedConfig.vertical || 'rv');
    if (transformed.vin) importedIdentifiers.add(transformed.vin.toLowerCase());
    if (transformed.stockNumber) importedIdentifiers.add(`stock:${transformed.stockNumber.toLowerCase()}`);
  }
  
  // Find active vehicles for this dealer not in import and mark as sold
  if (feedConfig.dealerId && importedIdentifiers.size > 0) {
    const existingVehicles = await db
      .select({ id: vehicles.id, vin: vehicles.vin, stockNumber: vehicles.stockNumber })
      .from(vehicles)
      .where(and(
        eq(vehicles.dealerId, feedConfig.dealerId),
        eq(vehicles.isActive, true),
        sql`LOWER(${vehicles.status}) = 'in stock'`
      ));
    
    const now = new Date();
    for (const v of existingVehicles) {
      const vinMatch = v.vin && importedIdentifiers.has(v.vin.toLowerCase());
      const stockMatch = v.stockNumber && importedIdentifiers.has(`stock:${v.stockNumber.toLowerCase()}`);
      
      if (!vinMatch && !stockMatch) {
        await db
          .update(vehicles)
          .set({ 
            status: 'Sold', 
            isActive: false,
            soldDate: now 
          })
          .where(eq(vehicles.id, v.id));
        progress.markedSold++;
      }
    }
    
    console.log(`[IMPORT] Marked ${progress.markedSold} vehicles as sold (not in current import)`);
  }
  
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
      errorDetails: progress.errors.length > 0 ? progress.errors.slice(0, 100) as any : null,
    })
    .where(eq(scraperImportLogs.id, importId));
  
  await db
    .update(importJobs)
    .set({ 
      processedRecords: progress.processed,
      successfulRecords: progress.created + progress.updated,
      failedRecords: progress.failed,
    })
    .where(eq(importJobs.id, jobId));
  
  if (progress.created > 0 || progress.updated > 0) {
    cacheService.invalidateAll();
  }
  
  console.log(`[IMPORT] Feed import completed: ${progress.processed} processed, ${progress.created} created, ${progress.updated} updated, ${progress.failed} failed, ${progress.markedSold} marked sold`);
}

function transformRecordWithMappings(record: any, mappings: Map<string, string | { target: string; transform: string | null }>, vertical: string): any {
  const transformed: any = {};
  
  for (const [sourceCol, mapping] of mappings) {
    if (record[sourceCol] !== undefined && record[sourceCol] !== null && record[sourceCol] !== '') {
      const targetField = typeof mapping === 'string' ? mapping : mapping.target;
      const transformRule = typeof mapping === 'string' ? null : mapping.transform;
      let value = record[sourceCol];
      
      // Apply transformation if specified
      if (transformRule) {
        value = applyTransformation(value, transformRule);
      }
      
      if (value !== undefined && value !== null && value !== '') {
        transformed[targetField] = value;
      }
    }
  }
  
  const commonMappings: Record<string, string[]> = {
    vin: ['vin', 'VIN', 'Vin', 'vehicle_vin', 'vehicleVin'],
    stockNumber: ['stock', 'stockNumber', 'stock_number', 'StockNumber', 'Stock', 'stock_no'],
    year: ['year', 'Year', 'model_year', 'modelYear'],
    make: ['make', 'Make', 'manufacturer', 'Manufacturer'],
    model: ['model', 'Model', 'model_name', 'modelName'],
    type: ['type', 'Type', 'category', 'Category', 'vehicleType', 'vehicle_type'],
    title: ['title', 'Title', 'name', 'Name', 'listing_title'],
    advertisedPrice: ['price', 'Price', 'advertisedPrice', 'advertised_price', 'salePrice', 'sale_price', 'listPrice'],
    retailPrice: ['msrp', 'MSRP', 'retailPrice', 'retail_price'],
    mileage: ['mileage', 'Mileage', 'odometer', 'Odometer', 'miles'],
    condition: ['condition', 'Condition', 'vehicleCondition'],
    location: ['location', 'Location', 'dealerLocation', 'dealer_location', 'city'],
    description: ['description', 'Description', 'comments', 'Comments', 'remarks'],
    imageUrls: ['images', 'Images', 'imageUrls', 'image_urls', 'photos', 'Photos', 'photo_urls'],
    color: ['color', 'Color', 'exteriorColor', 'exterior_color'],
    interiorColor: ['interiorColor', 'interior_color', 'InteriorColor'],
    fuelType: ['fuelType', 'fuel_type', 'FuelType', 'fuel'],
    transmission: ['transmission', 'Transmission', 'trans'],
    engine: ['engine', 'Engine', 'engineSize', 'engine_size'],
    length: ['length', 'Length', 'overallLength', 'overall_length'],
    width: ['width', 'Width'],
    weight: ['weight', 'Weight', 'gvwr', 'GVWR'],
    sleeps: ['sleeps', 'Sleeps', 'sleepingCapacity', 'sleeping_capacity'],
    slides: ['slides', 'Slides', 'slideOuts', 'slide_outs'],
    floorplan: ['floorplan', 'Floorplan', 'floorPlan', 'floor_plan'],
  };
  
  for (const [targetField, sourceOptions] of Object.entries(commonMappings)) {
    if (!transformed[targetField]) {
      for (const sourceCol of sourceOptions) {
        if (record[sourceCol] !== undefined && record[sourceCol] !== null && record[sourceCol] !== '') {
          transformed[targetField] = record[sourceCol];
          break;
        }
      }
    }
  }
  
  if (transformed.year) {
    transformed.year = parseInt(String(transformed.year).replace(/\D/g, '')) || new Date().getFullYear();
  }
  if (transformed.advertisedPrice) {
    transformed.advertisedPrice = parseFloat(String(transformed.advertisedPrice).replace(/[^0-9.]/g, '')) || null;
  }
  if (transformed.retailPrice) {
    transformed.retailPrice = parseFloat(String(transformed.retailPrice).replace(/[^0-9.]/g, '')) || null;
  }
  if (transformed.mileage) {
    transformed.mileage = parseInt(String(transformed.mileage).replace(/\D/g, '')) || 0;
  }
  
  if (transformed.imageUrls && typeof transformed.imageUrls === 'string') {
    const delimiters = /[|;\n\t,]+/;
    transformed.imageUrls = transformed.imageUrls.split(delimiters).map((u: string) => u.trim()).filter(Boolean);
  }
  
  if (!transformed.title && transformed.year && transformed.make && transformed.model) {
    transformed.title = `${transformed.year} ${transformed.make} ${transformed.model}`.trim();
  }
  
  transformed.make = transformed.make || 'Unknown';
  transformed.model = transformed.model || 'Unknown';
  transformed.type = transformed.type || 'Other';
  transformed.condition = transformed.condition || 'used';
  transformed.status = 'in-stock';
  
  return sanitizeTransformedData(transformed);
}

async function upsertVehicleFromFeed(data: any, shouldActivate: boolean = true): Promise<'created' | 'updated' | 'skipped'> {
  const identifier = data.vin || data.stockNumber;
  if (!identifier) return 'skipped';
  
  // Apply normalization to set type/make/model IDs based on aliases
  if (data.vertical) {
    await applyNormalization(data, data.vertical);
  }
  
  // Remove date fields that could be strings from CSV - we'll set them properly
  // Also use snake_case versions since CSV column names might be snake_case
  const dateFields = [
    'createdAt', 'created_at',
    'updatedAt', 'updated_at', 
    'soldDate', 'sold_date',
    'listedAt', 'listed_at',
    'lastSeen', 'last_seen',
    'firstSeen', 'first_seen',
    'inventorySince', 'inventory_since',
    'marketCalculatedAt', 'market_calculated_at'
  ];
  const cleanData = { ...data };
  for (const field of dateFields) {
    delete cleanData[field];
  }
  // Also remove id field to prevent conflicts
  delete cleanData.id;
  
  // Ensure array fields are actually arrays (not strings)
  const arrayFields = ['imageUrls', 'image_urls', 'features'];
  for (const field of arrayFields) {
    if (cleanData[field] !== undefined && cleanData[field] !== null) {
      if (typeof cleanData[field] === 'string') {
        // Split string into array
        const delimiters = /[|;\n\t]+/;
        cleanData[field] = cleanData[field].split(delimiters).map((s: string) => s.trim()).filter(Boolean);
      } else if (!Array.isArray(cleanData[field])) {
        // Not an array and not a string - remove it
        delete cleanData[field];
      }
    }
  }
  
  const existingQuery = cleanData.vin 
    ? eq(vehicles.vin, cleanData.vin)
    : eq(vehicles.stockNumber, cleanData.stockNumber);
  
  const [existing] = await db
    .select({ id: vehicles.id, status: vehicles.status })
    .from(vehicles)
    .where(existingQuery)
    .limit(1);
  
  if (existing) {
    await db
      .update(vehicles)
      .set({
        ...cleanData,
        isActive: shouldActivate,  // Only activate if feed status is 'active'
        updatedAt: new Date(),
      })
      .where(eq(vehicles.id, existing.id));
    return 'updated';
  } else {
    await db
      .insert(vehicles)
      .values({
        ...cleanData,
        id: crypto.randomUUID(),
        isActive: shouldActivate,  // Only activate if feed status is 'active'
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    return 'created';
  }
}
