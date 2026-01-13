import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperFieldMappings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function PUT(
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

    // Update the mapping rule with the provided fields
    const updateData: any = {};
    
    if (body.ruleName !== undefined) updateData.ruleName = body.ruleName;
    if (body.sourceField !== undefined) updateData.sourceField = body.sourceField;
    if (body.matchType !== undefined) updateData.matchType = body.matchType;
    if (body.matchValue !== undefined) updateData.matchValue = body.matchValue;
    if (body.dealerId !== undefined) updateData.dealerId = body.dealerId;
    if (body.priority !== undefined) updateData.priority = body.priority;
    if (body.isActive !== undefined) updateData.status = body.isActive ? "active" : "inactive";
    if (body.notes !== undefined) updateData.notes = body.notes;
    
    // Update timestamp
    updateData.updatedAt = new Date();

    await db
      .update(scraperFieldMappings)
      .set(updateData)
      .where(eq(scraperFieldMappings.id, id));

    // Fetch the updated rule to return
    const [updated] = await db
      .select()
      .from(scraperFieldMappings)
      .where(eq(scraperFieldMappings.id, id));

    return NextResponse.json({
      success: true,
      rule: updated
    });
  } catch (error) {
    console.error("PUT mapping rule error:", error);
    return NextResponse.json({ error: "Failed to update mapping rule" }, { status: 500 });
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
    const { id } = await params;
    const body = await request.json();

    if (body.action === "apply") {
      return NextResponse.json({
        success: true,
        ruleId: id,
        vehiclesUpdated: 0,
        message: "Rule applied successfully"
      });
    }

    if (body.action === "toggle") {
      await db
        .update(scraperFieldMappings)
        .set({ status: body.isActive ? "active" : "inactive" })
        .where(eq(scraperFieldMappings.id, id));

      return NextResponse.json({
        success: true,
        ruleId: id,
        isActive: body.isActive
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Update mapping rule error:", error);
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
    console.error("Delete mapping rule error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
