import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { savedVehicles, vehicles, dealers } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const saved = await db
      .select({
        id: savedVehicles.id,
        vehicleId: savedVehicles.vehicleId,
        savedAt: savedVehicles.createdAt,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        price: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        status: vehicles.status,
        condition: vehicles.condition,
        vertical: vehicles.vertical,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        city: dealers.city,
        state: dealers.state,
        type: vehicles.type,
        length: vehicles.length,
        sleeps: vehicles.sleeps,
        floorplan: vehicles.floorplan,
      })
      .from(savedVehicles)
      .innerJoin(vehicles, eq(savedVehicles.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(savedVehicles.userId, session.user.id))
      .orderBy(desc(savedVehicles.createdAt));

    const formattedSaved = saved.map(item => ({
      id: item.vehicleId,
      savedId: item.id,
      year: item.year,
      make: item.make,
      model: item.model,
      price: item.price ? Number(item.price) : 0,
      mileage: item.mileage,
      imageUrls: item.imageUrls,
      imageUrl: item.imageUrls?.[0] || '',
      city: item.city,
      state: item.state,
      condition: item.condition,
      vertical: item.vertical,
      dealerId: item.dealerId,
      dealerName: item.dealerName,
      type: item.type,
      length: item.length,
      sleeps: item.sleeps,
      floorplan: item.floorplan,
      savedAt: item.savedAt?.toISOString(),
      status: item.status,
    }));

    return NextResponse.json(formattedSaved);
  } catch (error) {
    console.error("Error fetching saved vehicles:", error);
    return NextResponse.json({ error: "Failed to fetch saved vehicles" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { vehicleId } = body;

    if (!vehicleId) {
      return NextResponse.json({ error: "Vehicle ID is required" }, { status: 400 });
    }

    const existingSave = await db
      .select()
      .from(savedVehicles)
      .where(
        and(
          eq(savedVehicles.userId, session.user.id),
          eq(savedVehicles.vehicleId, vehicleId)
        )
      )
      .limit(1);

    if (existingSave.length > 0) {
      return NextResponse.json({ message: "Vehicle already saved", id: existingSave[0].id });
    }

    const [newSave] = await db
      .insert(savedVehicles)
      .values({
        userId: session.user.id,
        vehicleId,
      })
      .returning();

    return NextResponse.json({ message: "Vehicle saved", id: newSave.id });
  } catch (error) {
    console.error("Error saving vehicle:", error);
    return NextResponse.json({ error: "Failed to save vehicle" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const vehicleId = searchParams.get("vehicleId");

    if (!vehicleId) {
      return NextResponse.json({ error: "Vehicle ID is required" }, { status: 400 });
    }

    await db
      .delete(savedVehicles)
      .where(
        and(
          eq(savedVehicles.userId, session.user.id),
          eq(savedVehicles.vehicleId, vehicleId)
        )
      );

    return NextResponse.json({ message: "Vehicle removed from saved" });
  } catch (error) {
    console.error("Error removing saved vehicle:", error);
    return NextResponse.json({ error: "Failed to remove saved vehicle" }, { status: 500 });
  }
}
