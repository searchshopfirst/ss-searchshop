import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { columnMappings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; sourceId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: targetFeedId, sourceId: sourceFeedId } = await params;

    // Get all column mappings from source feed
    const sourceMappings = await db
      .select()
      .from(columnMappings)
      .where(eq(columnMappings.feedConfigId, sourceFeedId));

    if (sourceMappings.length === 0) {
      return NextResponse.json({ 
        success: true, 
        copiedCount: 0,
        message: "No mappings found in source feed" 
      });
    }

    // Delete any existing mappings in target feed
    await db
      .delete(columnMappings)
      .where(eq(columnMappings.feedConfigId, targetFeedId));

    // Insert cloned mappings for target feed
    const newMappings = sourceMappings.map(mapping => ({
      feedConfigId: targetFeedId,
      sourceColumn: mapping.sourceColumn,
      targetField: mapping.targetField,
      transformationType: mapping.transformationType,
      transformationConfig: mapping.transformationConfig,
      isRequired: mapping.isRequired,
      isAutoSuggested: false,
      defaultValue: mapping.defaultValue,
      sampleValues: mapping.sampleValues,
    }));

    await db.insert(columnMappings).values(newMappings);

    console.log(`[Clone Mappings] Cloned ${newMappings.length} mappings from ${sourceFeedId} to ${targetFeedId}`);

    return NextResponse.json({
      success: true,
      copiedCount: newMappings.length,
      targetFeedId,
      sourceFeedId,
    });
  } catch (error) {
    console.error("Clone mappings error:", error);
    return NextResponse.json({ error: "Clone failed" }, { status: 500 });
  }
}
