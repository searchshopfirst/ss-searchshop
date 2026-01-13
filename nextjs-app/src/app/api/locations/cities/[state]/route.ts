import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc, isNotNull, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ state: string }> }
) {
  try {
    const { state } = await params;

    const cityData = await db
      .select({
        city: vehicles.city,
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(eq(vehicles.state, state), isNotNull(vehicles.city)))
      .groupBy(vehicles.city)
      .orderBy(desc(sql`count(*)`))
      .limit(50);

    const cities = cityData.map(c => ({
      name: c.city,
      vehicleCount: c.vehicleCount
    }));

    return NextResponse.json({ state, cities });
  } catch (error) {
    console.error("Get cities error:", error);
    return NextResponse.json({ state: (await params).state, cities: [] });
  }
}
