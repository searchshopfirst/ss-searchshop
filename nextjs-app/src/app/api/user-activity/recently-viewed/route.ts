import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { userVehicleViews, vehicles, dealers } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "20");

    const recentViews = await db
      .select({
        id: userVehicleViews.id,
        vehicleId: userVehicleViews.vehicleId,
        viewedAt: userVehicleViews.viewedAt,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        price: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        status: vehicles.status,
        condition: vehicles.condition,
        vertical: vehicles.vertical,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        city: dealers.city,
        state: dealers.state,
        dealerLat: dealers.latitude,
        dealerLon: dealers.longitude,
        type: vehicles.type,
        length: vehicles.length,
        sleeps: vehicles.sleeps,
        floorplan: vehicles.floorplan,
      })
      .from(userVehicleViews)
      .innerJoin(vehicles, eq(userVehicleViews.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(
        and(
          eq(userVehicleViews.userId, session.user.id),
          sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`
        )
      )
      .orderBy(desc(userVehicleViews.viewedAt))
      .limit(limit);

    const formattedViews = recentViews.map(view => ({
      id: view.vehicleId,
      year: view.year,
      make: view.make,
      model: view.model,
      price: view.price ? Number(view.price) : 0,
      mileage: view.mileage,
      imageUrls: view.imageUrls,
      imageUrl: view.imageUrls?.[0] || '',
      city: view.city,
      state: view.state,
      condition: view.condition,
      vertical: view.vertical,
      dealerId: view.dealerId,
      dealerName: view.dealerName,
      dealerLat: view.dealerLat,
      dealerLon: view.dealerLon,
      type: view.type,
      length: view.length,
      sleeps: view.sleeps,
      floorplan: view.floorplan,
      viewedAt: view.viewedAt?.toISOString(),
      status: view.status,
    }));

    return NextResponse.json(formattedViews);
  } catch (error) {
    console.error("Error fetching recently viewed:", error);
    return NextResponse.json({ error: "Failed to fetch recently viewed" }, { status: 500 });
  }
}
