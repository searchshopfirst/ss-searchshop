import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, or, eq, inArray, gte, lte, ilike, type SQL } from "drizzle-orm";
import { mediumCache, getCacheKeyFromParams } from "@/lib/api-cache";

function getTypeColumn(vertical: string) {
  const v = vertical.toLowerCase();
  if (v === "rv") return vehicles.rvTypeId;
  if (v === "boat") return vehicles.boatTypeId;
  if (v === "auto") return vehicles.autoTypeId;
  if (v === "cycle") return vehicles.cycleTypeId;
  if (v === "atv") return vehicles.atvTypeId;
  if (v === "snowmobile") return vehicles.snowmobileTypeId;
  return vehicles.rvTypeId;
}

function getMakeColumn(vertical: string) {
  const v = vertical.toLowerCase();
  if (v === "rv") return vehicles.rvMakeId;
  if (v === "boat") return vehicles.boatMakeId;
  if (v === "auto") return vehicles.autoMakeId;
  if (v === "cycle") return vehicles.cycleMakeId;
  if (v === "atv") return vehicles.atvMakeId;
  if (v === "snowmobile") return vehicles.snowmobileMakeId;
  return vehicles.rvMakeId;
}

function getModelColumn(vertical: string) {
  const v = vertical.toLowerCase();
  if (v === "rv") return vehicles.rvModelId;
  if (v === "boat") return vehicles.boatModelId;
  if (v === "auto") return vehicles.autoModelId;
  if (v === "cycle") return vehicles.cycleModelId;
  if (v === "atv") return vehicles.atvModelId;
  if (v === "snowmobile") return vehicles.snowmobileModelId;
  return vehicles.rvModelId;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    const cacheKey = getCacheKeyFromParams('vehicle-count', searchParams);
    const cached = mediumCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }
    
    const vertical = searchParams.get("vertical") || "rv";
    const vehicleTypes = searchParams.get("vehicleTypes")?.split(",").filter(Boolean) || [];
    const makes = searchParams.get("makes")?.split(",").filter(Boolean) || [];
    const models = searchParams.get("models")?.split(",").filter(Boolean) || [];
    const floorplans = searchParams.get("floorplans")?.split(",").filter(Boolean) || [];
    const condition = searchParams.get("condition")?.split(",").filter(Boolean) || [];
    const fuelType = searchParams.get("fuelType")?.split(",").filter(Boolean) || [];
    const minPrice = searchParams.get("minPrice") ? parseInt(searchParams.get("minPrice")!) : undefined;
    const maxPrice = searchParams.get("maxPrice") ? parseInt(searchParams.get("maxPrice")!) : undefined;
    const minYear = searchParams.get("minYear") ? parseInt(searchParams.get("minYear")!) : undefined;
    const maxYear = searchParams.get("maxYear") ? parseInt(searchParams.get("maxYear")!) : undefined;
    const minMileage = searchParams.get("minMileage") ? parseInt(searchParams.get("minMileage")!) : undefined;
    const maxMileage = searchParams.get("maxMileage") ? parseInt(searchParams.get("maxMileage")!) : undefined;
    const q = searchParams.get("q") || undefined;
    const greatDealsOnly = searchParams.get("greatDealsOnly") === "true";

    const conditions: (SQL<unknown> | undefined)[] = [];

    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
    conditions.push(eq(vehicles.isActive, true));
    conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
    conditions.push(
      or(
        sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
        sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
      )
    );
    conditions.push(
      or(
        eq(vehicles.status, "In Stock"),
        sql`${vehicles.status} IS NULL`
      )
    );

    const typeCol = getTypeColumn(vertical);
    const makeCol = getMakeColumn(vertical);
    const modelCol = getModelColumn(vertical);

    // Require vertical-specific type to be set (same as vehicles API)
    conditions.push(sql`${typeCol} IS NOT NULL`);

    if (vehicleTypes.length > 0) {
      conditions.push(inArray(typeCol, vehicleTypes));
    }

    if (makes.length > 0) {
      conditions.push(inArray(makeCol, makes));
    }

    if (models.length > 0) {
      conditions.push(inArray(modelCol, models));
    }

    if (floorplans.length > 0 && vertical.toLowerCase() === "rv") {
      conditions.push(inArray(vehicles.rvFloorplanId, floorplans));
    }

    if (condition.length > 0) {
      conditions.push(inArray(vehicles.condition, condition));
    }

    if (fuelType.length > 0) {
      conditions.push(inArray(vehicles.fuelType, fuelType));
    }

    if (minPrice !== undefined) {
      // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
      conditions.push(
        sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)) >= ${minPrice}`
      );
    }
    if (maxPrice !== undefined) {
      // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
      conditions.push(
        sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)) <= ${maxPrice}`
      );
    }

    if (minYear !== undefined) {
      conditions.push(gte(vehicles.year, minYear));
    }
    if (maxYear !== undefined) {
      conditions.push(lte(vehicles.year, maxYear));
    }

    if (minMileage !== undefined) {
      conditions.push(gte(vehicles.mileage, minMileage));
    }
    if (maxMileage !== undefined) {
      conditions.push(lte(vehicles.mileage, maxMileage));
    }

    if (q) {
      const searchTerm = `%${q}%`;
      conditions.push(
        or(
          ilike(vehicles.make, searchTerm),
          ilike(vehicles.model, searchTerm),
          ilike(vehicles.floorplan, searchTerm),
          ilike(vehicles.description, searchTerm),
          ilike(vehicles.title, searchTerm)
        )
      );
    }

    // Great Deals filter - filter by deal_tier being exceptional, great, or good
    if (greatDealsOnly) {
      conditions.push(
        or(
          eq(vehicles.dealTier, 'exceptional'),
          eq(vehicles.dealTier, 'great'),
          eq(vehicles.dealTier, 'good')
        )
      );
    }

    const result = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));

    const data = { total: result[0]?.count || 0 };
    mediumCache.set(cacheKey, data);
    
    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Error fetching vehicle count:", error);
    return NextResponse.json({ total: 0, error: "Failed to fetch count" }, { status: 500 });
  }
}
