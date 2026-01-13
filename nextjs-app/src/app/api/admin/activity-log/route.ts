import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers, users } from "@/lib/db/schema";
import { desc, sql, gte } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const limit = parseInt(searchParams.get("limit") || "50");

    const recentVehicles = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        createdAt: vehicles.createdAt,
      })
      .from(vehicles)
      .orderBy(desc(vehicles.createdAt))
      .limit(10);

    const recentDealers = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        createdAt: dealers.createdAt,
      })
      .from(dealers)
      .orderBy(desc(dealers.createdAt))
      .limit(5);

    const recentUsers = await db
      .select({
        id: users.id,
        email: users.email,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(5);

    const activities = [
      ...recentVehicles.map((v, i) => ({
        id: `v-${i}`,
        type: "vehicle_added",
        message: `New vehicle added: ${v.year} ${v.make} ${v.model}`,
        userId: "system",
        userName: "System",
        timestamp: v.createdAt?.toISOString(),
        metadata: { vehicleId: v.id },
      })),
      ...recentDealers.map((d, i) => ({
        id: `d-${i}`,
        type: "dealer_registered",
        message: `New dealer registered: ${d.name}`,
        userId: d.id,
        userName: d.name,
        timestamp: d.createdAt?.toISOString(),
        metadata: { dealerId: d.id },
      })),
      ...recentUsers.map((u, i) => ({
        id: `u-${i}`,
        type: "user_registered",
        message: `New user registered: ${u.email}`,
        userId: u.id,
        userName: u.email,
        timestamp: u.createdAt?.toISOString(),
        metadata: { userId: u.id },
      })),
    ].sort((a, b) => 
      new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );

    const filtered = type 
      ? activities.filter(a => a.type === type)
      : activities;

    return NextResponse.json({
      activities: filtered.slice(0, limit),
      types: ["vehicle_added", "dealer_registered", "user_registered", "feed_imported", "settings_updated"],
    });
  } catch (error) {
    console.error("Activity log error:", error);
    return NextResponse.json({ activities: [], types: [] });
  }
}
