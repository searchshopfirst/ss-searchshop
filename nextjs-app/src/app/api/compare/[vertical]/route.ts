import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;
    const { searchParams } = new URL(request.url);
    const ids = searchParams.get("ids")?.split(",").filter(Boolean) || [];

    if (ids.length < 2) {
      return NextResponse.json({ error: "At least 2 vehicle IDs required" }, { status: 400 });
    }

    const vehicleList = await db
      .select()
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        inArray(vehicles.id, ids)
      ));

    const formattedVehicles = vehicleList.map(v => ({
      id: v.id,
      make: v.make,
      model: v.model,
      year: v.year,
      price: v.advertisedPrice,
      vertical,
      specs: v.specifications || {}
    }));

    return NextResponse.json({ vertical, vehicles: formattedVehicles });
  } catch (error) {
    console.error("Compare by vertical error:", error);
    return NextResponse.json({ vehicles: [] });
  }
}
