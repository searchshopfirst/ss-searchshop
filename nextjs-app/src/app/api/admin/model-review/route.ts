import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, rvMakes, rvModels, rvTypes, rvFloorplans } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const shopType = searchParams.get("shopType") || undefined;
    const search = searchParams.get("search") || undefined;
    const limit = parseInt(searchParams.get("limit") || "25");
    const offset = parseInt(searchParams.get("offset") || "0");

    const searchCondition = search 
      ? sql`AND (LOWER(make) LIKE ${`%${search.toLowerCase()}%`} OR LOWER(model) LIKE ${`%${search.toLowerCase()}%`} OR LOWER(type) LIKE ${`%${search.toLowerCase()}%`})`
      : sql``;

    const shopCondition = shopType && shopType !== "all"
      ? sql`AND LOWER(vertical) = LOWER(${shopType})`
      : sql``;

    const countResult = await db.execute<{ total: string }>(
      sql`
        SELECT COUNT(*) as total FROM (
          SELECT DISTINCT make, model
          FROM vehicles
          WHERE status IN ('In Stock', 'Sold')
            AND is_active = true
            AND make IS NOT NULL AND make != ''
            AND model IS NOT NULL AND model != ''
            ${shopCondition}
            ${searchCondition}
        ) subq
      `
    );
    
    const total = parseInt(String(countResult.rows[0]?.total || '0'));

    const groupedVehicles = await db.execute<{
      make: string;
      model: string;
      type: string | null;
      vertical: string | null;
      rv_type_id: string | null;
      rv_make_id: string | null;
      rv_model_id: string | null;
      years: number[];
      floorplan_ids: string[];
      count: number;
      avg_price: string | null;
      min_price: string | null;
      max_price: string | null;
      min_year: number;
      max_year: number;
      new_count: number;
      used_count: number;
      avg_mileage: string | null;
      min_mileage: number | null;
      max_mileage: number | null;
      avg_length: string | null;
      sleeps_min: number | null;
      sleeps_max: number | null;
      total_views: number;
      total_saves: number;
      with_images: number;
      with_vin: number;
    }>(
      sql`
        SELECT 
          make,
          model,
          MAX(type) as type,
          MAX(vertical) as vertical,
          MAX(rv_type_id) as rv_type_id,
          MAX(rv_make_id) as rv_make_id,
          MAX(rv_model_id) as rv_model_id,
          array_agg(DISTINCT year ORDER BY year DESC) as years,
          array_agg(DISTINCT rv_floorplan_id) FILTER (WHERE rv_floorplan_id IS NOT NULL) as floorplan_ids,
          count(*)::int as count,
          avg(CASE WHEN advertised_price::numeric > 0 THEN advertised_price::numeric ELSE NULL END) as avg_price,
          min(CASE WHEN advertised_price::numeric > 0 THEN advertised_price::numeric ELSE NULL END) as min_price,
          max(CASE WHEN advertised_price::numeric > 0 THEN advertised_price::numeric ELSE NULL END) as max_price,
          min(year) as min_year,
          max(year) as max_year,
          count(*) FILTER (WHERE LOWER(condition) = 'new')::int as new_count,
          count(*) FILTER (WHERE LOWER(condition) = 'used')::int as used_count,
          avg(CASE WHEN mileage::numeric > 0 THEN mileage::numeric ELSE NULL END) as avg_mileage,
          min(CASE WHEN mileage::numeric > 0 THEN mileage::numeric ELSE NULL END) as min_mileage,
          max(CASE WHEN mileage::numeric > 0 THEN mileage::numeric ELSE NULL END) as max_mileage,
          avg(CASE WHEN length::numeric > 0 THEN length::numeric ELSE NULL END) as avg_length,
          min(CASE WHEN sleeps::int > 0 THEN sleeps::int ELSE NULL END) as sleeps_min,
          max(CASE WHEN sleeps::int > 0 THEN sleeps::int ELSE NULL END) as sleeps_max,
          sum(COALESCE(views, 0))::int as total_views,
          sum(COALESCE(saves, 0))::int as total_saves,
          count(*) FILTER (WHERE image_urls IS NOT NULL AND array_length(image_urls, 1) > 0)::int as with_images,
          count(*) FILTER (WHERE vin IS NOT NULL AND vin != '')::int as with_vin
        FROM vehicles
        WHERE status IN ('In Stock', 'Sold')
          AND is_active = true
          AND make IS NOT NULL AND make != ''
          AND model IS NOT NULL AND model != ''
          ${shopCondition}
          ${searchCondition}
        GROUP BY make, model
        ORDER BY count DESC, make, model
        LIMIT ${limit} OFFSET ${offset}
      `
    );

    const sortedVehicles = groupedVehicles.rows;

    const result = await Promise.all(
      sortedVehicles.map(async (group) => {
        let normalizedMake = null;
        let normalizedModel = null;
        let normalizedType = null;
        let floorplanNames: string[] = [];

        if (group.rv_make_id) {
          try {
            const make = await db
              .select({ displayName: rvMakes.displayName })
              .from(rvMakes)
              .where(eq(rvMakes.id, group.rv_make_id))
              .limit(1);
            normalizedMake = make[0]?.displayName || null;
          } catch {}
        }

        if (group.rv_model_id) {
          try {
            const model = await db
              .select({ displayName: rvModels.displayName })
              .from(rvModels)
              .where(eq(rvModels.id, group.rv_model_id))
              .limit(1);
            normalizedModel = model[0]?.displayName || null;
          } catch {}
        }

        if (group.rv_type_id) {
          try {
            const type = await db
              .select({ displayName: rvTypes.displayName })
              .from(rvTypes)
              .where(eq(rvTypes.id, group.rv_type_id))
              .limit(1);
            normalizedType = type[0]?.displayName || null;
          } catch {}
        }

        if (group.floorplan_ids && group.floorplan_ids.length > 0) {
          try {
            const floorplans = await db
              .select({ name: rvFloorplans.name })
              .from(rvFloorplans)
              .where(sql`${rvFloorplans.id} = ANY(${group.floorplan_ids})`);
            floorplanNames = floorplans.map(f => f.name).filter(Boolean) as string[];
          } catch {}
        }

        return {
          make: group.make,
          model: group.model,
          type: group.type || 'Unknown',
          vertical: group.vertical || 'rv',
          normalizedMake,
          normalizedModel,
          normalizedType,
          years: group.years || [],
          floorplans: floorplanNames,
          count: group.count,
          avgPrice: group.avg_price ? Math.round(parseFloat(group.avg_price)) : null,
          minPrice: group.min_price ? Math.round(parseFloat(group.min_price)) : null,
          maxPrice: group.max_price ? Math.round(parseFloat(group.max_price)) : null,
          yearRange: `${group.min_year || 'N/A'} - ${group.max_year || 'N/A'}`,
          newCount: group.new_count || 0,
          usedCount: group.used_count || 0,
          avgMileage: group.avg_mileage ? Math.round(parseFloat(group.avg_mileage)) : null,
          mileageRange: group.min_mileage && group.max_mileage 
            ? `${group.min_mileage.toLocaleString()} - ${group.max_mileage.toLocaleString()}`
            : null,
          avgLength: group.avg_length ? Math.round(parseFloat(group.avg_length)) : null,
          sleepsRange: group.sleeps_min && group.sleeps_max
            ? `${group.sleeps_min} - ${group.sleeps_max}`
            : null,
          totalViews: group.total_views || 0,
          totalSaves: group.total_saves || 0,
          withImages: group.with_images || 0,
          withVin: group.with_vin || 0,
        };
      })
    );

    return NextResponse.json({
      groups: result,
      total,
      limit,
      offset,
      hasMore: offset + result.length < total,
    });
  } catch (error) {
    console.error("Model review fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch model review data" }, { status: 500 });
  }
}
