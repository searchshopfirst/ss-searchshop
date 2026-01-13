import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const cacheKey = `makes:${vertical}`;
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    const makes = await db
      .select({
        name: vehicles.make,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, vertical),
        sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`
      ))
      .groupBy(vehicles.make)
      .orderBy(sql`count(*) DESC`)
      .limit(100);

    const result = makes.map(m => ({
      slug: m.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '',
      name: m.name,
      count: m.count,
      logoUrl: null,
    }));

    const data = { vertical, makes: result };
    staticCache.set(cacheKey, data);
    
    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Makes fetch error:", error);
    return NextResponse.json({ vertical: (await params).vertical, makes: [] });
  }
}
