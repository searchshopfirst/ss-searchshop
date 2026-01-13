import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads, users, vehicles } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const recentLeads = await db
      .select({
        id: leads.id,
        userId: leads.userId,
        vehicleId: leads.vehicleId,
        createdAt: leads.createdAt,
        userName: users.displayName,
        vehicleTitle: vehicles.title,
      })
      .from(leads)
      .leftJoin(users, eq(leads.userId, users.id))
      .leftJoin(vehicles, eq(leads.vehicleId, vehicles.id))
      .orderBy(desc(leads.createdAt))
      .limit(50);

    const unlocks = recentLeads.map(l => ({
      id: l.id,
      userId: l.userId,
      userName: l.userName || "Unknown",
      vehicleId: l.vehicleId,
      vehicleTitle: l.vehicleTitle || "Unknown Vehicle",
      unlockedAt: l.createdAt?.toISOString(),
      paid: true
    }));

    return NextResponse.json({ 
      unlocks, 
      total: unlocks.length, 
      revenue: unlocks.length * 24.99 
    });
  } catch (error) {
    console.error("Get contact unlocks error:", error);
    return NextResponse.json({ unlocks: [], total: 0, revenue: 0 });
  }
}
