import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { collectionBoxes } from "@/lib/db/schema";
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

    const [collection] = await db
      .select()
      .from(collectionBoxes)
      .where(eq(collectionBoxes.id, id))
      .limit(1);

    if (!collection) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ collection });
  } catch (error) {
    console.error("Get collection box error:", error);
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

    const [collection] = await db
      .update(collectionBoxes)
      .set(body)
      .where(eq(collectionBoxes.id, id))
      .returning();

    return NextResponse.json({ collection });
  } catch (error) {
    console.error("Update collection box error:", error);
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
    await db.delete(collectionBoxes).where(eq(collectionBoxes.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete collection box error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
