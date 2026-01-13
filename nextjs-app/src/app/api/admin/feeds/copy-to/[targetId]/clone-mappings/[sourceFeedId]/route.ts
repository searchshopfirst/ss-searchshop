import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ targetFeedId: string; sourceFeedId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { targetFeedId, sourceFeedId } = await params;

    const [sourceFeed] = await db
      .select({ fieldMappings: feedConfigs.fieldMappings })
      .from(feedConfigs)
      .where(eq(feedConfigs.id, sourceFeedId))
      .limit(1);

    if (!sourceFeed) {
      return NextResponse.json({ error: "Source feed not found" }, { status: 404 });
    }

    const mappings = (sourceFeed.fieldMappings as any[]) || [];

    await db
      .update(feedConfigs)
      .set({ fieldMappings: mappings })
      .where(eq(feedConfigs.id, targetFeedId));

    return NextResponse.json({
      success: true,
      targetFeedId,
      sourceFeedId,
      mappingsCloned: mappings.length
    });
  } catch (error) {
    console.error("Clone mappings error:", error);
    return NextResponse.json({ error: "Clone failed" }, { status: 500 });
  }
}
