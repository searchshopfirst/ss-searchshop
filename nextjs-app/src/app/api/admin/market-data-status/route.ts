import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, isNotNull } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
    const [priced] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(isNotNull(vehicles.advertisedPrice));

    const byVertical = await db
      .select({
        vertical: vehicles.vertical,
        total: sql<number>`count(*)::int`,
        covered: sql<number>`count(*) filter (where ${vehicles.advertisedPrice} is not null)::int`
      })
      .from(vehicles)
      .groupBy(vehicles.vertical);

    const totalCount = total?.count || 1;
    const pricedCount = priced?.count || 0;

    const status = {
      lastUpdate: new Date().toISOString(),
      vehiclesCovered: totalCount,
      marketDataAvailable: pricedCount,
      coverage: (pricedCount / totalCount * 100).toFixed(1),
      sources: [],
      byVertical: Object.fromEntries(
        byVertical.map(v => [v.vertical, {
          covered: v.covered,
          total: v.total,
          percentage: v.total > 0 ? (v.covered / v.total * 100).toFixed(1) : 0
        }])
      )
    };

    return NextResponse.json(status);
  } catch (error) {
    console.error("Get market data status error:", error);
    return NextResponse.json({ vehiclesCovered: 0, byVertical: {} });
  }
}
