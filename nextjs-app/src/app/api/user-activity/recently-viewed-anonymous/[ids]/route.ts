import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { inArray, eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ids: string }> }
) {
  try {
    const { ids } = await params;
    const vehicleIds = ids.split(',').filter(id => id.length > 0);

    if (vehicleIds.length === 0) {
      return NextResponse.json({ vehicles: [] });
    }

    const recentVehicles = await db
      .select()
      .from(vehicles)
      .where(and(
        inArray(vehicles.id, vehicleIds),
        eq(vehicles.isActive, true)
      ))
      .limit(12);

    return NextResponse.json({ vehicles: recentVehicles });
  } catch (error) {
    console.error("Recently viewed error:", error);
    return NextResponse.json({ vehicles: [] });
  }
}
