import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const limit = parseInt(searchParams.get("limit") || "6");

    const cacheKey = `featured-dealers:${vertical || 'all'}:${limit}`;
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    // Query dealers that are actually marked as featured
    // Also filter out dealers with broken logo URLs (containing 'NULL')
    let result;
    if (vertical) {
      result = await db.execute(sql`
        WITH dealer_counts AS (
          SELECT dealer_id, COUNT(*)::int as cnt
          FROM vehicles
          WHERE is_active = true 
            AND (status = 'In Stock' OR status IS NULL)
            AND LOWER(vertical) = LOWER(${vertical})
          GROUP BY dealer_id
          HAVING COUNT(*) > 0
        )
        SELECT 
          d.id, d.name, d.city, d.state, d.logo_url as "logoUrl", d.description,
          d.aggregate_score as rating, d.aggregate_review_count as "reviewCount",
          dc.cnt as "inventoryCount"
        FROM dealers d
        INNER JOIN dealer_counts dc ON dc.dealer_id = d.id
        WHERE d.status = 'active'
          AND d.featured = true
          AND d.logo_url IS NOT NULL
          AND d.logo_url NOT ILIKE '%/NULL%'
        ORDER BY dc.cnt DESC
        LIMIT ${limit}
      `);
    } else {
      result = await db.execute(sql`
        WITH dealer_counts AS (
          SELECT dealer_id, COUNT(*)::int as cnt
          FROM vehicles
          WHERE is_active = true 
            AND (status = 'In Stock' OR status IS NULL)
          GROUP BY dealer_id
          HAVING COUNT(*) > 0
        )
        SELECT 
          d.id, d.name, d.city, d.state, d.logo_url as "logoUrl", d.description,
          d.aggregate_score as rating, d.aggregate_review_count as "reviewCount",
          dc.cnt as "inventoryCount"
        FROM dealers d
        INNER JOIN dealer_counts dc ON dc.dealer_id = d.id
        WHERE d.status = 'active'
          AND d.featured = true
          AND d.logo_url IS NOT NULL
          AND d.logo_url NOT ILIKE '%/NULL%'
        ORDER BY dc.cnt DESC
        LIMIT ${limit}
      `);
    }

    const dealers_list = (result.rows || []).map((d: any) => ({
      id: d.id,
      name: d.name,
      city: d.city,
      state: d.state,
      logoUrl: d.logoUrl,
      description: d.description,
      inventoryCount: d.inventoryCount,
      rating: d.rating ? parseFloat(d.rating) : null,
      reviewCount: d.reviewCount || 0,
      featured: true,
      vertical: vertical || "rv",
    }));

    const data = { dealers: dealers_list };
    staticCache.set(cacheKey, data);

    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Featured dealers error:", error);
    return NextResponse.json({ error: "Failed to fetch featured dealers" }, { status: 500 });
  }
}
