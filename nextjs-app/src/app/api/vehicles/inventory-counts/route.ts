import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";

export async function GET() {
  try {
    const cacheKey = 'inventory-counts';
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      return response;
    }

    const baseCondition = and(
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );
    
    const [totalResult, byVertical, byCondition, byYear] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(baseCondition),
      db
        .select({
          vertical: vehicles.vertical,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(baseCondition)
        .groupBy(vehicles.vertical),
      db
        .select({
          condition: vehicles.condition,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(baseCondition)
        .groupBy(vehicles.condition),
      db
        .select({
          year: vehicles.year,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(and(baseCondition, sql`${vehicles.year} IS NOT NULL`))
        .groupBy(vehicles.year)
        .orderBy(sql`${vehicles.year} DESC`)
        .limit(10)
    ]);

    const verticalCounts: Record<string, number> = {};
    byVertical.forEach(v => {
      if (v.vertical) verticalCounts[v.vertical.toLowerCase()] = v.count;
    });

    const conditionCounts: Record<string, number> = {};
    byCondition.forEach(c => {
      if (c.condition) conditionCounts[c.condition.toLowerCase()] = c.count;
    });

    const yearCounts: Record<string, number> = {};
    byYear.forEach(y => {
      if (y.year) yearCounts[y.year.toString()] = y.count;
    });

    const result = {
      total: totalResult[0]?.count || 0,
      byVertical: verticalCounts,
      byCondition: conditionCounts,
      byYear: yearCounts,
      rv: verticalCounts['rv'] || 0,
      boat: verticalCounts['boat'] || 0,
      auto: verticalCounts['auto'] || 0,
      cycle: verticalCounts['cycle'] || 0,
      atv: verticalCounts['atv'] || 0,
      snowmobile: verticalCounts['snowmobile'] || 0,
    };
    
    staticCache.set(cacheKey, result);
    
    const response = NextResponse.json(result);
    response.headers.set('X-Cache', 'MISS');
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    return response;
  } catch (error) {
    console.error("Inventory counts error:", error);
    return NextResponse.json({ error: "Failed to fetch inventory counts" }, { status: 500 });
  }
}
