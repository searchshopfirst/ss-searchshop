import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { collectionBoxes, vehicles } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [collection] = await db
      .select()
      .from(collectionBoxes)
      .where(eq(collectionBoxes.id, id))
      .limit(1);

    if (!collection || !collection.vehicleIds?.length) {
      return NextResponse.json({ collectionId: id, vehicles: [] });
    }

    const vehicleList = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
      })
      .from(vehicles)
      .where(inArray(vehicles.id, collection.vehicleIds));

    return NextResponse.json({ 
      collectionId: id, 
      vehicles: vehicleList.map((v, i) => ({ ...v, order: i + 1 }))
    });
  } catch (error) {
    console.error("Get collection vehicles error:", error);
    return NextResponse.json({ collectionId: "", vehicles: [] });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    return NextResponse.json({
      success: true,
      collectionId: id,
      vehicleId: body.vehicleId
    });
  } catch (error) {
    console.error("Add vehicle to collection error:", error);
    return NextResponse.json({ error: "Failed to add" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    return NextResponse.json({
      success: true,
      collectionId: id,
      vehicleId: body.vehicleId
    });
  } catch (error) {
    console.error("Remove vehicle from collection error:", error);
    return NextResponse.json({ error: "Failed to remove" }, { status: 500 });
  }
}
