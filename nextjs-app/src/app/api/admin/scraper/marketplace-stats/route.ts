import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await db.execute(sql`
      SELECT 
        LOWER(vertical) as vertical,
        COUNT(*) as total_scraper,
        COUNT(*) FILTER (WHERE 
          (status = 'In Stock' OR status IS NULL) AND 
          is_active = true AND 
          array_length(image_urls, 1) >= 2 AND
          image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
          (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
          CASE 
            WHEN LOWER(vertical) = 'rv' THEN rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL
            WHEN LOWER(vertical) = 'boat' THEN boat_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'auto' THEN auto_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'cycle' THEN cycle_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'atv' THEN atv_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'snowmobile' THEN snowmobile_type_id IS NOT NULL
            ELSE false
          END
        ) as marketplace_ready
      FROM vehicles
      WHERE scraper_name IS NOT NULL AND scraper_name != ''
      GROUP BY LOWER(vertical)
    `);

    const rows = result.rows || [];
    
    let totalScraper = 0;
    let marketplaceReady = 0;
    const byVertical: Record<string, { ready: number; total: number }> = {};

    for (const row of rows) {
      const vertical = row.vertical as string;
      const total = Number(row.total_scraper) || 0;
      const ready = Number(row.marketplace_ready) || 0;
      
      totalScraper += total;
      marketplaceReady += ready;
      byVertical[vertical] = { ready, total };
    }

    return NextResponse.json({
      marketplaceReady,
      totalScraper,
      byVertical,
    });
  } catch (error) {
    console.error("Get marketplace stats error:", error);
    return NextResponse.json({
      marketplaceReady: 0,
      totalScraper: 0,
      byVertical: {},
    });
  }
}
