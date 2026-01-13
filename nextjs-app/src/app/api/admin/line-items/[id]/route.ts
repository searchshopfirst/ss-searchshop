import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { lineItems, creatives, adZones } from "@/lib/db/schema";
import { eq, sql, inArray } from "drizzle-orm";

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

    const [item] = await db
      .select()
      .from(lineItems)
      .where(eq(lineItems.id, id))
      .limit(1);

    if (!item) {
      return NextResponse.json({ error: "Line item not found" }, { status: 404 });
    }

    const itemCreatives = await db
      .select()
      .from(creatives)
      .where(eq(creatives.lineItemId, id))
      .limit(50);

    return NextResponse.json({
      lineItem: {
        ...item,
        creatives: itemCreatives
      }
    });
  } catch (error) {
    console.error("Get line item error:", error);
    return NextResponse.json({ error: "Failed to get item" }, { status: 500 });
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

    const [item] = await db
      .update(lineItems)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(lineItems.id, id))
      .returning();

    return NextResponse.json({ lineItem: item });
  } catch (error) {
    console.error("Update line item error:", error);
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
    await db.delete(lineItems).where(eq(lineItems.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete line item error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
