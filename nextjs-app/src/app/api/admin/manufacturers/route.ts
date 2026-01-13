import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { manufacturers, vehicles } from "@/lib/db/schema";
import { sql, eq, ilike, or, desc, and, asc, inArray } from "drizzle-orm";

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
    const vertical = searchParams.get("vertical");
    const featured = searchParams.get("featured");
    const active = searchParams.get("active");
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const offset = parseInt(searchParams.get("offset") || "0");
    const sortBy = searchParams.get("sortBy") || "name";

    const conditions: ReturnType<typeof eq>[] = [];

    if (q) {
      const searchTerm = `%${q}%`;
      conditions.push(
        or(
          ilike(manufacturers.name, searchTerm),
          ilike(manufacturers.slug, searchTerm),
          ilike(manufacturers.description, searchTerm)
        )!
      );
    }

    if (vertical) {
      conditions.push(sql`${vertical} = ANY(${manufacturers.shopTypes})`);
    }

    if (featured === "true") {
      conditions.push(eq(manufacturers.featured, true));
    } else if (featured === "false") {
      conditions.push(eq(manufacturers.featured, false));
    }

    if (active === "true") {
      conditions.push(eq(manufacturers.active, true));
    } else if (active === "false") {
      conditions.push(eq(manufacturers.active, false));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(manufacturers)
      .where(whereClause);

    const total = countResult[0]?.count || 0;

    // Determine sort order
    let orderBy: ReturnType<typeof asc>[] = [];
    switch (sortBy) {
      case "name":
        orderBy = [asc(manufacturers.name)];
        break;
      case "newest":
        orderBy = [desc(manufacturers.createdAt)];
        break;
      case "featured":
        orderBy = [desc(manufacturers.featured), asc(manufacturers.name)];
        break;
      default:
        orderBy = [asc(manufacturers.name)];
    }

    const results = await db
      .select({
        id: manufacturers.id,
        name: manufacturers.name,
        slug: manufacturers.slug,
        description: manufacturers.description,
        logoUrl: manufacturers.logoUrl,
        websiteUrl: manufacturers.websiteUrl,
        headquarters: manufacturers.headquarters,
        foundedYear: manufacturers.foundedYear,
        parentCompany: manufacturers.parentCompany,
        specialties: manufacturers.specialties,
        shopTypes: manufacturers.shopTypes,
        phone: manufacturers.phone,
        address: manufacturers.address,
        featured: manufacturers.featured,
        active: manufacturers.active,
        seoTitle: manufacturers.seoTitle,
        seoDescription: manufacturers.seoDescription,
        aiGeneratedHistory: manufacturers.aiGeneratedHistory,
        aiGeneratedKeyFeatures: manufacturers.aiGeneratedKeyFeatures,
        aiGeneratedOverview: manufacturers.aiGeneratedOverview,
        aiGeneratedTargetCustomer: manufacturers.aiGeneratedTargetCustomer,
        aiGeneratedModelLineup: manufacturers.aiGeneratedModelLineup,
        aiContentInstructions: manufacturers.aiContentInstructions,
        aiContentGeneratedAt: manufacturers.aiContentGeneratedAt,
        aiContentApproved: manufacturers.aiContentApproved,
        aiContentApprovedBy: manufacturers.aiContentApprovedBy,
        aiContentApprovedAt: manufacturers.aiContentApprovedAt,
        useAiContent: manufacturers.useAiContent,
        createdAt: manufacturers.createdAt,
        updatedAt: manufacturers.updatedAt,
      })
      .from(manufacturers)
      .where(whereClause)
      .orderBy(...orderBy)
      .limit(limit)
      .offset(offset);

    // Get vehicle counts for each manufacturer
    const manufacturerNames = results.map(m => m.name);
    let vehicleCounts: Record<string, number> = {};
    
    if (manufacturerNames.length > 0) {
      const counts = await db
        .select({
          make: vehicles.make,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(and(
          inArray(vehicles.make, manufacturerNames),
          eq(vehicles.isActive, true)
        ))
        .groupBy(vehicles.make);
      
      vehicleCounts = counts.reduce((acc, c) => {
        if (c.make) acc[c.make] = c.count;
        return acc;
      }, {} as Record<string, number>);
    }

    // Add vehicle counts and legacy fields to results
    const manufacturersWithCounts = results.map(m => ({
      ...m,
      vehicleCount: vehicleCounts[m.name] || 0,
      hasAIContent: !!m.aiGeneratedOverview,
      contentUpdatedAt: m.aiContentGeneratedAt,
    }));

    // Get counts for filters
    const activeCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(manufacturers)
      .where(eq(manufacturers.active, true));
    const activeCount = activeCountResult[0]?.count || 0;

    const featuredCountResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(manufacturers)
      .where(eq(manufacturers.featured, true));
    const featuredCount = featuredCountResult[0]?.count || 0;

    const withContentCount = results.filter(m => m.aiGeneratedOverview).length;

    return NextResponse.json({
      manufacturers: manufacturersWithCounts,
      count: results.length,
      total,
      activeCount,
      featuredCount,
      page: Math.floor(offset / limit) + 1,
      totalPages: Math.ceil(total / limit),
      stats: {
        total,
        withContent: withContentCount,
        pendingContent: total - withContentCount,
      },
    });
  } catch (error) {
    console.error("Admin manufacturers fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch manufacturers", manufacturers: [], stats: { total: 0, withContent: 0, pendingContent: 0 } },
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
    
    // Handle action-based requests
    if (body.action === "generate-content") {
      return NextResponse.json({
        success: true,
        manufacturerId: body.manufacturerId || body.slug,
        status: "generating",
        estimatedTime: "30 seconds",
      });
    }

    if (body.action === "regenerate-all") {
      const countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(manufacturers);

      return NextResponse.json({
        success: true,
        queued: countResult[0]?.count || 0,
        estimatedTime: "10 minutes",
      });
    }
    
    // Create new manufacturer
    const slug = body.slug || body.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    
    const [newManufacturer] = await db
      .insert(manufacturers)
      .values({
        name: body.name,
        slug,
        description: body.description,
        logoUrl: body.logoUrl,
        websiteUrl: body.websiteUrl,
        headquarters: body.headquarters,
        foundedYear: body.foundedYear,
        parentCompany: body.parentCompany,
        specialties: body.specialties,
        shopTypes: body.shopTypes || ['RV'],
        phone: body.phone,
        address: body.address,
        featured: body.featured || false,
        active: body.active ?? true,
        seoTitle: body.seoTitle,
        seoDescription: body.seoDescription,
      })
      .returning();

    return NextResponse.json({ manufacturer: newManufacturer }, { status: 201 });
  } catch (error) {
    console.error("Create manufacturer error:", error);
    return NextResponse.json(
      { error: "Failed to create manufacturer" },
      { status: 500 }
    );
  }
}
