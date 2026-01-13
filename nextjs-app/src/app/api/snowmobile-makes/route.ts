import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";

export async function GET() {
  try {
    const cacheKey = 'snowmobile-makes';
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    // Use case-insensitive grouping to merge duplicates and sort alphabetically
    const makes = await db
      .select({
        name: sql<string>`MAX(INITCAP(TRIM(${vehicles.make})))`,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = 'snowmobile'`,
        eq(vehicles.isActive, true),
        or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
        sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`
      ))
      .groupBy(sql`LOWER(TRIM(${vehicles.make}))`)
      .orderBy(sql`MAX(INITCAP(TRIM(${vehicles.make}))) ASC`);

    const result = makes.map((m, i) => ({
      id: i + 1,
      name: m.name,
      slug: m.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '',
      count: m.count,
    }));

    const data = { makes: result };
    staticCache.set(cacheKey, data);

    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Snowmobile makes fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch snowmobile makes" }, { status: 500 });
  }
}
