import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc, isNotNull, and, or, isNull } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";

// Helper to get vertical-specific make column
function getMakeColumn(vertical: string) {
  switch (vertical.toLowerCase()) {
    case 'boat': return vehicles.boatMakeId;
    case 'auto': return vehicles.autoMakeId;
    case 'cycle': return vehicles.cycleMakeId;
    case 'atv': return vehicles.atvMakeId;
    case 'snowmobile': return vehicles.snowmobileMakeId;
    default: return vehicles.rvMakeId;
  }
}

// Helper to get vertical-specific type column
function getTypeColumn(vertical: string) {
  switch (vertical.toLowerCase()) {
    case 'boat': return vehicles.boatTypeId;
    case 'auto': return vehicles.autoTypeId;
    case 'cycle': return vehicles.cycleTypeId;
    case 'atv': return vehicles.atvTypeId;
    case 'snowmobile': return vehicles.snowmobileTypeId;
    default: return vehicles.rvTypeId;
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    // Check cache first - use static cache (10 min) since filter options rarely change
    const cacheKey = `normalized-filters:${vertical}`;
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    const makeColumn = getMakeColumn(vertical);
    const typeColumn = getTypeColumn(vertical);

    // Base conditions for active, in-stock vehicles only
    const baseConditions = and(
      eq(vehicles.vertical, vertical),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
      sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
      sql`(COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0)`
    );

    // Run all queries in parallel with optimized conditions
    // Use vertical-specific ID columns for makes/types to match filtering logic
    const [makes, types, yearRange, priceRange] = await Promise.all([
      db
        .select({ 
          id: makeColumn,
          make: sql<string>`MAX(INITCAP(TRIM(${vehicles.make})))`,
          count: sql<number>`count(*)::int` 
        })
        .from(vehicles)
        .where(and(baseConditions, isNotNull(makeColumn), isNotNull(vehicles.make), sql`${vehicles.make} != ''`))
        .groupBy(makeColumn)
        .orderBy(sql`MAX(INITCAP(TRIM(${vehicles.make}))) ASC`)
        .limit(200),
      
      db
        .select({ 
          id: typeColumn,
          type: sql<string>`MAX(INITCAP(TRIM(${vehicles.type})))`,
          count: sql<number>`count(*)::int` 
        })
        .from(vehicles)
        .where(and(baseConditions, isNotNull(typeColumn), isNotNull(vehicles.type), sql`${vehicles.type} != ''`))
        .groupBy(typeColumn)
        .orderBy(desc(sql`count(*)`))
        .limit(50),
      
      db
        .select({ 
          min: sql<number>`min(${vehicles.year})`, 
          max: sql<number>`max(${vehicles.year})` 
        })
        .from(vehicles)
        .where(baseConditions)
        .then(rows => rows[0]),
      
      db
        .select({ 
          min: sql<number>`min(${vehicles.advertisedPrice})::int`, 
          max: sql<number>`max(${vehicles.advertisedPrice})::int` 
        })
        .from(vehicles)
        .where(and(baseConditions, sql`${vehicles.advertisedPrice} > 0`))
        .then(rows => rows[0])
    ]);

    const result = {
      vertical,
      filters: {
        makes: makes.filter(m => m.id).map((m) => ({ 
          id: m.id, 
          name: m.make, 
          slug: (m.make || "").toLowerCase().replace(/\s+/g, "-"), 
          count: m.count 
        })),
        types: types.filter(t => t.id).map((t) => ({ 
          id: t.id, 
          name: t.type, 
          slug: (t.type || "").toLowerCase().replace(/\s+/g, "-"), 
          count: t.count 
        })),
        years: { 
          min: yearRange?.min || 2000, 
          max: yearRange?.max || new Date().getFullYear() 
        },
        prices: { 
          min: priceRange?.min || 0, 
          max: priceRange?.max || 500000 
        }
      }
    };

    // Cache the result with static cache (10 min)
    staticCache.set(cacheKey, result);

    const response = NextResponse.json(result);
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Normalized filters error:", error);
    return NextResponse.json({ vertical: (await params).vertical, filters: {} });
  }
}
