import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, desc, isNull, isNotNull } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 500);
    const offset = parseInt(searchParams.get("offset") || "0");
    const dealerName = searchParams.get("dealerName"); // Filter by API dealer name (from raw_api_data)
    const mappingStatus = searchParams.get("mappingStatus"); // mapped/unmapped/all
    const dealerId = searchParams.get("dealerId"); // Filter by internal dealer ID

    console.log("[pending-vehicles] Request params:", { dealerName, mappingStatus, dealerId, limit, offset });

    // Build base where conditions - only scraper vehicles
    const baseConditions: any[] = [sql`${vehicles.scraperName} IS NOT NULL`];
    
    // Add API dealer name filter if provided (matches raw_api_data->>'Dealer_Name')
    if (dealerName) {
      baseConditions.push(sql`${vehicles.rawApiData}->>'Dealer_Name' = ${dealerName}`);
      console.log("[pending-vehicles] Filtering by dealerName:", dealerName);
    }

    // Add mapping status filter
    if (mappingStatus === "mapped") {
      baseConditions.push(isNotNull(vehicles.dealerId));
    } else if (mappingStatus === "unmapped") {
      baseConditions.push(isNull(vehicles.dealerId));
    }

    // Add internal dealer ID filter (for mapped vehicles)
    if (dealerId) {
      baseConditions.push(eq(vehicles.dealerId, dealerId));
    }

    // Count total matching vehicles
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...baseConditions));

    // Count mapped vs unmapped (without mappingStatus filter to show both counts)
    const baseWithoutMapping = [sql`${vehicles.scraperName} IS NOT NULL`];
    if (dealerName) {
      baseWithoutMapping.push(sql`${vehicles.rawApiData}->>'Dealer_Name' = ${dealerName}`);
    }

    const [mappedCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...baseWithoutMapping, isNotNull(vehicles.dealerId)));

    const [unmappedCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...baseWithoutMapping, isNull(vehicles.dealerId)));

    // Get dealers with mapped vehicle counts for the dropdown
    const dealersWithMapped = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        vehicleCount: sql<number>`count(${vehicles.id})::int`,
      })
      .from(dealers)
      .innerJoin(vehicles, eq(vehicles.dealerId, dealers.id))
      .where(sql`${vehicles.scraperName} IS NOT NULL`)
      .groupBy(dealers.id, dealers.name)
      .orderBy(desc(sql`count(${vehicles.id})`))
      .limit(100);

    // Get vehicles with dealer name from join
    const scraperVehicles = await db
      .select({
        id: vehicles.id,
        stockNumber: vehicles.stockNumber,
        vin: vehicles.vin,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        type: vehicles.type,
        condition: vehicles.condition,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        vertical: vehicles.vertical,
        imageUrls: vehicles.imageUrls,
        status: vehicles.status,
        isActive: vehicles.isActive,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        scraperName: vehicles.scraperName,
        rawApiData: vehicles.rawApiData,
        createdAt: vehicles.createdAt,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...baseConditions))
      .orderBy(desc(vehicles.createdAt))
      .limit(limit)
      .offset(offset);

    // Format response with API dealer name fallback
    const formattedVehicles = scraperVehicles.map(v => ({
      ...v,
      dealerName: v.dealerName || (v.rawApiData as any)?.Dealer_Name || "Scraper Imports (Unmapped)",
      title: `${v.year || ''} ${v.make || ''} ${v.model || ''}`.trim() || "Unknown Vehicle",
    }));

    console.log("[pending-vehicles] Returning", formattedVehicles.length, "vehicles, total:", countResult?.count);

    return NextResponse.json({
      vehicles: formattedVehicles,
      count: formattedVehicles.length,
      total: countResult?.count || 0,
      mappedCount: mappedCount?.count || 0,
      unmappedCount: unmappedCount?.count || 0,
      dealersWithMapped,
    });
  } catch (error) {
    console.error("Get pending vehicles error:", error);
    return NextResponse.json({ vehicles: [], count: 0, total: 0, mappedCount: 0, unmappedCount: 0, dealersWithMapped: [] });
  }
}
