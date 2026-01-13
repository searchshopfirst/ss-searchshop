import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { and, desc, asc, eq, sql, or, inArray, ilike, gte, lte } from "drizzle-orm";
import { sortImagesByPriority, filterValidImages } from "@/lib/image-utils";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CACHE_TAGS, REVALIDATE_TIMES } from "@/lib/cached-fetch";

export interface VehicleSearchParams {
  vertical?: string;
  vehicleTypes?: string[];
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
  dealerId?: string;
  greatDealsOnly?: boolean;
}

export interface VehicleSearchResult {
  vehicles: any[];
  total: number;
}

function buildPublicConditions(params: VehicleSearchParams) {
  const conditions: any[] = [];
  
  conditions.push(eq(vehicles.isActive, true));
  conditions.push(sql`(${vehicles.status} = 'In Stock' OR ${vehicles.status} IS NULL)`);
  conditions.push(sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`);
  conditions.push(sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`);
  conditions.push(sql`(COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0)`);

  if (params.vertical && params.vertical !== 'all') {
    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${params.vertical})`);
    const verticalLower = params.vertical.toLowerCase();
    if (verticalLower === 'rv') {
      conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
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

  if (params.vehicleTypes && params.vehicleTypes.length > 0) {
    conditions.push(sql`LOWER(${vehicles.type}) IN (${sql.join(params.vehicleTypes.map(t => sql`LOWER(${t})`), sql`, `)})`);
  }

  if (params.makes && params.makes.length > 0) {
    conditions.push(sql`LOWER(${vehicles.make}) IN (${sql.join(params.makes.map(m => sql`LOWER(${m})`), sql`, `)})`);
  }

  if (params.models && params.models.length > 0) {
    conditions.push(sql`LOWER(${vehicles.model}) IN (${sql.join(params.models.map(m => sql`LOWER(${m})`), sql`, `)})`);
  }

  if (params.condition && params.condition.length > 0) {
    conditions.push(sql`LOWER(${vehicles.condition}) IN (${sql.join(params.condition.map(c => sql`LOWER(${c})`), sql`, `)})`);
  }

  if (params.minPrice !== undefined && params.minPrice > 0) {
    conditions.push(sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0) >= ${params.minPrice}`);
  }
  if (params.maxPrice !== undefined && params.maxPrice < 500000) {
    conditions.push(sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0) <= ${params.maxPrice}`);
  }

  if (params.minYear !== undefined && params.minYear > 2000) {
    conditions.push(gte(vehicles.year, params.minYear));
  }
  if (params.maxYear !== undefined && params.maxYear < new Date().getFullYear() + 1) {
    conditions.push(lte(vehicles.year, params.maxYear));
  }

  if (params.dealerId) {
    conditions.push(eq(vehicles.dealerId, params.dealerId));
  }

  if (params.q) {
    const searchTerms = params.q.toLowerCase().split(/\s+/).filter(Boolean);
    const searchConditions = searchTerms.map(term => 
      sql`(
        LOWER(${vehicles.make}) LIKE ${`%${term}%`} OR
        LOWER(${vehicles.model}) LIKE ${`%${term}%`} OR
        LOWER(${vehicles.type}) LIKE ${`%${term}%`} OR
        LOWER(${vehicles.floorplan}) LIKE ${`%${term}%`} OR
        CAST(${vehicles.year} AS TEXT) LIKE ${`%${term}%`}
      )`
    );
    if (searchConditions.length > 0) {
      conditions.push(and(...searchConditions));
    }
  }

  if (params.greatDealsOnly) {
    conditions.push(sql`${vehicles.dealTier} IS NOT NULL`);
  }

  return conditions;
}

export async function searchVehicles(params: VehicleSearchParams): Promise<VehicleSearchResult> {
  const limit = params.limit || 24;
  const offset = params.offset || 0;
  
  const conditions = buildPublicConditions(params);
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  let orderByClause;
  switch (params.sortBy) {
    case 'price-asc':
      orderByClause = asc(sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 999999999)`);
      break;
    case 'price-desc':
      orderByClause = desc(sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0)`);
      break;
    case 'year-desc':
      orderByClause = desc(vehicles.year);
      break;
    case 'year-asc':
      orderByClause = asc(vehicles.year);
      break;
    case 'mileage-asc':
      orderByClause = asc(sql`COALESCE(${vehicles.mileage}::numeric, 999999999)`);
      break;
    case 'newest':
      orderByClause = desc(vehicles.createdAt);
      break;
    default:
      orderByClause = desc(vehicles.createdAt);
  }

  const [vehicleResults, countResult] = await Promise.all([
    db.select({
      id: vehicles.id,
      vertical: vehicles.vertical,
      type: vehicles.type,
      make: vehicles.make,
      model: vehicles.model,
      year: vehicles.year,
      floorplan: vehicles.floorplan,
      condition: vehicles.condition,
      advertisedPrice: vehicles.advertisedPrice,
      retailPrice: vehicles.retailPrice,
      imageUrls: vehicles.imageUrls,
      mileage: vehicles.mileage,
      fuelType: vehicles.fuelType,
      location: vehicles.location,
      dealerId: vehicles.dealerId,
      dealTier: vehicles.dealTier,
      isGreatDeal: vehicles.isGreatDeal,
      createdAt: vehicles.createdAt,
    })
    .from(vehicles)
    .where(whereClause)
    .orderBy(orderByClause)
    .limit(limit)
    .offset(offset),
    
    db.select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(whereClause)
  ]);

  const processedVehicles = vehicleResults.map(v => ({
    ...v,
    imageUrls: v.imageUrls ? sortImagesByPriority(filterValidImages(v.imageUrls)) : [],
  }));

  return {
    vehicles: processedVehicles,
    total: countResult[0]?.count || 0,
  };
}

async function getVehicleByIdInternal(id: string) {
  const results = await db.select()
    .from(vehicles)
    .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
    .where(eq(vehicles.id, id))
    .limit(1);

  if (results.length === 0) {
    return null;
  }

  const vehicle = results[0].vehicles;
  const dealer = results[0].dealers;

  return {
    ...vehicle,
    imageUrls: vehicle.imageUrls ? sortImagesByPriority(filterValidImages(vehicle.imageUrls)) : [],
    dealer,
  };
}

export const getVehicleById = cache(getVehicleByIdInternal);

export const getCachedVehicleById = unstable_cache(
  getVehicleByIdInternal,
  ['vehicle-by-id'],
  {
    revalidate: REVALIDATE_TIMES.medium,
    tags: [CACHE_TAGS.vehicles],
  }
);

async function getSimilarVehiclesInternal(vehicleId: string, vertical: string | null, type: string | null, limit: number = 8) {
  const conditions: any[] = [];
  
  conditions.push(eq(vehicles.isActive, true));
  conditions.push(sql`${vehicles.id} != ${vehicleId}`);
  conditions.push(sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`);
  
  if (vertical) {
    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
  }
  
  if (type) {
    conditions.push(sql`LOWER(${vehicles.type}) = LOWER(${type})`);
  }

  const results = await db.select({
    id: vehicles.id,
    vertical: vehicles.vertical,
    type: vehicles.type,
    make: vehicles.make,
    model: vehicles.model,
    year: vehicles.year,
    condition: vehicles.condition,
    advertisedPrice: vehicles.advertisedPrice,
    retailPrice: vehicles.retailPrice,
    imageUrls: vehicles.imageUrls,
    location: vehicles.location,
    dealTier: vehicles.dealTier,
    isGreatDeal: vehicles.isGreatDeal,
  })
  .from(vehicles)
  .where(and(...conditions))
  .orderBy(desc(vehicles.createdAt))
  .limit(limit);

  return results.map(v => ({
    ...v,
    imageUrls: v.imageUrls ? sortImagesByPriority(filterValidImages(v.imageUrls)) : [],
  }));
}

export async function getSimilarVehicles(vehicle: any, limit: number = 8) {
  return getSimilarVehiclesInternal(vehicle.id, vehicle.vertical, vehicle.type, limit);
}

export const getCachedSimilarVehicles = unstable_cache(
  getSimilarVehiclesInternal,
  ['similar-vehicles'],
  {
    revalidate: REVALIDATE_TIMES.medium,
    tags: [CACHE_TAGS.vehicles],
  }
);

export async function getFeaturedVehicles(vertical?: string, limit: number = 12) {
  const conditions: any[] = [];
  
  conditions.push(eq(vehicles.isActive, true));
  conditions.push(sql`(${vehicles.status} = 'In Stock' OR ${vehicles.status} IS NULL)`);
  conditions.push(sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`);
  conditions.push(sql`(COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0)`);
  
  if (vertical && vertical !== 'all') {
    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
  }

  const results = await db.select({
    id: vehicles.id,
    vertical: vehicles.vertical,
    type: vehicles.type,
    make: vehicles.make,
    model: vehicles.model,
    year: vehicles.year,
    condition: vehicles.condition,
    advertisedPrice: vehicles.advertisedPrice,
    retailPrice: vehicles.retailPrice,
    imageUrls: vehicles.imageUrls,
    location: vehicles.location,
    dealTier: vehicles.dealTier,
    isGreatDeal: vehicles.isGreatDeal,
  })
  .from(vehicles)
  .where(and(...conditions))
  .orderBy(desc(vehicles.createdAt))
  .limit(limit);

  return results.map(v => ({
    ...v,
    imageUrls: v.imageUrls ? sortImagesByPriority(filterValidImages(v.imageUrls)) : [],
  }));
}

export const getCachedFeaturedVehicles = unstable_cache(
  getFeaturedVehicles,
  ['featured-vehicles'],
  {
    revalidate: REVALIDATE_TIMES.short,
    tags: [CACHE_TAGS.featuredVehicles],
  }
);
