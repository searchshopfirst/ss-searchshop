import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { manufacturers, vehicles } from "@/lib/db/schema";
import { sql, and, eq, ilike, inArray, desc, asc } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const vertical = searchParams.get("vertical");
    const featured = searchParams.get("featured");
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 200);
    const offset = parseInt(searchParams.get("offset") || "0");

    // Build conditions for active manufacturers
    const conditions: ReturnType<typeof eq>[] = [
      eq(manufacturers.active, true)
    ];

    if (vertical) {
      conditions.push(sql`${vertical} = ANY(${manufacturers.shopTypes})`);
    }

    if (featured === "true") {
      conditions.push(eq(manufacturers.featured, true));
    }

    const whereClause = and(...conditions);

    // Get manufacturers from the real table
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
        specialties: manufacturers.specialties,
        shopTypes: manufacturers.shopTypes,
        featured: manufacturers.featured,
        active: manufacturers.active,
        aiGeneratedOverview: manufacturers.aiGeneratedOverview,
        aiGeneratedHistory: manufacturers.aiGeneratedHistory,
        aiGeneratedKeyFeatures: manufacturers.aiGeneratedKeyFeatures,
        aiGeneratedTargetCustomer: manufacturers.aiGeneratedTargetCustomer,
        aiGeneratedModelLineup: manufacturers.aiGeneratedModelLineup,
        useAiContent: manufacturers.useAiContent,
        aiContentApproved: manufacturers.aiContentApproved,
      })
      .from(manufacturers)
      .where(whereClause)
      .orderBy(desc(manufacturers.featured), asc(manufacturers.name))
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
          eq(vehicles.isActive, true),
          eq(vehicles.status, 'In Stock')
        ))
        .groupBy(vehicles.make);
      
      vehicleCounts = counts.reduce((acc, c) => {
        if (c.make) acc[c.make] = c.count;
        return acc;
      }, {} as Record<string, number>);
    }

    // Add vehicle counts to results
    const manufacturersWithCounts = results.map(m => ({
      ...m,
      vehicleCount: vehicleCounts[m.name] || 0,
    }));

    // Get total count
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(manufacturers)
      .where(whereClause);

    const total = countResult[0]?.count || 0;

    // Return array directly for legacy component compatibility
    // The query expects Manufacturer[] directly
    return NextResponse.json(manufacturersWithCounts);
  } catch (error) {
    console.error("Manufacturers fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch manufacturers", manufacturers: [] }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    // Generate slug from name if not provided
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
    return NextResponse.json({ error: "Failed to create manufacturer" }, { status: 500 });
  }
}
