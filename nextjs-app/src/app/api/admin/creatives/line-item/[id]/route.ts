import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { creatives } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ lineItemId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { lineItemId } = await params;

    const items = await db
      .select()
      .from(creatives)
      .where(eq(creatives.lineItemId, lineItemId))
      .orderBy(desc(creatives.createdAt))
      .limit(50);

    return NextResponse.json({ lineItemId, creatives: items });
  } catch (error) {
    console.error("Get creatives by line item error:", error);
    return NextResponse.json({ lineItemId: "", creatives: [] });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ lineItemId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { lineItemId } = await params;
    const body = await request.json();

    const [creative] = await db
      .insert(creatives)
      .values({
        name: body.name,
        lineItemId,
        type: body.type || "image",
        width: body.width || 728,
        height: body.height || 90,
        clickUrl: body.clickUrl || "#",
        auditStatus: "pending",
      })
      .returning();

    return NextResponse.json({ creative }, { status: 201 });
  } catch (error) {
    console.error("Create creative error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
