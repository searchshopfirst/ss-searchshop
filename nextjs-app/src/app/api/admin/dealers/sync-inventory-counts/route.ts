import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, and } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const inventoryCounts = await db
      .select({
        dealerId: vehicles.dealerId,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        sql`${vehicles.dealerId} IS NOT NULL`
      ))
      .groupBy(vehicles.dealerId);

    return NextResponse.json({
      success: true,
      synced: inventoryCounts.length,
      counts: inventoryCounts,
      syncedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Sync inventory counts error:", error);
    return NextResponse.json({ error: "Failed to sync inventory counts" }, { status: 500 });
  }
}
