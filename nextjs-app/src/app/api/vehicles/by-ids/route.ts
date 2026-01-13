import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, type Vehicle } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";

function transformVehicle(v: Vehicle) {
  return {
    id: v.id,
    title: v.title,
    year: v.year,
    make: v.make,
    model: v.model,
    price: v.advertisedPrice ?? v.price ?? 0,
    advertisedPrice: v.advertisedPrice,
    mileage: v.mileage,
    imageUrls: v.imageUrls || [],
    imageUrl: v.imageUrls?.[0] || '',
    city: v.city,
    state: v.state,
    condition: v.condition,
    vertical: v.vertical,
    dealerId: v.dealerId,
    dealerName: v.dealerName,
    type: v.type,
    status: v.status,
    length: v.length,
    floorplan: v.floorplan,
    createdAt: v.createdAt,
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const idsParam = url.searchParams.get("ids");

    if (!idsParam) {
      return NextResponse.json({ error: "ids parameter required" }, { status: 400 });
    }

    const ids = idsParam.split(",").filter(id => id.trim());

    if (ids.length === 0) {
      return NextResponse.json({ vehicles: [] });
    }

    const result = await db
      .select()
      .from(vehicles)
      .where(inArray(vehicles.id, ids));

    const transformedVehicles = result.map(transformVehicle);

    return NextResponse.json({ vehicles: transformedVehicles });
  } catch (error) {
    console.error("Vehicles by IDs GET error:", error);
    return NextResponse.json({ error: "Failed to fetch vehicles" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids)) {
      return NextResponse.json({ error: "ids array required" }, { status: 400 });
    }

    if (ids.length === 0) {
      return NextResponse.json({ vehicles: [] });
    }

    const result = await db
      .select()
      .from(vehicles)
      .where(inArray(vehicles.id, ids));

    const transformedVehicles = result.map(transformVehicle);

    return NextResponse.json({ vehicles: transformedVehicles });
  } catch (error) {
    console.error("Vehicles by IDs error:", error);
    return NextResponse.json({ error: "Failed to fetch vehicles" }, { status: 500 });
  }
}
