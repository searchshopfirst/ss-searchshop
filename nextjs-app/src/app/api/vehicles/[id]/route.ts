import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, gte, lte, ilike } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const vehicleId = id;

    const result = await db
      .select({
        id: vehicles.id,
        stockNumber: vehicles.stockNumber,
        vin: vehicles.vin,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        condition: vehicles.condition,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        mileage: vehicles.mileage,
        fuelType: vehicles.fuelType,
        transmission: vehicles.transmission,
        exteriorColor: vehicles.exteriorColor,
        interiorColor: vehicles.interiorColor,
        description: vehicles.description,
        imageUrls: vehicles.imageUrls,
        features: vehicles.features,
        vertical: vehicles.vertical,
        length: vehicles.length,
        sleeps: vehicles.sleeps,
        isActive: vehicles.isActive,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        dealerPhone: dealers.mainPhone,
        dealerEmail: dealers.mainEmail,
        dealerWebsite: dealers.website,
        dealerAddress: dealers.address,
        dealerCity: dealers.city,
        dealerState: dealers.state,
        dealerZip: dealers.zipcode,
        dealerLat: dealers.latitude,
        dealerLng: dealers.longitude,
        dealerLogoUrl: dealers.logoUrl,
        createdAt: vehicles.createdAt,
        updatedAt: vehicles.updatedAt,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(vehicles.id, vehicleId))
      .limit(1);

    if (result.length === 0) {
      return NextResponse.json(
        { error: "Vehicle not found" },
        { status: 404 }
      );
    }

    const response = NextResponse.json(result[0]);
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return response;
  } catch (error) {
    console.error("Get vehicle error:", error);
    return NextResponse.json(
      { error: "Failed to fetch vehicle" },
      { status: 500 }
    );
  }
}
