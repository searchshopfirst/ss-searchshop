import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";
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

    const [search] = await db
      .select()
      .from(popularSearches)
      .where(eq(popularSearches.id, id))
      .limit(1);

    if (!search) {
      return NextResponse.json({ error: "Search not found" }, { status: 404 });
    }

    return NextResponse.json({ search });
  } catch (error) {
    console.error("Get popular search error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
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

    const updateData: any = { updatedAt: new Date() };
    
    if (body.name !== undefined) updateData.name = body.name;
    if (body.url !== undefined) updateData.url = body.url;
    if (body.zone !== undefined) updateData.zone = body.zone;
    if (body.vertical !== undefined) updateData.vertical = body.vertical;
    if (body.alsoOnRootHome !== undefined) updateData.alsoOnRootHome = body.alsoOnRootHome;
    if (body.sortOrder !== undefined) updateData.sortOrder = body.sortOrder;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;
    if (body.startDate !== undefined) updateData.startDate = body.startDate ? new Date(body.startDate) : new Date();
    if (body.endDate !== undefined) updateData.endDate = body.endDate ? new Date(body.endDate) : null;

    const [search] = await db
      .update(popularSearches)
      .set(updateData)
      .where(eq(popularSearches.id, id))
      .returning();

    return NextResponse.json({ search });
  } catch (error) {
    console.error("Update popular search error:", error);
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
    await db.delete(popularSearches).where(eq(popularSearches.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete popular search error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
