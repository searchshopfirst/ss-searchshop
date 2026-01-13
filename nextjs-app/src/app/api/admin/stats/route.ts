import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers, users } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    // Get vehicle counts
    const vehicleCounts = await db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${vehicles.isActive} = true)::int`,
      })
      .from(vehicles);

    // Get dealer counts
    const dealerCounts = await db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${dealers.status} = 'active')::int`,
      })
      .from(dealers);

    // Get user counts
    const userCounts = await db
      .select({
        total: sql<number>`count(*)::int`,
      })
      .from(users);

    // Get recent activity (vehicles updated in last 24 hours)
    const recentActivity = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(sql`${vehicles.updatedAt} > now() - interval '24 hours'`);

    return NextResponse.json({
      totalVehicles: vehicleCounts[0]?.total || 0,
      activeVehicles: vehicleCounts[0]?.active || 0,
      totalDealers: dealerCounts[0]?.total || 0,
      activeDealers: dealerCounts[0]?.active || 0,
      totalUsers: userCounts[0]?.total || 0,
      recentActivity: recentActivity[0]?.count || 0,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
