import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, and, isNull, lt, gte } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
    const [active] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.isActive, true));
    const [inactive] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.isActive, false));

    const [noImages] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.imageUrls} IS NULL OR array_length(${vehicles.imageUrls}, 1) < 2`);

    const [noPrice] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(isNull(vehicles.advertisedPrice), isNull(vehicles.retailPrice)));

    const byVertical = await db
      .select({
        vertical: vehicles.vertical,
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${vehicles.isActive} = true)::int`
      })
      .from(vehicles)
      .groupBy(vehicles.vertical);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [addedToday] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(gte(vehicles.createdAt, today));

    const health = {
      total: total?.count || 0,
      active: active?.count || 0,
      inactive: inactive?.count || 0,
      issues: {
        missingImages: noImages?.count || 0,
        missingPrice: noPrice?.count || 0,
        duplicates: 0,
        stale: 0
      },
      byVertical: byVertical.map(v => ({
        vertical: v.vertical,
        total: v.total,
        active: v.active,
        issues: 0
      })),
      trends: {
        addedToday: addedToday?.count || 0,
        removedToday: 0,
        updatedToday: 0
      }
    };

    return NextResponse.json(health);
  } catch (error) {
    console.error("Get inventory health error:", error);
    return NextResponse.json({ total: 0, active: 0, inactive: 0, issues: {}, byVertical: [], trends: {} });
  }
}
