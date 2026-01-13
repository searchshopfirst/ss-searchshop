import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = searchParams.get("ids")?.split(",").filter(Boolean) || [];

    if (ids.length === 0) {
      return NextResponse.json({ error: "No vehicle IDs provided" }, { status: 400 });
    }

    if (ids.length > 4) {
      return NextResponse.json({ error: "Maximum 4 vehicles for comparison" }, { status: 400 });
    }

    const vehicleList = await db
      .select()
      .from(vehicles)
      .where(inArray(vehicles.id, ids));

    const formattedVehicles = vehicleList.map(v => ({
      id: v.id,
      title: v.title,
      vertical: v.vertical,
      year: v.year,
      make: v.make,
      model: v.model,
      type: v.type,
      price: v.advertisedPrice,
      mileage: v.mileage,
      condition: v.condition,
      city: v.city,
      state: v.state,
      images: v.images || [],
      specifications: v.specifications || {}
    }));

    const allSpecs = new Set<string>();
    formattedVehicles.forEach((v) => {
      if (v.specifications && typeof v.specifications === 'object') {
        Object.keys(v.specifications).forEach((k) => allSpecs.add(k));
      }
    });

    const specs: Record<string, (string | number | null)[]> = {};
    allSpecs.forEach((spec) => {
      specs[spec] = formattedVehicles.map((v) => {
        const specifications = v.specifications as Record<string, unknown> | undefined;
        return (specifications?.[spec] as string | number) ?? null;
      });
    });

    return NextResponse.json({ vehicles: formattedVehicles, specs });
  } catch (error) {
    console.error("Compare vehicles error:", error);
    return NextResponse.json({ vehicles: [], specs: {} });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleIds } = body;

    if (!Array.isArray(vehicleIds) || vehicleIds.length < 2 || vehicleIds.length > 4) {
      return NextResponse.json(
        { error: "Provide 2-4 vehicle IDs for comparison" },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    url.searchParams.set("ids", vehicleIds.join(","));
    
    return NextResponse.redirect(url.toString(), 307);
  } catch (error) {
    console.error("Compare POST error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
