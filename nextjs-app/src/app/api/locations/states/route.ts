import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, desc, isNotNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get("country") || "US";

    const stateData = await db
      .select({
        state: vehicles.state,
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(isNotNull(vehicles.state))
      .groupBy(vehicles.state)
      .orderBy(desc(sql`count(*)`))
      .limit(50);

    const states = stateData.map(s => ({
      code: s.state,
      name: s.state,
      vehicleCount: s.vehicleCount
    }));

    return NextResponse.json({ country, states });
  } catch (error) {
    console.error("Get states error:", error);
    return NextResponse.json({ country: "US", states: [] });
  }
}
