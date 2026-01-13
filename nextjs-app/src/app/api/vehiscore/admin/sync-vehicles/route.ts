import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [totalVehiclesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehicles)
      .where(and(
        eq(vehicles.status, 'In Stock'),
        eq(vehicles.isActive, true),
        sql`array_length(${vehicles.imageUrls}, 1) > 1`,
        sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)`
      ));

    const vehiclesByType = await db
      .select({
        vertical: vehicles.vertical,
        count: sql<number>`count(*)`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.status, 'In Stock'),
        eq(vehicles.isActive, true),
        sql`array_length(${vehicles.imageUrls}, 1) > 1`,
        sql`(${vehicles.advertisedPrice} > 0 OR ${vehicles.retailPrice} > 0)`
      ))
      .groupBy(vehicles.vertical);

    const byShopType: Record<string, number> = {};
    for (const row of vehiclesByType) {
      if (row.vertical) {
        byShopType[row.vertical] = row.count;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Synced ${totalVehiclesResult?.count || 0} vehicles`,
      totalVehicles: totalVehiclesResult?.count || 0,
      byShopType,
      lastSynced: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Vehicle sync error:", error);
    return NextResponse.json({ error: "Failed to sync vehicles" }, { status: 500 });
  }
}
