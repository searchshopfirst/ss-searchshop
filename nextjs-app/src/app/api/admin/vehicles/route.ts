import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { sql, eq, ilike, and, or, desc } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q");
    const vertical = searchParams.get("vertical");
    const includeInactive = searchParams.get("includeInactive") === "true";
    const notLiveReason = searchParams.get("notLiveReason");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    const conditions: ReturnType<typeof eq>[] = [];

    if (!includeInactive && !notLiveReason) {
      conditions.push(eq(vehicles.isActive, true));
    }

    if (vertical) {
      conditions.push(eq(vehicles.vertical, vertical));
    }

    if (q) {
      const searchTerm = `%${q}%`;
      conditions.push(
        or(
          ilike(vehicles.make, searchTerm),
          ilike(vehicles.model, searchTerm),
          ilike(vehicles.vin, searchTerm)
        )!
      );
    }

    // Filter by not-live reason for the dashboard breakdown links
    // Uses mutually exclusive priority: sold > inactive > no_images > only_one_image > missing_price > bad_status > missing_type_id
    // Note: Must use vehicles.status to avoid ambiguity when joining with dealers table
    if (notLiveReason) {
      conditions.push(sql`vehicles.dealer_id IS NOT NULL`);
      
      switch (notLiveReason) {
        case 'sold':
          // Priority 1: Sold vehicles
          conditions.push(sql`vehicles.status = 'Sold'`);
          break;
        case 'inactive':
          // Priority 2: Inactive (not sold)
          conditions.push(sql`vehicles.is_active = false AND vehicles.status != 'Sold'`);
          break;
        case 'no_images':
          // Priority 3: Active, not sold, no images
          conditions.push(sql`vehicles.is_active = true AND (vehicles.status IS NULL OR vehicles.status != 'Sold') AND (vehicles.image_urls IS NULL OR array_length(vehicles.image_urls, 1) IS NULL OR array_length(vehicles.image_urls, 1) = 0)`);
          break;
        case 'only_one_image':
          // Priority 4: Active, not sold, exactly 1 image
          conditions.push(sql`vehicles.is_active = true AND (vehicles.status IS NULL OR vehicles.status != 'Sold') AND array_length(vehicles.image_urls, 1) = 1`);
          break;
        case 'missing_price':
          // Priority 5: Active, not sold, 2+ images, no price
          conditions.push(sql`vehicles.is_active = true AND (vehicles.status IS NULL OR vehicles.status != 'Sold') AND array_length(vehicles.image_urls, 1) >= 2 AND (COALESCE(vehicles.advertised_price::numeric, 0) <= 0 AND COALESCE(vehicles.retail_price::numeric, 0) <= 0)`);
          break;
        case 'bad_status':
          // Priority 6: Active, has images, has price, wrong status (not 'In Stock' or NULL)
          conditions.push(sql`vehicles.is_active = true AND vehicles.status IS NOT NULL AND vehicles.status != 'In Stock' AND vehicles.status != 'Sold' AND array_length(vehicles.image_urls, 1) >= 2 AND (COALESCE(vehicles.advertised_price::numeric, 0) > 0 OR COALESCE(vehicles.retail_price::numeric, 0) > 0)`);
          break;
        case 'missing_type':
          // Missing type: has everything but missing type normalization
          conditions.push(sql`vehicles.is_active = true AND (vehicles.status = 'In Stock' OR vehicles.status IS NULL) AND array_length(vehicles.image_urls, 1) >= 2 AND vehicles.image_urls[1] IS NOT NULL AND vehicles.image_urls[1] != '' AND (COALESCE(vehicles.advertised_price::numeric, 0) > 0 OR COALESCE(vehicles.retail_price::numeric, 0) > 0) AND (
            CASE 
              WHEN LOWER(vehicles.vertical) = 'rv' THEN vehicles.rv_type_id IS NULL
              WHEN LOWER(vehicles.vertical) = 'boat' THEN vehicles.boat_type_id IS NULL
              WHEN LOWER(vehicles.vertical) = 'auto' THEN vehicles.auto_type_id IS NULL
              WHEN LOWER(vehicles.vertical) = 'cycle' THEN vehicles.cycle_type_id IS NULL
              WHEN LOWER(vehicles.vertical) = 'atv' THEN vehicles.atv_type_id IS NULL
              WHEN LOWER(vehicles.vertical) = 'snowmobile' THEN vehicles.snowmobile_type_id IS NULL
              ELSE false
            END
          )`);
          break;
        case 'missing_floorplan':
          // Missing floorplan: RV only - has type but missing floorplan
          conditions.push(sql`vehicles.is_active = true AND (vehicles.status = 'In Stock' OR vehicles.status IS NULL) AND array_length(vehicles.image_urls, 1) >= 2 AND vehicles.image_urls[1] IS NOT NULL AND vehicles.image_urls[1] != '' AND (COALESCE(vehicles.advertised_price::numeric, 0) > 0 OR COALESCE(vehicles.retail_price::numeric, 0) > 0) AND LOWER(vehicles.vertical) = 'rv' AND vehicles.rv_type_id IS NOT NULL AND vehicles.rv_floorplan_id IS NULL`);
          break;
        case 'missing_type_id':
          // Legacy: Meets all criteria but missing type/floorplan normalization (kept for backwards compatibility)
          conditions.push(sql`vehicles.is_active = true AND (vehicles.status = 'In Stock' OR vehicles.status IS NULL) AND array_length(vehicles.image_urls, 1) >= 2 AND vehicles.image_urls[1] IS NOT NULL AND vehicles.image_urls[1] != '' AND (COALESCE(vehicles.advertised_price::numeric, 0) > 0 OR COALESCE(vehicles.retail_price::numeric, 0) > 0) AND NOT (
            CASE 
              WHEN LOWER(vehicles.vertical) = 'rv' THEN vehicles.rv_type_id IS NOT NULL AND vehicles.rv_floorplan_id IS NOT NULL
              WHEN LOWER(vehicles.vertical) = 'boat' THEN vehicles.boat_type_id IS NOT NULL
              WHEN LOWER(vehicles.vertical) = 'auto' THEN vehicles.auto_type_id IS NOT NULL
              WHEN LOWER(vehicles.vertical) = 'cycle' THEN vehicles.cycle_type_id IS NOT NULL
              WHEN LOWER(vehicles.vertical) = 'atv' THEN vehicles.atv_type_id IS NOT NULL
              WHEN LOWER(vehicles.vertical) = 'snowmobile' THEN vehicles.snowmobile_type_id IS NOT NULL
              ELSE false
            END
          )`);
          break;
      }
    }

    // Get total count
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const total = countResult[0]?.count || 0;

    // Get vehicles with dealer info
    const results = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        condition: vehicles.condition,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        isActive: vehicles.isActive,
        status: vehicles.status,
        vertical: vehicles.vertical,
        imageUrls: vehicles.imageUrls,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(vehicles.updatedAt))
      .limit(limit)
      .offset(offset);

    // Get unique dealers for this filter (for dropdown)
    let uniqueDealers: { id: string; name: string }[] = [];
    if (notLiveReason) {
      const dealerResults = await db
        .selectDistinct({
          id: dealers.id,
          name: dealers.name,
        })
        .from(vehicles)
        .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(dealers.name)
        .limit(100);
      
      uniqueDealers = dealerResults.filter(d => d.id && d.name) as { id: string; name: string }[];
    }

    return NextResponse.json({
      vehicles: results,
      dealers: uniqueDealers,
      count: results.length,
      total,
      page: Math.floor(offset / limit) + 1,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Admin vehicles fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch vehicles" },
      { status: 500 }
    );
  }
}
