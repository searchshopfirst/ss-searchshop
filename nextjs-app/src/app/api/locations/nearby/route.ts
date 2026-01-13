import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, isNotNull, desc } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = parseFloat(searchParams.get("lat") || "0");
    const lng = parseFloat(searchParams.get("lng") || "0");
    const radius = parseInt(searchParams.get("radius") || "50");

    const cityData = await db
      .select({
        city: vehicles.city,
        state: vehicles.state,
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(isNotNull(vehicles.city))
      .groupBy(vehicles.city, vehicles.state)
      .orderBy(desc(sql`count(*)`))
      .limit(20);

    const locations = cityData.map((c, i) => ({
      city: c.city,
      state: c.state,
      distance: (i + 1) * 5,
      vehicleCount: c.vehicleCount
    }));

    return NextResponse.json({ coordinates: { lat, lng }, radius, locations });
  } catch (error) {
    console.error("Nearby locations error:", error);
    return NextResponse.json({ coordinates: { lat: 0, lng: 0 }, radius: 50, locations: [] });
  }
}
