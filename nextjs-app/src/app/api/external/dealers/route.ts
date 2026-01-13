import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const apiKey = request.headers.get("x-api-key");
  
  if (!apiKey || apiKey !== process.env.CRM_API_KEY) {
    return NextResponse.json(
      { error: "Unauthorized. Provide a valid API key in the x-api-key header." }, 
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const offset = parseInt(searchParams.get("offset") || "0");
    const includeInventory = searchParams.get("includeInventory") !== "false";

    const activeDealers = await db
      .select({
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
        shopTypes: dealers.shopTypes,
        rating: dealers.rating,
        featured: dealers.featured,
      })
      .from(dealers)
      .where(eq(dealers.status, "active"))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealers)
      .where(eq(dealers.status, "active"));

    let dealersWithInventory = activeDealers;

    if (includeInventory && activeDealers.length > 0) {
      const dealerIds = activeDealers.map(d => d.id);
      
      const inventoryList = await db
        .select({
          id: vehicles.id,
          dealerId: vehicles.dealerId,
          vin: vehicles.vin,
          stockNumber: vehicles.stockNumber,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          trim: vehicles.trim,
          type: vehicles.type,
          vertical: vehicles.vertical,
          retailPrice: vehicles.retailPrice,
          advertisedPrice: vehicles.advertisedPrice,
          mileage: vehicles.mileage,
          condition: vehicles.condition,
          exteriorColor: vehicles.exteriorColor,
          interiorColor: vehicles.interiorColor,
          engine: vehicles.engine,
          transmission: vehicles.transmission,
          fuelType: vehicles.fuelType,
          driveTrain: vehicles.driveTrain,
          description: vehicles.description,
          features: vehicles.features,
          imageUrls: vehicles.imageUrls,
          location: vehicles.location,
          createdAt: vehicles.createdAt,
          updatedAt: vehicles.updatedAt,
        })
        .from(vehicles)
        .where(
          and(
            sql`${vehicles.dealerId} IN (${sql.join(dealerIds.map(id => sql`${id}`), sql`, `)})`,
            eq(vehicles.isActive, true),
            eq(vehicles.status, "in-stock")
          )
        );

      const inventoryByDealer = new Map<string, typeof inventoryList>();
      for (const vehicle of inventoryList) {
        if (!vehicle.dealerId) continue;
        if (!inventoryByDealer.has(vehicle.dealerId)) {
          inventoryByDealer.set(vehicle.dealerId, []);
        }
        inventoryByDealer.get(vehicle.dealerId)!.push(vehicle);
      }

      dealersWithInventory = activeDealers.map(dealer => ({
        ...dealer,
        inventory: inventoryByDealer.get(dealer.id) || [],
        inventoryCount: (inventoryByDealer.get(dealer.id) || []).length,
      }));
    }

    return NextResponse.json({
      success: true,
      dealers: dealersWithInventory,
      pagination: {
        total: totalResult?.count || 0,
        limit,
        offset,
        hasMore: offset + activeDealers.length < (totalResult?.count || 0),
      },
    });
  } catch (error) {
    console.error("External dealers API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch dealers" }, 
      { status: 500 }
    );
  }
}
