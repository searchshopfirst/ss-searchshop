import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, collectionBoxes } from "@shared/schema";
import { eq, and, sql, gte, lte, inArray, or, isNull, ilike } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";
import { filterValidImages } from "@/lib/image-utils";

function parseSearchUrl(searchUrl: string): Record<string, any> {
  const filters: Record<string, any> = {};
  try {
    const url = new URL(searchUrl, "http://localhost");
    const params = url.searchParams;
    
    // Extract vertical from path (e.g., /rv/search -> rv)
    const pathMatch = url.pathname.match(/^\/(rv|boat|auto|cycle|atv|snowmobile)\//);
    if (pathMatch) {
      filters.vertical = pathMatch[1];
    }
    
    // Parse common search parameters
    if (params.get("minPrice")) filters.minPrice = parseInt(params.get("minPrice")!);
    if (params.get("maxPrice")) filters.maxPrice = parseInt(params.get("maxPrice")!);
    if (params.get("minYear")) filters.minYear = parseInt(params.get("minYear")!);
    if (params.get("maxYear")) filters.maxYear = parseInt(params.get("maxYear")!);
    if (params.get("make")) filters.make = params.get("make");
    if (params.get("model")) filters.model = params.get("model");
    if (params.get("type")) filters.type = params.get("type");
    if (params.get("condition")) filters.condition = params.get("condition");
    if (params.get("keyword")) filters.keyword = params.get("keyword");
    if (params.get("city")) filters.city = params.get("city");
    if (params.get("state")) filters.state = params.get("state");
    
    // Handle array parameters (comma-separated)
    if (params.get("types")) filters.types = params.get("types")!.split(",");
    if (params.get("makes")) filters.makes = params.get("makes")!.split(",");
    if (params.get("conditions")) filters.conditions = params.get("conditions")!.split(",");
  } catch (e) {
    console.error("Error parsing search URL:", e);
  }
  return filters;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "8");

    const cacheKey = `collection-box-vehicles:${id}:${limit}`;
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    const [box] = await db
      .select()
      .from(collectionBoxes)
      .where(eq(collectionBoxes.id, id))
      .limit(1);

    if (!box) {
      return NextResponse.json({ error: "Collection box not found" }, { status: 404 });
    }

    const conditions: any[] = [
      or(eq(vehicles.status, "In Stock"), isNull(vehicles.status)),
      eq(vehicles.isActive, true),
      sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
      sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`,
      or(
        sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
        sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
      ),
    ];

    // If searchUrl is provided, parse it and use those filters (overrides other filters)
    if (box.searchUrl) {
      const urlFilters = parseSearchUrl(box.searchUrl);
      
      if (urlFilters.vertical) {
        conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${urlFilters.vertical})`);
      }
      if (urlFilters.minPrice) {
        conditions.push(gte(vehicles.advertisedPrice, urlFilters.minPrice));
      }
      if (urlFilters.maxPrice) {
        conditions.push(lte(vehicles.advertisedPrice, urlFilters.maxPrice));
      }
      if (urlFilters.minYear) {
        conditions.push(gte(vehicles.year, urlFilters.minYear));
      }
      if (urlFilters.maxYear) {
        conditions.push(lte(vehicles.year, urlFilters.maxYear));
      }
      if (urlFilters.make) {
        conditions.push(ilike(vehicles.make, urlFilters.make));
      }
      if (urlFilters.model) {
        conditions.push(ilike(vehicles.model, `%${urlFilters.model}%`));
      }
      if (urlFilters.type) {
        conditions.push(ilike(vehicles.type, urlFilters.type));
      }
      if (urlFilters.condition) {
        conditions.push(ilike(vehicles.condition, urlFilters.condition));
      }
      if (urlFilters.keyword) {
        conditions.push(sql`(
          ${vehicles.title} ILIKE ${'%' + urlFilters.keyword + '%'} OR
          ${vehicles.make} ILIKE ${'%' + urlFilters.keyword + '%'} OR
          ${vehicles.model} ILIKE ${'%' + urlFilters.keyword + '%'}
        )`);
      }
      if (urlFilters.city) {
        conditions.push(ilike(vehicles.location, `${urlFilters.city}%`));
      }
      if (urlFilters.state) {
        conditions.push(ilike(vehicles.location, `%${urlFilters.state}`));
      }
      if (urlFilters.types?.length) {
        const typesLower = urlFilters.types.map((t: string) => t.toLowerCase());
        conditions.push(sql`LOWER(${vehicles.type}) = ANY(${sql.raw(`ARRAY[${typesLower.map((t: string) => `'${t}'`).join(',')}]`)})`);
      }
      if (urlFilters.makes?.length) {
        conditions.push(inArray(vehicles.make, urlFilters.makes));
      }
      if (urlFilters.conditions?.length) {
        conditions.push(inArray(vehicles.condition, urlFilters.conditions));
      }
    } else {
      // Use the stored vertical and filterCriteria fields
      if (box.vertical) {
        conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${box.vertical})`);
      }

      const filterCriteria = box.filterCriteria as any;
      if (filterCriteria) {
        if (filterCriteria.minPrice) {
          conditions.push(gte(vehicles.advertisedPrice, filterCriteria.minPrice));
        }
        if (filterCriteria.maxPrice) {
          conditions.push(lte(vehicles.advertisedPrice, filterCriteria.maxPrice));
        }
        if (filterCriteria.types?.length) {
          const typesLower = filterCriteria.types.map((t: string) => t.toLowerCase());
          conditions.push(sql`LOWER(${vehicles.type}) = ANY(${sql.raw(`ARRAY[${typesLower.map((t: string) => `'${t}'`).join(',')}]`)})`);
        }
        if (filterCriteria.makes?.length) {
          conditions.push(inArray(vehicles.make, filterCriteria.makes));
        }
        if (filterCriteria.conditions?.length) {
          conditions.push(inArray(vehicles.condition, filterCriteria.conditions));
        }
        if (filterCriteria.requireDiscount) {
          conditions.push(sql`${vehicles.retailPrice} IS NOT NULL`);
          conditions.push(sql`${vehicles.retailPrice}::numeric > 0`);
          conditions.push(sql`${vehicles.advertisedPrice} IS NOT NULL`);
          conditions.push(sql`${vehicles.advertisedPrice}::numeric > 0`);
          conditions.push(sql`${vehicles.advertisedPrice}::numeric < ${vehicles.retailPrice}::numeric`);
        }
      }
    }

    const results = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        mileage: vehicles.mileage,
        length: vehicles.length,
        floorplan: vehicles.floorplan,
        description: vehicles.description,
        location: vehicles.location,
        dealerId: vehicles.dealerId,
        imageUrls: vehicles.imageUrls,
        rawApiData: vehicles.rawApiData,
        vertical: vehicles.vertical,
        type: vehicles.type,
        condition: vehicles.condition,
        status: vehicles.status,
        featured: vehicles.featured,
      })
      .from(vehicles)
      .where(and(...conditions))
      .orderBy(sql`RANDOM()`)
      .limit(limit);

    // Use rawApiData.Images (original dealer order) when available, fall back to imageUrls
    // This ensures collection boxes show the same first image as vehicle detail pages
    const formattedResults = results.map(v => {
      const rawApiImages = v.rawApiData?.Images && Array.isArray(v.rawApiData.Images) 
        ? v.rawApiData.Images 
        : null;
      
      let finalImageUrls: string[];
      if (rawApiImages && rawApiImages.length > 0) {
        // Use raw API images - dealer order is authoritative
        finalImageUrls = filterValidImages(rawApiImages);
      } else {
        // Fall back to database imageUrls
        finalImageUrls = v.imageUrls ? filterValidImages(v.imageUrls) : [];
      }
      
      return {
        ...v,
        rawApiData: undefined, // Don't send raw data to client
        imageUrls: finalImageUrls,
        imageUrl: finalImageUrls[0] || "",
        dealer: "",
        dealerPhone: "",
        city: v.location?.split(",")[0]?.trim() || "",
        state: v.location?.split(",")[1]?.trim() || "",
      };
    });

    staticCache.set(cacheKey, formattedResults);
    
    const response = NextResponse.json(formattedResults);
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Error fetching collection box vehicles:", error);
    return NextResponse.json({ error: "Failed to fetch vehicles" }, { status: 500 });
  }
}
