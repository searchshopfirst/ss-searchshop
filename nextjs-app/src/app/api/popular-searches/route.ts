import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { longCache } from "@/lib/api-cache";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    
    const cacheKey = `popular-searches:${vertical || 'all'}`;
    const cached = longCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    let searches;
    if (vertical) {
      searches = await db
        .select()
        .from(popularSearches)
        .where(eq(popularSearches.zone, vertical))
        .orderBy(desc(popularSearches.id))
        .limit(10);
    } else {
      searches = await db
        .select()
        .from(popularSearches)
        .orderBy(desc(popularSearches.id))
        .limit(50);
    }

    const data = { 
      vertical,
      searches: searches.map(s => s.name)
    };
    
    longCache.set(cacheKey, data);

    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    response.headers.set('X-Cache', 'MISS');
    
    return response;
  } catch (error) {
    console.error("Get popular searches error:", error);
    return NextResponse.json({ searches: [] });
  }
}
