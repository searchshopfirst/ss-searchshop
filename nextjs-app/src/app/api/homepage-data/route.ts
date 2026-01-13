import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, popularSearches, collectionBoxes, dealers, users } from "@/lib/db/schema";
import { sql, and, eq, or, lte, gte, isNull, inArray, asc } from "drizzle-orm";
import { longCache } from "@/lib/api-cache";

export async function GET() {
  try {
    const cacheKey = 'homepage-data';
    const cached = longCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
      return response;
    }

    const now = new Date();

    const [
      inventoryByVertical,
      popularSearchesResult,
      collectionBoxesResult,
      totalCounts
    ] = await Promise.all([
      db
        .select({
          vertical: vehicles.vertical,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(and(eq(vehicles.isActive, true), eq(vehicles.status, 'In Stock')))
        .groupBy(vehicles.vertical),
      db
        .select()
        .from(popularSearches)
        .where(and(
          or(
            eq(popularSearches.zone, 'root_home'),
            eq(popularSearches.alsoOnRootHome, true)
          ),
          eq(popularSearches.isActive, true),
          lte(popularSearches.startDate, now),
          or(
            isNull(popularSearches.endDate),
            gte(popularSearches.endDate, now)
          )
        ))
        .orderBy(popularSearches.sortOrder)
        .limit(20),
      db
        .select()
        .from(collectionBoxes)
        .where(and(
          eq(collectionBoxes.displayZone, 'root_home'),
          eq(collectionBoxes.isActive, true)
        ))
        .orderBy(asc(collectionBoxes.sortOrder)),
      Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(vehicles),
        db.select({ count: sql<number>`count(*)::int` }).from(dealers),
      ])
    ]);

    const verticalCounts: Record<string, number> = {};
    let total = 0;
    inventoryByVertical.forEach(v => {
      if (v.vertical) {
        verticalCounts[v.vertical.toLowerCase()] = v.count;
        total += v.count;
      }
    });

    const boxesWithVehicles = await Promise.all(
      collectionBoxesResult.map(async (box) => {
        const vehicleIds = (box.manualVehicleIds || []) as string[];
        let boxVehicles: any[] = [];
        if (vehicleIds.length > 0) {
          boxVehicles = await db
            .select()
            .from(vehicles)
            .where(and(
              inArray(vehicles.id, vehicleIds),
              eq(vehicles.isActive, true),
              or(eq(vehicles.status, "In Stock"), isNull(vehicles.status)),
              sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
              or(
                sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
                sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
              )
            ));
        }
        return { ...box, vehicles: boxVehicles };
      })
    );

    const result = {
      inventoryCounts: {
        total,
        rv: verticalCounts['rv'] || 0,
        boat: verticalCounts['boat'] || 0,
        auto: verticalCounts['auto'] || 0,
        cycle: verticalCounts['cycle'] || 0,
        atv: verticalCounts['atv'] || 0,
        snowmobile: verticalCounts['snowmobile'] || 0,
      },
      popularSearches: popularSearchesResult.map(s => ({
        id: s.id,
        zone: s.zone,
        label: s.name,
        name: s.name,
        url: s.url,
        vertical: s.vertical,
        displayOrder: s.sortOrder,
        isActive: s.isActive,
        clicks: s.clicks,
        alsoOnRootHome: s.alsoOnRootHome
      })),
      collectionBoxes: boxesWithVehicles,
      platformStats: {
        totalVehicles: totalCounts[0][0]?.count || 0,
        totalDealers: totalCounts[1][0]?.count || 0,
      }
    };

    longCache.set(cacheKey, result);

    const response = NextResponse.json(result);
    response.headers.set('X-Cache', 'MISS');
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    return response;
  } catch (error) {
    console.error("Homepage data error:", error);
    return NextResponse.json({
      inventoryCounts: { total: 0, rv: 0, boat: 0, auto: 0, cycle: 0, atv: 0, snowmobile: 0 },
      popularSearches: [],
      collectionBoxes: [],
      platformStats: { totalVehicles: 0, totalDealers: 0 }
    });
  }
}
