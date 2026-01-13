import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { eq, and, sql, ne } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const radius = parseInt(searchParams.get("radius") || "50");

    const currentDealer = await db
      .select({
        latitude: dealers.latitude,
        longitude: dealers.longitude,
      })
      .from(dealers)
      .where(eq(dealers.id, id))
      .limit(1);

    if (currentDealer.length === 0 || !currentDealer[0].latitude || !currentDealer[0].longitude) {
      return NextResponse.json({
        dealerId: id,
        radius,
        nearby: []
      });
    }

    const lat = parseFloat(currentDealer[0].latitude);
    const lon = parseFloat(currentDealer[0].longitude);

    const nearbyDealers = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        city: dealers.city,
        state: dealers.state,
        latitude: dealers.latitude,
        longitude: dealers.longitude,
      })
      .from(dealers)
      .where(and(
        ne(dealers.id, id),
        eq(dealers.status, 'active'),
        sql`${dealers.latitude} IS NOT NULL`,
        sql`${dealers.longitude} IS NOT NULL`
      ))
      .limit(20);

    const withDistance = nearbyDealers
      .map(d => {
        const dLat = parseFloat(d.latitude!);
        const dLon = parseFloat(d.longitude!);
        const R = 3959;
        const dLatDiff = (dLat - lat) * Math.PI / 180;
        const dLonDiff = (dLon - lon) * Math.PI / 180;
        const a = Math.sin(dLatDiff/2) * Math.sin(dLatDiff/2) +
                  Math.cos(lat * Math.PI / 180) * Math.cos(dLat * Math.PI / 180) *
                  Math.sin(dLonDiff/2) * Math.sin(dLonDiff/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        return { ...d, distance: Math.round(distance) };
      })
      .filter(d => d.distance <= radius)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 10);

    return NextResponse.json({
      dealerId: id,
      radius,
      nearby: withDistance
    });
  } catch (error) {
    console.error("Nearby dealers error:", error);
    return NextResponse.json({ error: "Failed to fetch nearby dealers" }, { status: 500 });
  }
}
