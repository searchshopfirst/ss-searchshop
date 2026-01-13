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
      sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`
    ];

    if (vertical) {
      conditions.push(ilike(vehicles.vertical, vertical));
    }

    const makes = await db
      .select({
        originalValue: vehicles.make,
        vertical: vehicles.vertical,
        vehicleCount: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.make, vehicles.vertical)
      .orderBy(sql`count(*) DESC`)
      .limit(500);

    const result = makes.map((m, i) => ({
      id: i + 1,
      originalValue: m.originalValue,
      normalizedValue: m.originalValue,
      vertical: m.vertical?.toLowerCase() || 'rv',
      vehicleCount: m.vehicleCount,
    }));

    return NextResponse.json({ makes: result, total: result.length });
  } catch (error) {
    console.error("Makes fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch makes" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { originalValue, normalizedValue, vertical } = body;

  return NextResponse.json({
    make: { id: Date.now(), originalValue, normalizedValue, vertical, vehicleCount: 0 }
  }, { status: 201 });
}
