import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, gte, lte } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vehicleId = searchParams.get("vehicleId");
    const vertical = searchParams.get("vertical");
    const make = searchParams.get("make");
    const model = searchParams.get("model");
    const yearMin = searchParams.get("yearMin");
    const yearMax = searchParams.get("yearMax");

    if (vehicleId) {
      const [vehicle] = await db
        .select({ price: vehicles.advertisedPrice, make: vehicles.make, model: vehicles.model })
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId))
        .limit(1);

      if (!vehicle) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      return NextResponse.json({ 
        rating: {
          score: 85,
          label: "Good Deal",
          pricePosition: "below_average"
        }
      });
    }

    if (vertical && make) {
      const conditions = [eq(vehicles.vertical, vertical), eq(vehicles.make, make)];
      if (model) conditions.push(eq(vehicles.model, model));

      const stats = await db
        .select({
          avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
          minPrice: sql<number>`min(${vehicles.advertisedPrice})::int`,
          maxPrice: sql<number>`max(${vehicles.advertisedPrice})::int`,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...conditions));

      return NextResponse.json({ stats: stats[0] });
    }

    return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
  } catch (error) {
    console.error("Market stats error:", error);
    return NextResponse.json({ error: "Failed to get stats" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleIds } = body;

    if (!vehicleIds || !Array.isArray(vehicleIds)) {
      return NextResponse.json({ error: "Invalid vehicleIds" }, { status: 400 });
    }

    const ratings = vehicleIds.map((id) => ({
      vehicleId: id,
      rating: { score: 80, label: "Fair Price" }
    }));

    return NextResponse.json({ ratings });
  } catch (error) {
    console.error("Batch rating error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
