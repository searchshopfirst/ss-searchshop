import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

    const [lead] = await db
      .select({
        id: leads.id,
        vehicleId: leads.vehicleId,
        dealerId: leads.dealerId,
        status: leads.status,
        createdAt: leads.createdAt,
        vehicleTitle: vehicles.title,
        dealerName: dealers.name,
      })
      .from(leads)
      .leftJoin(vehicles, eq(leads.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(leads.dealerId, dealers.id))
      .where(eq(leads.id, id))
      .limit(1);

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    return NextResponse.json({ lead });
  } catch (error) {
    console.error("Get lead error:", error);
    return NextResponse.json({ error: "Failed to get lead" }, { status: 500 });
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
    await db.delete(leads).where(eq(leads.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete lead error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
