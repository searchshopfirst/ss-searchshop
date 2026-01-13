import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vehicleId } = await params;
    const dealerId = session.user.dealerId;

    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);

    if (!vehicle || (dealerId && vehicle.dealerId !== dealerId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ vehicle });
  } catch (error) {
    console.error("Get dealer vehicle error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vehicleId } = await params;
    const body = await request.json();
    const dealerId = session.user.dealerId;

    const [updated] = await db.update(vehicles).set(body).where(and(eq(vehicles.id, vehicleId), dealerId ? eq(vehicles.dealerId, dealerId) : undefined)).returning();

    return NextResponse.json({ vehicle: updated });
  } catch (error) {
    console.error("Update dealer vehicle error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { vehicleId } = await params;
    const dealerId = session.user.dealerId;

    await db.delete(vehicles).where(and(eq(vehicles.id, vehicleId), dealerId ? eq(vehicles.dealerId, dealerId) : undefined));

    return NextResponse.json({ success: true, vehicleId });
  } catch (error) {
    console.error("Delete dealer vehicle error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
