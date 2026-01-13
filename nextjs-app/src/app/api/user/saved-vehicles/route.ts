import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { savedVehicles, vehicles, dealers } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    const saved = await db
      .select({
        id: savedVehicles.id,
        vehicleId: savedVehicles.vehicleId,
        createdAt: savedVehicles.createdAt,
        vehicle: {
          id: vehicles.id,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          rvTypeId: vehicles.rvTypeId,
          condition: vehicles.condition,
          advertisedPrice: vehicles.advertisedPrice,
          retailPrice: vehicles.retailPrice,
          mileage: vehicles.mileage,
          imageUrls: vehicles.imageUrls,
          vertical: vehicles.vertical,
          dealerName: dealers.name,
          dealerCity: dealers.city,
          dealerState: dealers.state,
        },
      })
      .from(savedVehicles)
      .leftJoin(vehicles, eq(savedVehicles.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(savedVehicles.userId, userId))
      .orderBy(desc(savedVehicles.createdAt));

    return NextResponse.json({ savedVehicles: saved });
  } catch (error) {
    console.error("Get saved vehicles error:", error);
    return NextResponse.json(
      { error: "Failed to fetch saved vehicles" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const { vehicleId } = await request.json();

    if (!vehicleId) {
      return NextResponse.json(
        { error: "Vehicle ID is required" },
        { status: 400 }
      );
    }

    // Check if already saved
    const existing = await db
      .select()
      .from(savedVehicles)
      .where(and(eq(savedVehicles.userId, userId), eq(savedVehicles.vehicleId, vehicleId)))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ message: "Vehicle already saved", id: existing[0].id });
    }

    // Save vehicle
    const result = await db
      .insert(savedVehicles)
      .values({
        id: randomUUID(),
        userId,
        vehicleId,
      })
      .returning({ id: savedVehicles.id });

    return NextResponse.json({ message: "Vehicle saved", id: result[0].id });
  } catch (error) {
    console.error("Save vehicle error:", error);
    return NextResponse.json(
      { error: "Failed to save vehicle" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const { vehicleId } = await request.json();

    if (!vehicleId) {
      return NextResponse.json(
        { error: "Vehicle ID is required" },
        { status: 400 }
      );
    }

    await db
      .delete(savedVehicles)
      .where(and(eq(savedVehicles.userId, userId), eq(savedVehicles.vehicleId, vehicleId)));

    return NextResponse.json({ message: "Vehicle removed from saved" });
  } catch (error) {
    console.error("Delete saved vehicle error:", error);
    return NextResponse.json(
      { error: "Failed to remove saved vehicle" },
      { status: 500 }
    );
  }
}
