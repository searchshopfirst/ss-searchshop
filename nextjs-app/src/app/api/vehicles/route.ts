import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, vehicleImageHealth } from "@/lib/db/schema";
import { and, desc, asc, eq, sql, or, inArray, ilike, gte, lte, ne, notInArray, isNull, type SQL } from "drizzle-orm";
import { sortImagesByPriority, filterValidImages } from "@/lib/image-utils";
import NodeCache from "node-cache";

// In-memory cache for vehicle queries - TTL 60 seconds, check every 120 seconds
const vehicleCache = new NodeCache({ stdTTL: 60, checkperiod: 120, useClones: false });

function parseArray(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  return value.split(",").filter(Boolean);
}

function getCacheKey(params: URLSearchParams): string {
  // Create a consistent cache key from search params
  const sortedParams = Array.from(params.entries())
    .filter(([key]) => !['_', 'timestamp'].includes(key)) // Exclude cache busters
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return `vehicles:${sortedParams}`;
}

interface VehicleSearchParams {
  vertical?: string;
  rvTypes?: string[];
  makes?: string[];
  models?: string[];
  condition?: string[];
  fuelType?: string[];
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minMileage?: number;
  maxMileage?: number;
  transmission?: string;
  zipcode?: string;
  distance?: number;
  userLat?: number;
  userLng?: number;
  q?: string;
  sortBy?: string;
  limit?: number;
  offset?: number;
  // Admin parameters
  statusFilter?: string;
  sourceFilter?: string; // 'scraper' | 'feeds' | 'all'
  includeInactive?: boolean;
  includePending?: boolean;
  dealerId?: string;
  feedConfigId?: string;
  isAdminRequest?: boolean;
  // Exact match filters for data quality (case-insensitive)
  typeExact?: string;
  makeExact?: string;
  modelExact?: string;
  floorplanExact?: string;
  // Deal filters
  greatDealsOnly?: boolean;
}

function buildVehicleConditions(params: VehicleSearchParams) {
  const conditions: (SQL<unknown> | undefined)[] = [];
  
  // For admin requests, we use flexible filtering
  // For public requests, we apply strict marketplace filters
  if (params.isAdminRequest) {
    // Admin can filter by status using statusFilter parameter
    if (params.statusFilter && params.statusFilter !== 'all') {
      if (params.statusFilter === 'in-stock' || params.statusFilter === 'in-stock-live') {
        // In Stock (Live): is_active = true (all active vehicles)
        conditions.push(eq(vehicles.isActive, true));
      } else if (params.statusFilter === 'sold') {
        // All sold/inactive vehicles with images
        conditions.push(eq(vehicles.isActive, false));
        conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
      } else if (params.statusFilter === 'sold-live') {
        // Sold (Live): is_active = false, has 2+ images, updated within 10 days
        conditions.push(eq(vehicles.isActive, false));
        conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
        conditions.push(sql`${vehicles.updatedAt} >= NOW() - INTERVAL '10 days'`);
      } else if (params.statusFilter === 'sold-not-live') {
        // Sold (Not Live): is_active = false, has 2+ images, updated > 10 days ago
        conditions.push(eq(vehicles.isActive, false));
        conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
        conditions.push(sql`${vehicles.updatedAt} < NOW() - INTERVAL '10 days'`);
      } else if (params.statusFilter === 'pending-missing-info') {
        // Pending (Missing Info): is_active = false AND missing images (< 2 images)
        conditions.push(eq(vehicles.isActive, false));
        conditions.push(sql`(
          ${vehicles.imageUrls} IS NULL OR 
          array_length(${vehicles.imageUrls}, 1) IS NULL OR 
          array_length(${vehicles.imageUrls}, 1) < 2 OR
          ${vehicles.imageUrls}[1] IS NULL OR 
          ${vehicles.imageUrls}[1] = ''
        )`);
      } else if (params.statusFilter === 'inactive-eligible') {
        // Inactive vehicles that meet marketplace requirements (could be reactivated)
        conditions.push(eq(vehicles.isActive, false));
        conditions.push(sql`(${vehicles.status} IS NULL OR (${vehicles.status} != 'Sold' AND ${vehicles.status} != 'pending'))`);
        conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
        conditions.push(sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`);
        conditions.push(sql`(COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0)`);
        conditions.push(sql`${vehicles.year} IS NOT NULL AND ${vehicles.year} > 0`);
        conditions.push(sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`);
        conditions.push(sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`);
      } else if (params.statusFilter === 'inactive-ineligible') {
        // Inactive vehicles missing required data (need fixes before reactivation)
        conditions.push(eq(vehicles.isActive, false));
        conditions.push(sql`(${vehicles.status} IS NULL OR (${vehicles.status} != 'Sold' AND ${vehicles.status} != 'pending'))`);
        // Missing at least one required field
        conditions.push(sql`NOT (
          array_length(${vehicles.imageUrls}, 1) >= 2 AND
          ${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != '' AND
          (COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0) AND
          ${vehicles.year} IS NOT NULL AND ${vehicles.year} > 0 AND
          ${vehicles.make} IS NOT NULL AND ${vehicles.make} != '' AND
          ${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''
        )`);
      }
    }
    
    // Admin can include inactive vehicles
    // When filtering by feedConfigId, automatically include all vehicles from that feed
    // When filtering by sold or inactive status, automatically include inactive vehicles
    const autoIncludeInactive = params.statusFilter === 'sold' || 
                                params.statusFilter === 'sold-live' ||
                                params.statusFilter === 'sold-not-live' ||
                                params.statusFilter === 'pending-missing-info' ||
                                params.statusFilter === 'inactive-eligible' || 
                                params.statusFilter === 'inactive-ineligible';
    if (!params.includeInactive && !params.feedConfigId && !autoIncludeInactive) {
      conditions.push(eq(vehicles.isActive, true));
    }
    
    // Admin can filter by dealer
    if (params.dealerId) {
      conditions.push(eq(vehicles.dealerId, params.dealerId));
    }
    
    // Filter by feed config ID (for admin feed vehicle view)
    if (params.feedConfigId) {
      conditions.push(eq(vehicles.feedConfigId, params.feedConfigId));
    }
    
    // Source filter: scraper (feedConfigId IS NULL) vs feeds (feedConfigId IS NOT NULL)
    if (params.sourceFilter && params.sourceFilter !== 'all') {
      if (params.sourceFilter === 'scraper') {
        conditions.push(sql`${vehicles.feedConfigId} IS NULL`);
      } else if (params.sourceFilter === 'feeds') {
        conditions.push(sql`${vehicles.feedConfigId} IS NOT NULL`);
      }
    }
  } else {
    // Public marketplace filters - strict requirements matching normalization "marketplace ready"
    conditions.push(eq(vehicles.isActive, true));
    // Status must be 'In Stock' or NULL
    conditions.push(sql`(${vehicles.status} = 'In Stock' OR ${vehicles.status} IS NULL)`);
    // Must have at least 2 valid images
    conditions.push(sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`);
    conditions.push(sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`);
    // Must have pricing (advertised_price or retail_price > 0)
    conditions.push(sql`(COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0)`);
    // Conservative image health filter: Only exclude vehicles with definitive evidence of broken images
    // Requires 10+ consecutive failures within last 10 minutes AND no success within last 10 minutes
    // This ensures we only hide vehicles with actively broken images being reported by multiple users
    conditions.push(sql`NOT EXISTS (
      SELECT 1 FROM vehicle_image_health vih 
      WHERE vih.vehicle_id = ${vehicles.id} 
      AND vih.consecutive_failures >= 10
      AND vih.last_checked_at > NOW() - INTERVAL '10 minutes'
      AND (vih.last_success_at IS NULL OR vih.last_success_at < NOW() - INTERVAL '10 minutes')
    )`);
  }

  // Vertical filter - skip if "all" for admin or if filtering by feedConfigId
  if (params.vertical && params.vertical !== 'all' && !params.feedConfigId) {
    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${params.vertical})`);
    
    // For public requests, require vertical-specific normalization (type_id must be set)
    if (!params.isAdminRequest) {
      const verticalLower = params.vertical.toLowerCase();
      if (verticalLower === 'rv') {
        conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
        conditions.push(sql`${vehicles.rvFloorplanId} IS NOT NULL`);
      } else if (verticalLower === 'boat') {
        conditions.push(sql`${vehicles.boatTypeId} IS NOT NULL`);
      } else if (verticalLower === 'cycle') {
        conditions.push(sql`${vehicles.cycleTypeId} IS NOT NULL`);
      } else if (verticalLower === 'atv') {
        conditions.push(sql`${vehicles.atvTypeId} IS NOT NULL`);
      } else if (verticalLower === 'auto') {
        conditions.push(sql`${vehicles.autoTypeId} IS NOT NULL`);
      } else if (verticalLower === 'snowmobile') {
        conditions.push(sql`${vehicles.snowmobileTypeId} IS NOT NULL`);
      }
    }
  }

  if (params.makes && params.makes.length > 0) {
    // Use vertical-specific make ID columns for filtering (these are numeric IDs from the filter sidebar)
    const verticalLower = (params.vertical || 'rv').toLowerCase();
    if (verticalLower === 'rv') {
      conditions.push(inArray(vehicles.rvMakeId, params.makes));
    } else if (verticalLower === 'boat') {
      conditions.push(inArray(vehicles.boatMakeId, params.makes));
    } else if (verticalLower === 'auto') {
      conditions.push(inArray(vehicles.autoMakeId, params.makes));
    } else if (verticalLower === 'cycle') {
      conditions.push(inArray(vehicles.cycleMakeId, params.makes));
    } else if (verticalLower === 'atv') {
      conditions.push(inArray(vehicles.atvMakeId, params.makes));
    } else if (verticalLower === 'snowmobile') {
      conditions.push(inArray(vehicles.snowmobileMakeId, params.makes));
    } else {
      // Fallback to text matching for unknown verticals
      const makeConditions = params.makes.map(m => {
        const normalized = m.replace(/-/g, ' ');
        return sql`LOWER(TRIM(${vehicles.make})) = LOWER(TRIM(${normalized}))`;
      });
      conditions.push(or(...makeConditions));
    }
  }

  if (params.models && params.models.length > 0) {
    // Use vertical-specific model ID columns for filtering (these are IDs from the filter sidebar)
    const verticalLower = (params.vertical || 'rv').toLowerCase();
    if (verticalLower === 'rv') {
      conditions.push(inArray(vehicles.rvModelId, params.models));
    } else if (verticalLower === 'boat') {
      conditions.push(inArray(vehicles.boatModelId, params.models));
    } else if (verticalLower === 'auto') {
      conditions.push(inArray(vehicles.autoModelId, params.models));
    } else if (verticalLower === 'cycle') {
      conditions.push(inArray(vehicles.cycleModelId, params.models));
    } else if (verticalLower === 'atv') {
      conditions.push(inArray(vehicles.atvModelId, params.models));
    } else if (verticalLower === 'snowmobile') {
      conditions.push(inArray(vehicles.snowmobileModelId, params.models));
    } else {
      // Fallback to text matching for unknown verticals
      const modelConditions = params.models.map(m => {
        const normalized = m.replace(/-/g, ' ');
        return sql`LOWER(TRIM(${vehicles.model})) = LOWER(TRIM(${normalized}))`;
      });
      conditions.push(or(...modelConditions));
    }
  }

  if (params.condition && params.condition.length > 0) {
    // Case-insensitive matching for condition (new/used)
    const conditionConditions = params.condition.map(c => 
      sql`LOWER(${vehicles.condition}) = LOWER(${c})`
    );
    conditions.push(or(...conditionConditions));
  }

  // Vehicle type filtering by type ID (rvTypes contains type IDs like UUIDs)
  if (params.rvTypes && params.rvTypes.length > 0) {
    const verticalLower = (params.vertical || 'rv').toLowerCase();
    if (verticalLower === 'rv') {
      conditions.push(inArray(vehicles.rvTypeId, params.rvTypes));
    } else if (verticalLower === 'boat') {
      conditions.push(inArray(vehicles.boatTypeId, params.rvTypes));
    } else if (verticalLower === 'cycle') {
      conditions.push(inArray(vehicles.cycleTypeId, params.rvTypes));
    } else if (verticalLower === 'atv') {
      conditions.push(inArray(vehicles.atvTypeId, params.rvTypes));
    } else if (verticalLower === 'auto') {
      conditions.push(inArray(vehicles.autoTypeId, params.rvTypes));
    } else if (verticalLower === 'snowmobile') {
      conditions.push(inArray(vehicles.snowmobileTypeId, params.rvTypes));
    }
  }

  if (params.minPrice) {
    // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
    conditions.push(gte(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0))`, params.minPrice));
  }

  if (params.maxPrice) {
    // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
    conditions.push(lte(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0))`, params.maxPrice));
  }

  if (params.minYear) {
    conditions.push(gte(vehicles.year, params.minYear));
  }

  if (params.maxYear) {
    conditions.push(lte(vehicles.year, params.maxYear));
  }

  if (params.minMileage) {
    conditions.push(gte(vehicles.mileage, params.minMileage));
  }

  if (params.maxMileage) {
    conditions.push(lte(vehicles.mileage, params.maxMileage));
  }

  if (params.q) {
    conditions.push(
      or(
        ilike(vehicles.title, `%${params.q}%`),
        ilike(vehicles.make, `%${params.q}%`),
        ilike(vehicles.model, `%${params.q}%`),
        ilike(vehicles.description, `%${params.q}%`)
      )
    );
  }

  // Exact match filters for data quality filtering (case-insensitive)
  if (params.typeExact) {
    conditions.push(sql`LOWER(TRIM(${vehicles.type})) = LOWER(TRIM(${params.typeExact}))`);
  }
  if (params.makeExact) {
    conditions.push(sql`LOWER(TRIM(${vehicles.make})) = LOWER(TRIM(${params.makeExact}))`);
  }
  if (params.modelExact) {
    conditions.push(sql`LOWER(TRIM(${vehicles.model})) = LOWER(TRIM(${params.modelExact}))`);
  }
  if (params.floorplanExact) {
    conditions.push(sql`LOWER(TRIM(${vehicles.floorplan})) = LOWER(TRIM(${params.floorplanExact}))`);
  }

  // Great Deals filter - filter by deal_tier being exceptional, great, or good
  if (params.greatDealsOnly) {
    conditions.push(
      or(
        eq(vehicles.dealTier, 'exceptional'),
        eq(vehicles.dealTier, 'great'),
        eq(vehicles.dealTier, 'good')
      )
    );
  }

  return conditions;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    
    // Check cache first for non-admin, non-location requests
    const cacheKey = getCacheKey(searchParams);
    const hasLocationParams = searchParams.has("userLat") || searchParams.has("userLng");
    const isAdminRoute = searchParams.has("statusFilter") || searchParams.get("vertical") === "all" || 
                         searchParams.get("includeInactive") === "true" || searchParams.has("feedConfigId");
    
    // Use cache for public requests without location-based sorting
    if (!isAdminRoute && !hasLocationParams) {
      const cached = vehicleCache.get(cacheKey);
      if (cached) {
        const response = NextResponse.json(cached);
        response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
        response.headers.set('X-Cache', 'HIT');
        return response;
      }
    }
    
    // Detect admin request - admin uses statusFilter or vertical=all parameters
    const statusFilter = searchParams.get("statusFilter");
    const sourceFilter = searchParams.get("sourceFilter") || undefined;
    const verticalParam = searchParams.get("vertical");
    const includeInactive = searchParams.get("includeInactive") === "true";
    const includePending = searchParams.get("includePending") === "true";
    const dealerId = searchParams.get("dealerId") || undefined;
    const feedConfigId = searchParams.get("feedConfigId") || undefined;
    const isAdminRequest = !!statusFilter || verticalParam === "all" || includeInactive || includePending || !!feedConfigId;
    
    // For admin requests, allow higher limits
    const maxLimit = isAdminRequest ? 10000 : 100;
    
    // Parse query parameters
    // Support both singular (make) and plural (makes) parameters for URL flexibility
    const makeSingular = searchParams.get("make");
    const modelSingular = searchParams.get("model");
    const makesArray = parseArray(searchParams.get("makes") || undefined) || (makeSingular ? [makeSingular] : undefined);
    const modelsArray = parseArray(searchParams.get("models") || undefined) || (modelSingular ? [modelSingular] : undefined);
    
    const params: VehicleSearchParams = {
      vertical: verticalParam || "rv",
      rvTypes: parseArray(searchParams.get("rvTypes") || searchParams.get("vehicleTypes") || undefined),
      makes: makesArray,
      models: modelsArray,
      condition: parseArray(searchParams.get("condition") || undefined),
      fuelType: parseArray(searchParams.get("fuelType") || undefined),
      minPrice: searchParams.get("minPrice") ? parseInt(searchParams.get("minPrice")!) : undefined,
      maxPrice: searchParams.get("maxPrice") ? parseInt(searchParams.get("maxPrice")!) : undefined,
      minYear: searchParams.get("minYear") ? parseInt(searchParams.get("minYear")!) : undefined,
      maxYear: searchParams.get("maxYear") ? parseInt(searchParams.get("maxYear")!) : undefined,
      minMileage: searchParams.get("minMileage") ? parseInt(searchParams.get("minMileage")!) : undefined,
      maxMileage: searchParams.get("maxMileage") ? parseInt(searchParams.get("maxMileage")!) : undefined,
      transmission: searchParams.get("transmission") || undefined,
      zipcode: searchParams.get("zipcode") || undefined,
      distance: searchParams.get("distance") ? parseInt(searchParams.get("distance")!) : undefined,
      userLat: searchParams.get("userLat") ? parseFloat(searchParams.get("userLat")!) : undefined,
      userLng: searchParams.get("userLng") ? parseFloat(searchParams.get("userLng")!) : undefined,
      q: searchParams.get("q") || undefined,
      sortBy: searchParams.get("sortBy") || "relevance",
      limit: Math.min(parseInt(searchParams.get("limit") || "50"), maxLimit),
      offset: parseInt(searchParams.get("offset") || "0"),
      // Admin parameters
      statusFilter: statusFilter || undefined,
      sourceFilter,
      includeInactive,
      includePending,
      dealerId,
      feedConfigId,
      isAdminRequest,
      // Exact match filters for data quality
      typeExact: searchParams.get("typeExact") || undefined,
      makeExact: searchParams.get("makeExact") || undefined,
      modelExact: searchParams.get("modelExact") || undefined,
      floorplanExact: searchParams.get("floorplanExact") || undefined,
      greatDealsOnly: searchParams.get("greatDealsOnly") === "true",
    };

    // Build conditions
    const conditions = buildVehicleConditions(params);

    // Distance calculation using Haversine formula (if user coordinates provided)
    const hasUserLocation = params.userLat !== undefined && params.userLng !== undefined;
    const distanceCalc = hasUserLocation
      ? sql<number>`CASE 
          WHEN ${dealers.latitude} IS NOT NULL AND ${dealers.longitude} IS NOT NULL THEN
            3959 * acos(
              cos(radians(${params.userLat})) * cos(radians(${dealers.latitude}::numeric)) *
              cos(radians(${dealers.longitude}::numeric) - radians(${params.userLng})) +
              sin(radians(${params.userLat})) * sin(radians(${dealers.latitude}::numeric))
            )
          ELSE NULL
        END`
      : sql<number>`NULL`;

    // Determine sort order
    let orderBy: ReturnType<typeof desc>[] = [];
    switch (params.sortBy) {
      case "distance":
        if (hasUserLocation) {
          orderBy = [asc(distanceCalc)];
        } else {
          orderBy = [desc(vehicles.createdAt)];
        }
        break;
      case "price_asc":
        // Use NULLIF to treat 0 as NULL, so zero prices don't affect sorting
        orderBy = [asc(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0))`)];
        break;
      case "price_desc":
        // Use NULLIF to treat 0 as NULL, so zero prices don't affect sorting
        orderBy = [desc(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0))`)];
        break;
      case "year_desc":
        orderBy = [desc(vehicles.year)];
        break;
      case "year_asc":
        orderBy = [asc(vehicles.year)];
        break;
      case "mileage_asc":
        orderBy = [asc(vehicles.mileage)];
        break;
      case "newest":
        orderBy = [desc(vehicles.createdAt)];
        break;
      default:
        orderBy = [desc(vehicles.createdAt)];
    }

    // Get total count
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));

    const total = countResult[0]?.count || 0;

    // Get vehicles with dealer info
    const results = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        stockNumber: vehicles.stockNumber,
        vin: vehicles.vin,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        type: vehicles.type,
        floorplan: vehicles.floorplan,
        rvTypeId: vehicles.rvTypeId,
        rvFloorplanId: vehicles.rvFloorplanId,
        condition: vehicles.condition,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        mileage: vehicles.mileage,
        fuelType: vehicles.fuelType,
        transmission: vehicles.transmission,
        exteriorColor: vehicles.exteriorColor,
        description: vehicles.description,
        imageUrls: vehicles.imageUrls,
        rawApiData: vehicles.rawApiData,
        vertical: vehicles.vertical,
        status: vehicles.status,
        isActive: vehicles.isActive,
        scraperName: vehicles.scraperName,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        dealerCity: dealers.city,
        dealerState: dealers.state,
        dealerLatitude: dealers.latitude,
        dealerLongitude: dealers.longitude,
        distanceMiles: distanceCalc,
        createdAt: vehicles.createdAt,
        // Deal/market comparison fields
        dealTier: vehicles.dealTier,
        percentBelowMarket: vehicles.percentBelowMarket,
        isGreatDeal: vehicles.isGreatDeal,
        marketMedianPrice: vehicles.marketMedianPrice,
        marketSavingsAmount: vehicles.marketSavingsAmount,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .orderBy(...orderBy)
      .limit(params.limit!)
      .offset(params.offset!);

    // Use rawApiData.Images (original dealer order) when available
    // AND filter out vehicles without at least 2 valid (non-placeholder) images
    const vehiclesWithSortedImages = results
      .map(vehicle => {
        const rawData = vehicle.rawApiData as Record<string, any> | null;
        const rawApiImages = rawData?.Images && Array.isArray(rawData.Images) 
          ? rawData.Images 
          : null;
        
        let validImages: string[];
        if (rawApiImages && rawApiImages.length > 0) {
          validImages = filterValidImages(rawApiImages);
        } else {
          validImages = vehicle.imageUrls ? sortImagesByPriority(filterValidImages(vehicle.imageUrls)) : [];
        }
        return {
          ...vehicle,
          rawApiData: undefined, // Don't send to client
          imageUrls: validImages,
          _validImageCount: validImages.length,
        };
      })
      // For public requests, filter out vehicles with fewer than 2 valid images
      .filter(vehicle => params.isAdminRequest || vehicle._validImageCount >= 2)
      .map(({ _validImageCount, ...vehicle }) => vehicle);

    const responseData = {
      vehicles: vehiclesWithSortedImages,
      count: results.length,
      total,
      page: Math.floor(params.offset! / params.limit!) + 1,
      totalPages: Math.ceil(total / params.limit!),
    };
    
    // Cache the response for public, non-location requests
    if (!isAdminRoute && !hasLocationParams) {
      vehicleCache.set(cacheKey, responseData);
    }
    
    const response = NextResponse.json(responseData);
    
    // Add cache headers for better performance
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    response.headers.set('X-Cache', 'MISS');
    
    return response;
  } catch (error) {
    console.error("Vehicle search error:", error);
    return NextResponse.json(
      { error: "Failed to fetch vehicles" },
      { status: 500 }
    );
  }
}
