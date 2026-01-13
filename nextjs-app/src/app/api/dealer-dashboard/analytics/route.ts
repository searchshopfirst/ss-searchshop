import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, leads } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "30d";

    const dealerId = session.user.dealerId;
    if (!dealerId) {
      return NextResponse.json({ period, stats: { totalViews: 0, totalLeads: 0, conversionRate: 0 } });
    }

    const [vehicleCount] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.dealerId, dealerId));
    const [leadCount] = await db.select({ count: sql<number>`count(*)::int` }).from(leads).where(eq(leads.dealerId, dealerId));

    return NextResponse.json({
      period,
      stats: {
        totalVehicles: vehicleCount?.count || 0,
        totalLeads: leadCount?.count || 0,
        conversionRate: vehicleCount?.count && leadCount?.count ? (leadCount.count / vehicleCount.count * 100).toFixed(2) : 0,
        avgTimeOnPage: 45,
        topVehicles: []
      }
    });
  } catch (error) {
    console.error("Dealer analytics error:", error);
    return NextResponse.json({ period: "30d", stats: {} });
  }
}
