import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const conditions = [
      eq(vehicles.isActive, true),
      sql`${vehicles.floorplan} IS NOT NULL AND ${vehicles.floorplan} != ''`
    ];

    if (vertical) {
      conditions.push(ilike(vehicles.vertical, vertical));
    }

    const floorplans = await db
      .select({
        originalValue: vehicles.floorplan,
        vertical: vehicles.vertical,
        vehicleCount: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.floorplan, vehicles.vertical)
      .orderBy(sql`count(*) DESC`)
      .limit(300);

    const result = floorplans.map((f, i) => ({
      id: i + 1,
      originalValue: f.originalValue,
      normalizedValue: f.originalValue,
      vertical: f.vertical?.toLowerCase() || 'rv',
      vehicleCount: f.vehicleCount,
    }));

    return NextResponse.json({ floorplans: result, total: result.length });
  } catch (error) {
    console.error("Floorplans fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch floorplans" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  return NextResponse.json({ floorplan: { id: Date.now(), ...body } }, { status: 201 });
}
