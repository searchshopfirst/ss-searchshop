import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperFieldMappings } from "@/lib/db/schema";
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

    const [mapping] = await db
      .select()
      .from(scraperFieldMappings)
      .where(eq(scraperFieldMappings.id, id))
      .limit(1);

    if (!mapping) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ mapping });
  } catch (error) {
    console.error("Get mapping error:", error);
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

    const [mapping] = await db
      .update(scraperFieldMappings)
      .set(body)
      .where(eq(scraperFieldMappings.id, id))
      .returning();

    return NextResponse.json({ mapping });
  } catch (error) {
    console.error("Update mapping error:", error);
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
    await db.delete(scraperFieldMappings).where(eq(scraperFieldMappings.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete mapping error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
