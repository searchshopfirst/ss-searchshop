import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { adZones, lineItems } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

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

    const [zone] = await db
      .select()
      .from(adZones)
      .where(eq(adZones.id, id))
      .limit(1);

    if (!zone) {
      return NextResponse.json({ error: "Zone not found" }, { status: 404 });
    }

    const items = await db
      .select()
      .from(lineItems)
      .where(sql`${lineItems.zoneIds} @> ARRAY[${id}]::text[]`)
      .limit(50);

    return NextResponse.json({
      zone: {
        ...zone,
        lineItems: items
      }
    });
  } catch (error) {
    console.error("Get zone error:", error);
    return NextResponse.json({ error: "Failed to get zone" }, { status: 500 });
  }
}

export async function PATCH(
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

    const [zone] = await db
      .update(adZones)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(adZones.id, id))
      .returning();

    return NextResponse.json({ zone });
  } catch (error) {
    console.error("Update zone error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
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
    await db.delete(adZones).where(eq(adZones.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete zone error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
