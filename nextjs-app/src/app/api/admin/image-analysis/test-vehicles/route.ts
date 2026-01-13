import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  try {
    const testVehicles = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        imageUrls: vehicles.imageUrls,
      })
      .from(vehicles)
      .where(sql`array_length(${vehicles.imageUrls}, 1) >= 5`)
      .limit(6);

    return NextResponse.json(testVehicles);
  } catch (error) {
    console.error("Get test vehicles error:", error);
    return NextResponse.json([]);
  }
}
