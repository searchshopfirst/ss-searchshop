import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { eq, sql, ilike, and, desc, asc, or } from "drizzle-orm";
import { mediumCache, getCacheKeyFromParams } from "@/lib/api-cache";
import { auth } from "@/lib/auth/config";
import { sanitizeSearchQuery, validateStateCode, validateVertical } from "@/lib/utils/input-validation";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    
    const rawState = searchParams.get("state");
    const city = searchParams.get("city");
    const rawQ = searchParams.get("q") || searchParams.get("search"); // Support both q and search params
    
    // Sanitize and validate inputs
    const state = validateStateCode(rawState);
    const q = sanitizeSearchQuery(rawQ, 100);
    const vertical = searchParams.get("vertical");
    const shopType = searchParams.get("shopType"); // Filter by specific shop type (RV, Boat, Auto, etc.)
    const includeInventoryCount = searchParams.get("includeInventoryCount") === "true";
    const statusFilter = searchParams.get("status");
    const withInventory = searchParams.get("withInventory") === "true";
    const withoutInventory = searchParams.get("withoutInventory") === "true";
    
    // Location-based distance calculation
    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");
    const userLat = lat ? parseFloat(lat) : null;
    const userLng = lng ? parseFloat(lng) : null;
    
    // Admin mode detection - when pagination params are used with high limits
    const limitParam = searchParams.get("limit");
    const isAdminRequest = limitParam && parseInt(limitParam) >= 100;
    
    // Cache public requests only (non-admin, no status filter)
    const shouldCache = !isAdminRequest && !statusFilter;
    const cacheKey = shouldCache ? getCacheKeyFromParams('dealers', searchParams) : null;
    
    if (cacheKey) {
      const cached = mediumCache.get(cacheKey);
      if (cached) {
        const response = NextResponse.json(cached);
        response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
        response.headers.set('X-Cache', 'HIT');
        return response;
      }
    }
    const maxLimit = isAdminRequest ? 1000 : 100;
    
    const limit = Math.min(parseInt(limitParam || "50"), maxLimit);
    const offset = parseInt(searchParams.get("offset") || "0");
    const sortBy = searchParams.get("sortBy") || "name";

    const conditions: ReturnType<typeof eq>[] = [];

    // For admin requests or when specific status filter is provided, allow filtering
    // For public requests, only show active dealers
    if (statusFilter) {
      conditions.push(eq(dealers.status, statusFilter));
    } else if (!isAdminRequest) {
      conditions.push(eq(dealers.status, "active"));
    }

    // State filter (already validated and uppercase)
    if (state) {
      conditions.push(eq(dealers.state, state));
    }

    // City filter
    if (city) {
      conditions.push(ilike(dealers.city, city));
    }

    // Search query
    if (q) {
      const searchTerm = `%${q}%`;
      conditions.push(
        or(
          ilike(dealers.name, searchTerm),
          ilike(dealers.city, searchTerm),
          ilike(dealers.address, searchTerm)
        )!
      );
    }

    // Server-side filter for dealers with inventory (more efficient than client-side)
    // Uses EXISTS which is much faster than counting all inventory
    // Note: We check for ANY vehicles linked to dealer (not just active/in-stock) to match stats endpoint logic
    if (withInventory) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM ${vehicles} 
          WHERE ${vehicles.dealerId} = ${dealers.id} 
          LIMIT 1
        )`
      );
    }

    // Server-side filter for dealers WITHOUT inventory
    // Uses NOT EXISTS to find dealers with no vehicles linked
    if (withoutInventory) {
      conditions.push(
        sql`NOT EXISTS (
          SELECT 1 FROM ${vehicles} 
          WHERE ${vehicles.dealerId} = ${dealers.id} 
          LIMIT 1
        )`
      );
    }

    // Featured filter
    const featuredParam = searchParams.get("featured");
    if (featuredParam === "true") {
      conditions.push(eq(dealers.featured, true));
    } else if (featuredParam === "false") {
      conditions.push(sql`(${dealers.featured} = false OR ${dealers.featured} IS NULL)`);
    }

    // Filter by shopType - dealers assigned to this vertical
    // shopTypes is a text array, so we check if the requested shopType is in the array
    if (shopType) {
      conditions.push(
        sql`${dealers.shopTypes} @> ARRAY[${shopType}]::text[]`
      );
    }

    // Get total count
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealers)
      .where(whereClause);

    const total = countResult[0]?.count || 0;

    // Determine sort order
    let orderBy: ReturnType<typeof asc>[] = [];
    switch (sortBy) {
      case "name":
        orderBy = [asc(dealers.name)];
        break;
      case "city":
        orderBy = [asc(dealers.city)];
        break;
      case "state":
        orderBy = [asc(dealers.state)];
        break;
      default:
        orderBy = [asc(dealers.name)];
    }

    // Get dealers - only include inventory count if specifically requested
    // The inventory count subquery is expensive and can cause timeouts
    const selectFields: Record<string, any> = {
      id: dealers.id,
      name: dealers.name,
      address: dealers.address,
      city: dealers.city,
      state: dealers.state,
      zipcode: dealers.zipcode,
      phone: dealers.mainPhone,
      email: dealers.mainEmail,
      website: dealers.website,
      logoUrl: dealers.logoUrl,
      latitude: dealers.latitude,
      longitude: dealers.longitude,
      description: dealers.description,
      status: dealers.status,
      shopTypes: dealers.shopTypes,
      featured: dealers.featured,
      rating: dealers.rating,
    };
    
    // Only add inventory count when explicitly requested (expensive operation)
    if (includeInventoryCount) {
      selectFields.inventoryCount = sql<number>`(
        SELECT COUNT(*)::int FROM ${vehicles} 
        WHERE ${vehicles.dealerId} = ${dealers.id} 
        AND ${vehicles.isActive} = true
        AND ${vehicles.status} = 'in-stock'
      )`;
    }
    
    // Add distance calculation when user lat/lng provided (Haversine formula)
    if (userLat !== null && userLng !== null) {
      selectFields.distance = sql<number>`
        CASE 
          WHEN ${dealers.latitude} IS NOT NULL AND ${dealers.longitude} IS NOT NULL THEN
            3959 * acos(
              cos(radians(${userLat})) * cos(radians(${dealers.latitude}::numeric)) *
              cos(radians(${dealers.longitude}::numeric) - radians(${userLng})) +
              sin(radians(${userLat})) * sin(radians(${dealers.latitude}::numeric))
            )
          ELSE NULL
        END
      `;
    }
    
    // When user location provided, sort by distance instead
    if (userLat !== null && userLng !== null) {
      orderBy = [sql`
        CASE 
          WHEN ${dealers.latitude} IS NOT NULL AND ${dealers.longitude} IS NOT NULL THEN
            3959 * acos(
              cos(radians(${userLat})) * cos(radians(${dealers.latitude}::numeric)) *
              cos(radians(${dealers.longitude}::numeric) - radians(${userLng})) +
              sin(radians(${userLat})) * sin(radians(${dealers.latitude}::numeric))
            )
          ELSE NULL
        END ASC NULLS LAST
      `];
    }
    
    // Add radius filtering when both location and radius are provided
    const radiusParam = searchParams.get("radius");
    if (userLat !== null && userLng !== null && radiusParam) {
      const radiusMiles = parseFloat(radiusParam);
      if (!isNaN(radiusMiles) && radiusMiles > 0) {
        conditions.push(
          sql`${dealers.latitude} IS NOT NULL AND ${dealers.longitude} IS NOT NULL AND
            3959 * acos(
              cos(radians(${userLat})) * cos(radians(${dealers.latitude}::numeric)) *
              cos(radians(${dealers.longitude}::numeric) - radians(${userLng})) +
              sin(radians(${userLat})) * sin(radians(${dealers.latitude}::numeric))
            ) <= ${radiusMiles}`
        );
      }
    }
    
    // Rebuild whereClause with new radius condition
    const finalWhereClause = conditions.length > 0 ? and(...conditions) : undefined;
    
    const results = await db
      .select(selectFields)
      .from(dealers)
      .where(finalWhereClause)
      .orderBy(...orderBy)
      .limit(limit)
      .offset(offset);
    
    // Note: withInventory filtering is done client-side in Admin.tsx
    // since it needs the inventoryCount from the subquery
    let filteredResults = results;

    // Recalculate total with radius filter applied
    const finalCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealers)
      .where(finalWhereClause);
    const finalTotal = finalCountResult[0]?.count || 0;

    // Get active count for admin requests
    let activeCount = finalTotal;
    if (isAdminRequest) {
      const activeCountResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(dealers)
        .where(eq(dealers.status, "active"));
      activeCount = activeCountResult[0]?.count || 0;
    }

    const data = {
      dealers: filteredResults,
      count: filteredResults.length,
      total: finalTotal,
      activeCount,
      page: Math.floor(offset / limit) + 1,
      totalPages: Math.ceil(finalTotal / limit),
    };
    
    if (cacheKey) {
      mediumCache.set(cacheKey, data);
    }

    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Dealers fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dealers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    
    // Validate required fields
    const requiredFields = ['name', 'address', 'city', 'state', 'zipcode'];
    for (const field of requiredFields) {
      if (!body[field]) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    // Check for duplicate by website if provided
    if (body.website) {
      const existingByWebsite = await db
        .select({ id: dealers.id, name: dealers.name, city: dealers.city, state: dealers.state })
        .from(dealers)
        .where(ilike(dealers.website, `%${body.website.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}%`))
        .limit(1);

      if (existingByWebsite.length > 0) {
        return NextResponse.json(
          { 
            error: "Dealer with this website already exists",
            existingDealer: existingByWebsite[0]
          },
          { status: 409 }
        );
      }
    }

    // Create the dealer
    const phoneValue = body.mainPhone || body.phone || "";
    const newDealer = await db
      .insert(dealers)
      .values({
        name: body.name,
        description: body.description || null,
        phone: phoneValue,
        email: body.mainEmail || body.email || "",
        address: body.address,
        city: body.city,
        state: body.state.toUpperCase(),
        zipcode: body.zipcode,
        mainPhone: phoneValue || null,
        mainEmail: body.mainEmail || body.email || null,
        salesPhone: body.salesPhone || null,
        salesEmail: body.salesEmail || null,
        servicePhone: body.servicePhone || null,
        serviceEmail: body.serviceEmail || null,
        partsPhone: body.partsPhone || null,
        partsEmail: body.partsEmail || null,
        customerServicePhone: body.customerServicePhone || null,
        customerServiceEmail: body.customerServiceEmail || null,
        website: body.website || null,
        logoUrl: body.logoUrl || null,
        latitude: body.latitude || null,
        longitude: body.longitude || null,
        shopTypes: body.shopTypes || ['RV'],
        status: body.status || 'active',
        operatingHours: body.operatingHours || null,
        reviewUrlGoogle: body.reviewUrlGoogle || null,
        reviewUrlYelp: body.reviewUrlYelp || null,
        reviewUrlFacebook: body.reviewUrlFacebook || null,
        reviewUrlBbb: body.reviewUrlBbb || null,
        reviewUrlTrustpilot: body.reviewUrlTrustpilot || null,
        reviewUrlDealerrater: body.reviewUrlDealerrater || null,
        reviewUrlEdmunds: body.reviewUrlEdmunds || null,
        reviewUrlYellowpages: body.reviewUrlYellowpages || null,
      })
      .returning();

    // Invalidate dealer caches
    mediumCache.flushAll();

    return NextResponse.json({
      success: true,
      dealer: newDealer[0],
    });
  } catch (error) {
    console.error("Create dealer error:", error);
    return NextResponse.json(
      { error: "Failed to create dealer" },
      { status: 500 }
    );
  }
}
