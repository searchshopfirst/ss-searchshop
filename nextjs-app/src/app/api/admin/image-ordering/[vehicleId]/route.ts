import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vehicleId } = await params;

    const [vehicle] = await db
      .select({ imageUrls: vehicles.imageUrls, updatedAt: vehicles.updatedAt })
      .from(vehicles)
      .where(eq(vehicles.id, vehicleId))
      .limit(1);

    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    const images = (vehicle.imageUrls || []).map((url: string, index: number) => ({
      url,
      order: index + 1,
      isExterior: index < 3
    }));

    return NextResponse.json({
      vehicleId,
      images,
      processedAt: vehicle.updatedAt?.toISOString() || null
    });
  } catch (error) {
    console.error("Get vehicle images error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vehicleId } = await params;

    return NextResponse.json({
      success: true,
      vehicleId,
      status: "queued"
    });
  } catch (error) {
    console.error("Queue vehicle error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
