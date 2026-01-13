import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { userVehicleViews, vehicles } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const lastView = await db
      .select({
        vehicleId: userVehicleViews.vehicleId,
        viewedAt: userVehicleViews.viewedAt,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        imageUrls: vehicles.imageUrls,
      })
      .from(userVehicleViews)
      .innerJoin(vehicles, eq(userVehicleViews.vehicleId, vehicles.id))
      .where(
        and(
          eq(userVehicleViews.userId, session.user.id),
          sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 1`
        )
      )
      .orderBy(desc(userVehicleViews.viewedAt))
      .limit(1);

    if (lastView.length === 0) {
      return NextResponse.json({ hasActivity: false });
    }

    const view = lastView[0];
    return NextResponse.json({
      hasActivity: true,
      lastViewedVehicle: {
        id: view.vehicleId,
        year: view.year,
        make: view.make,
        model: view.model,
        imageUrl: view.imageUrls?.[0] || '',
        viewedAt: view.viewedAt?.toISOString(),
      },
    });
  } catch (error) {
    console.error("Error fetching welcome back data:", error);
    return NextResponse.json({ error: "Failed to fetch welcome back data" }, { status: 500 });
  }
}
