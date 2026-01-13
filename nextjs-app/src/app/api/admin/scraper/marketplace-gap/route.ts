import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

const cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_TTL = 0; // Disable cache for debugging

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const headers = {
    'Cache-Control': 'private, max-age=300',
  };

  try {
    if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
      return NextResponse.json(cache.data, { headers });
    }

    // Base: mapped scraper vehicles (dealer_id IS NOT NULL)
    const result = await db.execute(sql`
      SELECT 
        COUNT(*) FILTER (WHERE dealer_id IS NOT NULL) as total_mapped,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          (status = 'In Stock' OR status IS NULL) AND 
          is_active = true AND 
          array_length(image_urls, 1) >= 2 AND
          image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
          LOWER(COALESCE(image_urls[1], '')) NOT LIKE '%placeholder%' AND
          LOWER(COALESCE(image_urls[1], '')) NOT LIKE '%coming-soon%' AND
          LOWER(COALESCE(image_urls[1], '')) NOT LIKE '%no-image%' AND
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
        ) as marketplace_ready,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          (image_urls IS NULL OR array_length(image_urls, 1) < 2 OR image_urls[1] IS NULL OR image_urls[1] = '')
        ) as missing_images,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          array_length(image_urls, 1) >= 2 AND
          (LOWER(COALESCE(image_urls[1], '')) LIKE '%placeholder%' OR 
           LOWER(COALESCE(image_urls[1], '')) LIKE '%coming-soon%' OR 
           LOWER(COALESCE(image_urls[1], '')) LIKE '%no-image%')
        ) as placeholder_images,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          (advertised_price IS NULL OR advertised_price::numeric <= 0) AND
          (retail_price IS NULL OR retail_price::numeric <= 0)
        ) as missing_price,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          CASE 
            WHEN LOWER(vertical) = 'rv' THEN rv_type_id IS NULL
            WHEN LOWER(vertical) = 'boat' THEN boat_type_id IS NULL
            WHEN LOWER(vertical) = 'auto' THEN auto_type_id IS NULL
            WHEN LOWER(vertical) = 'cycle' THEN cycle_type_id IS NULL
            WHEN LOWER(vertical) = 'atv' THEN atv_type_id IS NULL
            WHEN LOWER(vertical) = 'snowmobile' THEN snowmobile_type_id IS NULL
            ELSE true
          END
        ) as missing_type,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          LOWER(vertical) = 'rv' AND rv_floorplan_id IS NULL
        ) as missing_floorplan,
        COUNT(*) FILTER (WHERE 
          dealer_id IS NOT NULL AND
          (status IS NOT NULL AND status != 'In Stock')
        ) as not_in_stock
      FROM vehicles
      WHERE scraper_name = 'Scraper API'
    `);

    const row = (result.rows?.[0] || {}) as any;
    
    const totalMapped = Number(row.total_mapped) || 0;
    const marketplaceReady = Number(row.marketplace_ready) || 0;
    
    const responseData = {
      totalActive: totalMapped,
      marketplaceReady: marketplaceReady,
      gap: totalMapped - marketplaceReady,
      reasons: {
        missingImages: Number(row.missing_images) || 0,
        placeholderImages: Number(row.placeholder_images) || 0,
        missingPrice: Number(row.missing_price) || 0,
        missingType: Number(row.missing_type) || 0,
        missingFloorplan: Number(row.missing_floorplan) || 0,
        notInStock: Number(row.not_in_stock) || 0,
      }
    };

    cache.data = responseData;
    cache.timestamp = Date.now();

    return NextResponse.json(responseData, { headers });
  } catch (error) {
    console.error("Marketplace gap error:", error);
    return NextResponse.json({ 
      totalActive: 0, 
      marketplaceReady: 0, 
      gap: 0,
      reasons: {} 
    }, { status: 500 });
  }
}
