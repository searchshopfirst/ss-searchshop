import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperDealerMappings, scraperFieldMappings, vehicles } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [dealerMappings] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(scraperDealerMappings);

    const [fieldMappings] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(scraperFieldMappings);

    const [vehicleCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.isActive, true));

    return NextResponse.json({
      success: true,
      updated: {
        dealerMappings: dealerMappings?.count || 0,
        fieldMappings: fieldMappings?.count || 0,
        vehiclesAffected: vehicleCount?.count || 0
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Update mapping stats error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
