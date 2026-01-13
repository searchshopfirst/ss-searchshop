import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { attributeDefinitions } from "@/lib/db/schema";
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

    const [definition] = await db
      .select()
      .from(attributeDefinitions)
      .where(eq(attributeDefinitions.id, id))
      .limit(1);

    if (!definition) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ definition });
  } catch (error) {
    console.error("Get attribute definition error:", error);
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

    const [definition] = await db
      .update(attributeDefinitions)
      .set(body)
      .where(eq(attributeDefinitions.id, id))
      .returning();

    return NextResponse.json({ definition });
  } catch (error) {
    console.error("Update attribute definition error:", error);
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
    await db.delete(attributeDefinitions).where(eq(attributeDefinitions.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete attribute definition error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
