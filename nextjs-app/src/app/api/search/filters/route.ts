import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, rvTypes, rvMakes, boatTypes, boatMakes, cycleTypes, cycleMakes, atvTypes, atvMakes, autoTypes, autoMakes, snowmobileTypes, snowmobileMakes } from "@/lib/db/schema";
import { sql, eq, and, desc, asc } from "drizzle-orm";
import { longCache } from "@/lib/api-cache";

const verticalTypesTables: Record<string, any> = {
  rv: rvTypes,
  boat: boatTypes,
  cycle: cycleTypes,
  atv: atvTypes,
  auto: autoTypes,
  snowmobile: snowmobileTypes,
};

const verticalMakesTables: Record<string, any> = {
  rv: rvMakes,
  boat: boatMakes,
  cycle: cycleMakes,
  atv: atvMakes,
  auto: autoMakes,
  snowmobile: snowmobileMakes,
};

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const vertical = (searchParams.get("vertical") || "rv").toLowerCase();

    const cacheKey = `search-filters:${vertical}`;
    const cached = longCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    // Get types for this vertical
    const typesTable = verticalTypesTables[vertical];
    const makesTable = verticalMakesTables[vertical];

    let types: { id: string; name: string; displayName: string }[] = [];
    let makes: { id: string; name: string; displayName: string }[] = [];

    if (typesTable) {
      types = await db
        .select({
          id: typesTable.id,
          name: typesTable.name,
          displayName: typesTable.displayName,
        })
        .from(typesTable)
        .where(eq(typesTable.isActive, true))
        .orderBy(asc(typesTable.displayName));
    }

    if (makesTable) {
      makes = await db
        .select({
          id: makesTable.id,
          name: makesTable.name,
          displayName: makesTable.displayName,
        })
        .from(makesTable)
        .where(eq(makesTable.isActive, true))
        .orderBy(asc(makesTable.displayName));
    }

    // Get year range from vehicles
    const yearRange = await db
      .select({
        minYear: sql<number>`MIN(${vehicles.year})`,
        maxYear: sql<number>`MAX(${vehicles.year})`,
      })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.isActive, true),
          sql`LOWER(${vehicles.vertical}) = ${vertical}`
        )
      );

    // Get price range from vehicles (using NULLIF to ignore zero prices)
    const priceRange = await db
      .select({
        minPrice: sql<number>`MIN(COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)))`,
        maxPrice: sql<number>`MAX(COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)))`,
      })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.isActive, true),
          sql`LOWER(${vehicles.vertical}) = ${vertical}`
        )
      );

    // Get conditions
    const conditions = await db
      .selectDistinct({ condition: vehicles.condition })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.isActive, true),
          sql`LOWER(${vehicles.vertical}) = ${vertical}`,
          sql`${vehicles.condition} IS NOT NULL`
        )
      );

    const data = {
      vertical,
      types,
      makes,
      yearRange: yearRange[0] || { minYear: 2000, maxYear: new Date().getFullYear() + 1 },
      priceRange: priceRange[0] || { minPrice: 0, maxPrice: 1000000 },
      conditions: conditions.map((c) => c.condition).filter(Boolean),
    };
    
    longCache.set(cacheKey, data);

    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Filters fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch filters" },
      { status: 500 }
    );
  }
}
