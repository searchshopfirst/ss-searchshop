import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, ilike, desc } from "drizzle-orm";
import { mediumCache } from "@/lib/api-cache";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const limit = parseInt(searchParams.get("limit") || "10");

    const cacheKey = `featured-vehicles:${vertical || 'all'}:${limit}`;
    const cached = mediumCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    const conditions = [
      eq(vehicles.isActive, true),
      eq(vehicles.status, 'In Stock'),
      eq(vehicles.featured, true),
      sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
      sql`(COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0 OR COALESCE(${vehicles.retailPrice}::numeric, 0) > 0)`
    ];

    if (vertical) {
      conditions.push(ilike(vehicles.vertical, vertical));
    }

    const result = await db
      .select()
      .from(vehicles)
      .where(and(...conditions))
      .orderBy(desc(vehicles.createdAt))
      .limit(limit);

    const data = { vehicles: result, vertical };
    mediumCache.set(cacheKey, data);

    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Featured vehicles error:", error);
    return NextResponse.json({ error: "Failed to fetch featured vehicles" }, { status: 500 });
  }
}
