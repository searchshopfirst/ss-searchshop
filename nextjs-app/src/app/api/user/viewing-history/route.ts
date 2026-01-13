import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { userVehicleViews, vehicles, dealers } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userId = session.user.id;

    const history = await db
      .select({
        id: userVehicleViews.id,
        vehicleId: userVehicleViews.vehicleId,
        viewedAt: userVehicleViews.viewedAt,
        title: vehicles.title,
        price: vehicles.advertisedPrice,
        imageUrls: vehicles.imageUrls,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        dealerName: dealers.name,
        dealerCity: dealers.city,
        dealerState: dealers.state,
      })
      .from(userVehicleViews)
      .leftJoin(vehicles, eq(userVehicleViews.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(userVehicleViews.userId, userId))
      .orderBy(desc(userVehicleViews.viewedAt))
      .limit(20);

    return NextResponse.json({ history });
  } catch (error) {
    console.error("Viewing history error:", error);
    return NextResponse.json({ error: "Failed to fetch history" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleId } = body;
    const userId = session.user.id;

    if (!vehicleId) {
      return NextResponse.json({ error: "Vehicle ID required" }, { status: 400 });
    }

    const existing = await db
      .select({ id: userVehicleViews.id })
      .from(userVehicleViews)
      .where(and(
        eq(userVehicleViews.userId, userId),
        eq(userVehicleViews.vehicleId, vehicleId)
      ))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(userVehicleViews)
        .set({ viewedAt: new Date() })
        .where(eq(userVehicleViews.id, existing[0].id));
    } else {
      await db
        .insert(userVehicleViews)
        .values({
          userId,
          vehicleId,
        });
    }

    return NextResponse.json({
      entry: { vehicleId, viewedAt: new Date().toISOString() }
    });
  } catch (error) {
    console.error("Track view error:", error);
    return NextResponse.json({ error: "Failed to track view" }, { status: 500 });
  }
}
