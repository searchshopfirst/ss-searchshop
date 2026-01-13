import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { creatives } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const lineItemId = searchParams.get("lineItemId");
    const campaignId = searchParams.get("campaignId");
    
    // Support both lineItemId and campaignId (they're the same thing)
    const filterById = lineItemId || campaignId;
    const conditions = filterById ? eq(creatives.lineItemId, filterById) : undefined;

    const items = await db
      .select()
      .from(creatives)
      .where(conditions)
      .orderBy(desc(creatives.createdAt))
      .limit(100);

    return NextResponse.json({ creatives: items });
  } catch (error) {
    console.error("Get creatives error:", error);
    return NextResponse.json({ creatives: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [creative] = await db
      .insert(creatives)
      .values({
        name: body.name,
        lineItemId: body.lineItemId,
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
