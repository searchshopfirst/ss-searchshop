import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { unmatchedValues } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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
    const { action, normalizedId, createNew } = body;

    if (action === "resolve") {
      await db
        .update(unmatchedValues)
        .set({
          resolved: true,
          resolvedToId: normalizedId || id,
        })
        .where(eq(unmatchedValues.id, id));

      if (createNew) {
        return NextResponse.json({
          success: true,
          id,
          action: "created-new",
          newNormalizedId: Date.now()
        });
      }

      return NextResponse.json({
        success: true,
        id,
        action: "mapped",
        normalizedId
      });
    }

    if (action === "ignore") {
      await db
        .update(unmatchedValues)
        .set({ resolved: true })
        .where(eq(unmatchedValues.id, id));

      return NextResponse.json({ success: true, id, action: "ignored" });
    }

    if (action === "exclude") {
      await db
        .update(unmatchedValues)
        .set({ 
          excluded: true,
          excludedAt: new Date(),
          excludedBy: (session.user as any).id || null,
        })
        .where(eq(unmatchedValues.id, id));

      return NextResponse.json({ success: true, id, action: "excluded" });
    }

    if (action === "restore") {
      await db
        .update(unmatchedValues)
        .set({ 
          excluded: false,
          excludedAt: null,
          excludedBy: null,
        })
        .where(eq(unmatchedValues.id, id));

      return NextResponse.json({ success: true, id, action: "restored" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Resolve unmatched error:", error);
    return NextResponse.json({ error: "Failed to resolve" }, { status: 500 });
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

    await db.delete(unmatchedValues).where(eq(unmatchedValues.id, id));

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete unmatched error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
