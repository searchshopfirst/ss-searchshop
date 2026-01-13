import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, gte, lte, ilike, ne, type SQL } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "6"), 12);

    const vehicleResult = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (vehicleResult.length === 0) {
      return NextResponse.json(
        { error: "Vehicle not found" },
        { status: 404 }
      );
    }

    const vehicle = vehicleResult[0];

    const conditions: (SQL<unknown> | undefined)[] = [
      eq(vehicles.isActive, true),
      eq(vehicles.status, 'In Stock'),
      ne(vehicles.id, id),
      sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`,
    ];

    if (vehicle.vertical) {
      conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vehicle.vertical})`);
    }

    if (vehicle.make) {
      conditions.push(ilike(vehicles.make, vehicle.make));
    }

    const priceRange = vehicle.advertisedPrice ? vehicle.advertisedPrice * 0.3 : 10000;
    if (vehicle.advertisedPrice) {
      conditions.push(gte(vehicles.advertisedPrice, vehicle.advertisedPrice - priceRange));
      conditions.push(lte(vehicles.advertisedPrice, vehicle.advertisedPrice + priceRange));
    }

    const results = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        condition: vehicles.condition,
        advertisedPrice: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        vertical: vehicles.vertical,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        dealerCity: dealers.city,
        dealerState: dealers.state,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .orderBy(sql`RANDOM()`)
      .limit(limit);

    const response = NextResponse.json({
      vehicles: results,
      count: results.length,
    });
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return response;
  } catch (error) {
    console.error("Similar vehicles error:", error);
    return NextResponse.json(
      { error: "Failed to fetch similar vehicles" },
      { status: 500 }
    );
  }
}
