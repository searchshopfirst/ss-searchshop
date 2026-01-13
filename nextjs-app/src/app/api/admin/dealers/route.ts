import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { sql, eq, ilike, or, desc, and, asc } from "drizzle-orm";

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
    const q = searchParams.get("q") || searchParams.get("search");
    const status = searchParams.get("status");
    const state = searchParams.get("state");
    const withInventory = searchParams.get("withInventory") === "true";
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const offset = parseInt(searchParams.get("offset") || "0");
    const sortBy = searchParams.get("sortBy") || "name";

    const conditions: ReturnType<typeof eq>[] = [];

    if (status && status !== "all") {
      conditions.push(eq(dealers.status, status));
    }

    if (state) {
      conditions.push(eq(dealers.state, state.toUpperCase()));
    }

    if (q) {
      const searchTerm = `%${q}%`;
      conditions.push(
        or(
          ilike(dealers.name, searchTerm),
          ilike(dealers.city, searchTerm),
          ilike(dealers.state, searchTerm),
          ilike(dealers.address, searchTerm)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealers)
      .where(whereClause);

    const total = countResult[0]?.count || 0;

    // Get active count
    const activeCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealers)
      .where(eq(dealers.status, "active"));
    const activeCount = activeCountResult[0]?.count || 0;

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
      case "newest":
        orderBy = [desc(dealers.createdAt)];
        break;
      default:
        orderBy = [asc(dealers.name)];
    }

    const results = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        description: dealers.description,
        address: dealers.address,
        city: dealers.city,
        state: dealers.state,
        zipcode: dealers.zipcode,
        status: dealers.status,
        featured: dealers.featured,
        isVerified: dealers.isVerified,
        mainPhone: dealers.mainPhone,
        mainEmail: dealers.mainEmail,
        salesPhone: dealers.salesPhone,
        salesEmail: dealers.salesEmail,
        website: dealers.website,
        logoUrl: dealers.logoUrl,
        latitude: dealers.latitude,
        longitude: dealers.longitude,
        shopTypes: dealers.shopTypes,
        createdAt: dealers.createdAt,
        vehicleCount: sql<number>`(
          SELECT count(*)::int FROM vehicles 
          WHERE vehicles.dealer_id = ${dealers.id} 
          AND vehicles.is_active = true
        )`,
        activeVehicleCount: sql<number>`(
          SELECT count(*)::int FROM vehicles 
          WHERE vehicles.dealer_id = ${dealers.id} 
          AND vehicles.is_active = true 
          AND vehicles.status = 'In Stock'
        )`,
      })
      .from(dealers)
      .where(whereClause)
      .orderBy(...orderBy)
      .limit(limit)
      .offset(offset);

    // Map to include legacy field names for compatibility
    const dealersWithLegacyFields = results.map(d => ({
      ...d,
      phone: d.mainPhone,
      email: d.mainEmail,
    }));

    return NextResponse.json({
      dealers: dealersWithLegacyFields,
      count: results.length,
      total,
      activeCount,
      page: Math.floor(offset / limit) + 1,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Admin dealers fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dealers" },
      { status: 500 }
    );
  }
}
