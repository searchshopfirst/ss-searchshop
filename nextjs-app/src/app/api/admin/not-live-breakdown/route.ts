import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

const cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_TTL = 300000; // 5 minute cache

// Export function to invalidate cache from other routes (e.g., flush, import)
export function invalidateNotLiveBreakdownCache() {
  cache.data = null;
  cache.timestamp = 0;
  console.log('[not-live-breakdown] Cache invalidated');
}

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const headers = {
    'Cache-Control': 'private, max-age=60',
  };

  try {
    if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
      return NextResponse.json(cache.data, { headers });
    }

    // Mutually exclusive breakdown with priority order:
    // 1. Sold (status = 'Sold')
    // 2. Inactive (is_active = false, not sold)
    // 3. No images (active, not sold, 0 images)
    // 4. Only 1 image (active, not sold, exactly 1 image)
    // 5. Missing price (active, not sold, 2+ images, no price)
    // 6. Bad status (active, 2+ images, has price, but status not 'In Stock' or NULL)
    // 7. Missing type (meets criteria but type not normalized)
    // 8. Missing floorplan (RV only - has type but no floorplan)
    // 9. Marketplace ready (all criteria met)
    const result = await db.execute(sql`
      WITH mapped AS (
        SELECT 
          *,
          CASE 
            WHEN image_urls IS NULL OR array_length(image_urls, 1) IS NULL THEN 0
            ELSE array_length(image_urls, 1)
          END as img_count,
          image_urls[1] IS NOT NULL AND image_urls[1] != '' as first_img_valid,
          (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) as has_price,
          -- Has vertical-specific type
          CASE 
            WHEN LOWER(vertical) = 'rv' THEN rv_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'boat' THEN boat_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'auto' THEN auto_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'cycle' THEN cycle_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'atv' THEN atv_type_id IS NOT NULL
            WHEN LOWER(vertical) = 'snowmobile' THEN snowmobile_type_id IS NOT NULL
            ELSE true
          END as has_type,
          -- Has floorplan (RV only)
          CASE 
            WHEN LOWER(vertical) = 'rv' THEN rv_floorplan_id IS NOT NULL
            ELSE true
          END as has_floorplan
        FROM vehicles 
        WHERE dealer_id IS NOT NULL
      ),
      categorized AS (
        SELECT *,
          CASE 
            -- Priority 1: Sold vehicles
            WHEN status = 'Sold' THEN 'sold'
            -- Priority 2: Inactive vehicles (not sold)
            WHEN is_active = false THEN 'inactive'
            -- Priority 3: No images (active, not sold)
            WHEN img_count = 0 THEN 'no_images'
            -- Priority 4: Only 1 image
            WHEN img_count = 1 THEN 'only_one_image'
            -- Priority 5: Missing price (has 2+ images)
            WHEN NOT has_price THEN 'missing_price'
            -- Priority 6: Bad status (has images, price, but wrong status - not 'In Stock' or NULL)
            WHEN status IS NOT NULL AND status != 'In Stock' THEN 'bad_status'
            -- Priority 7: Missing type normalization
            WHEN NOT has_type THEN 'missing_type'
            -- Priority 8: Missing floorplan (RV only, has type)
            WHEN NOT has_floorplan THEN 'missing_floorplan'
            -- Priority 9: Invalid first image (edge case)
            WHEN NOT first_img_valid THEN 'invalid_first_image'
            -- All criteria met
            ELSE 'marketplace_ready'
          END as category
        FROM mapped
      )
      SELECT 
        category,
        COUNT(*) as cnt
      FROM categorized
      GROUP BY category
      ORDER BY cnt DESC
    `);

    const rows = result.rows || [];
    
    const breakdown: Record<string, number> = {};
    let totalMapped = 0;
    let marketplaceReady = 0;
    
    for (const row of rows) {
      const category = row.category as string;
      const count = Number(row.cnt) || 0;
      totalMapped += count;
      
      if (category === 'marketplace_ready') {
        marketplaceReady = count;
      } else {
        breakdown[category] = count;
      }
    }
    
    const notLive = totalMapped - marketplaceReady;
    
    const responseData = {
      totalMapped,
      marketplaceReady,
      notLive,
      breakdown: {
        // Priority order for display
        sold: breakdown.sold || 0,
        inactive: breakdown.inactive || 0,
        no_images: breakdown.no_images || 0,
        only_one_image: breakdown.only_one_image || 0,
        missing_price: breakdown.missing_price || 0,
        bad_status: breakdown.bad_status || 0,
        missing_type: breakdown.missing_type || 0,
        missing_floorplan: breakdown.missing_floorplan || 0,
        invalid_first_image: breakdown.invalid_first_image || 0,
      }
    };

    cache.data = responseData;
    cache.timestamp = Date.now();

    return NextResponse.json(responseData, { headers });
  } catch (error) {
    console.error("Get not-live breakdown error:", error);
    return NextResponse.json({
      totalMapped: 0,
      marketplaceReady: 0,
      notLive: 0,
      breakdown: {}
    });
  }
}
