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
    const make = searchParams.get("make");

    const conditions = [
      eq(vehicles.isActive, true),
      sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`
    ];

    if (vertical) {
      conditions.push(ilike(vehicles.vertical, vertical));
    }

    if (make) {
      conditions.push(ilike(vehicles.make, make));
    }

    const models = await db
      .select({
        make: vehicles.make,
        originalValue: vehicles.model,
        vertical: vehicles.vertical,
        vehicleCount: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.make, vehicles.model, vehicles.vertical)
      .orderBy(sql`count(*) DESC`)
      .limit(500);

    const result = models.map((m, i) => ({
      id: i + 1,
      make: m.make,
      originalValue: m.originalValue,
      normalizedValue: m.originalValue,
      vertical: m.vertical?.toLowerCase() || 'rv',
      vehicleCount: m.vehicleCount,
    }));

    return NextResponse.json({ models: result, total: result.length });
  } catch (error) {
    console.error("Models fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch models" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  return NextResponse.json({ model: { id: Date.now(), ...body } }, { status: 201 });
}
