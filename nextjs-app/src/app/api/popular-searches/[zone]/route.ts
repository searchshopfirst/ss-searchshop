import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";
import { eq, and, or, lte, gte, isNull, sql } from "drizzle-orm";
import { longCache } from "@/lib/api-cache";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ zone: string }> }
) {
  try {
    const { zone } = await params;
    const cacheKey = `popular-searches:${zone}`;
    
    const cached = longCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      return response;
    }
    
    const now = new Date();

    const conditions = zone === "root_home"
      ? or(
          eq(popularSearches.zone, zone),
          eq(popularSearches.alsoOnRootHome, true)
        )
      : eq(popularSearches.zone, zone);

    const searches = await db
      .select()
      .from(popularSearches)
      .where(and(
        conditions,
        eq(popularSearches.isActive, true),
        lte(popularSearches.startDate, now),
        or(
          isNull(popularSearches.endDate),
          gte(popularSearches.endDate, now)
        )
      ))
      .orderBy(popularSearches.sortOrder)
      .limit(20);

    const result = { 
      searches: searches.map(s => ({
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
      }))
    };
    
    longCache.set(cacheKey, result);
    
    const response = NextResponse.json(result);
    response.headers.set('X-Cache', 'MISS');
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return response;
  } catch (error) {
    console.error("Popular searches error:", error);
    return NextResponse.json({ searches: [] });
  }
}
