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
      sql`${vehicles.rvTypeId} IS NOT NULL`
    ];

    if (vertical) {
      conditions.push(ilike(vehicles.vertical, vertical));
    }

    const types = await db
      .select({
        originalValue: vehicles.rvTypeId,
        vertical: vehicles.vertical,
        vehicleCount: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.rvTypeId, vehicles.vertical)
      .orderBy(sql`count(*) DESC`)
      .limit(200);

    const result = types.map((t, i) => ({
      id: i + 1,
      originalValue: t.originalValue,
      normalizedValue: t.originalValue,
      vertical: t.vertical?.toLowerCase() || 'rv',
      vehicleCount: t.vehicleCount,
    }));

    return NextResponse.json({ types: result, total: result.length });
  } catch (error) {
    console.error("Types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch types" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  return NextResponse.json({ type: { id: Date.now(), ...body } }, { status: 201 });
}
