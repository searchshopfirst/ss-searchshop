import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, or } from "drizzle-orm";
import { longCache } from "@/lib/api-cache";

const CACHE_KEY = 'total-vehicle-count';

export async function GET() {
  try {
    const cached = longCache.get(CACHE_KEY);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }
    
    const result = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
        or(
          sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
          sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
        ),
        or(
          eq(vehicles.status, "In Stock"),
          sql`${vehicles.status} IS NULL`
        )
      ));

    const total = result[0]?.count || 0;
    const roundedUp = Math.ceil(total / 1000) * 1000;
    
    const data = { total, roundedUp, formatted: `${roundedUp.toLocaleString()}+` };
    longCache.set(CACHE_KEY, data);
    
    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Error fetching total vehicle count:", error);
    return NextResponse.json({ total: 0, roundedUp: 0, formatted: "0+" }, { status: 500 });
  }
}
