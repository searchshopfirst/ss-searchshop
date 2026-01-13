import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { savedVehicles, vehicles } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const listings = await db
      .select()
      .from(savedVehicles)
      .where(eq(savedVehicles.userId, session.user.id))
      .orderBy(desc(savedVehicles.createdAt));

    return NextResponse.json({ listings });
  } catch (error) {
    console.error("Get saved listings error:", error);
    return NextResponse.json({ listings: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleId, notes } = body;

    if (!vehicleId) {
      return NextResponse.json({ error: "vehicleId required" }, { status: 400 });
    }

    const [saved] = await db
      .insert(savedVehicles)
      .values({
        userId: session.user.id,
        vehicleId: vehicleId.toString(),
        notes: notes || ""
      })
      .returning();

    return NextResponse.json({ saved }, { status: 201 });
  } catch (error) {
    console.error("Save listing error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    await db
      .delete(savedVehicles)
      .where(and(
        eq(savedVehicles.id, parseInt(id)),
        eq(savedVehicles.userId, session.user.id)
      ));

    return NextResponse.json({ success: true, id: parseInt(id) });
  } catch (error) {
    console.error("Delete saved listing error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
