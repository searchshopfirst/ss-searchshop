import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { columnMappings } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: feedId } = await params;

    const mappings = await db
      .select()
      .from(columnMappings)
      .where(eq(columnMappings.feedConfigId, feedId))
      .orderBy(desc(columnMappings.createdAt));

    return NextResponse.json({ mappings });
  } catch (error) {
    console.error("Get column mappings error:", error);
    return NextResponse.json({ mappings: [] });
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
    const { id: feedId } = await params;
    const body = await request.json();

    const [mapping] = await db
      .insert(columnMappings)
      .values({
        feedConfigId: feedId,
        sourceColumn: body.sourceColumn,
        targetField: body.targetField,
        transformType: body.transformType || null,
        transformConfig: body.transformConfig || null,
        isIgnored: body.isIgnored || false,
        isAutoSuggested: body.isAutoSuggested || false,
      })
      .returning();

    return NextResponse.json({ mapping }, { status: 201 });
  } catch (error) {
    console.error("Create column mapping error:", error);
    return NextResponse.json({ error: "Failed to create mapping" }, { status: 500 });
  }
}
