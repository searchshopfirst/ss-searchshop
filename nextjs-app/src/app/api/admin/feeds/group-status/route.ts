import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { feedConfigs, columnMappings } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import { invalidateFeedsCache } from "../route";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { feedIds, status } = body;

    if (!feedIds || !Array.isArray(feedIds) || feedIds.length === 0) {
      return NextResponse.json(
        { error: "feedIds array is required" },
        { status: 400 }
      );
    }

    if (!status || !["active", "paused", "error"].includes(status)) {
      return NextResponse.json(
        { error: "Valid status (active, paused, error) is required" },
        { status: 400 }
      );
    }

    if (status === "active") {
      const unmappedFeeds: string[] = [];
      
      for (const feedId of feedIds) {
        const mappings = await db
          .select({
            id: columnMappings.id,
            targetField: columnMappings.targetField,
          })
          .from(columnMappings)
          .where(eq(columnMappings.feedConfigId, feedId));
        
        if (mappings.length === 0) {
          unmappedFeeds.push(feedId);
          continue;
        }
        
        const mappedOrIgnoredCount = mappings.filter(m => 
          m.targetField && m.targetField !== ""
        ).length;
        
        if (mappedOrIgnoredCount < mappings.length) {
          unmappedFeeds.push(feedId);
        }
      }
      
      if (unmappedFeeds.length > 0) {
        return NextResponse.json({ 
          error: `Cannot activate feeds: ${unmappedFeeds.length} feed(s) have unmapped columns. Please map all columns first.`,
          code: "UNMAPPED_COLUMNS",
          unmappedFeedIds: unmappedFeeds
        }, { status: 400 });
      }
    }

    // Update all feeds in the group
    const result = await db
      .update(feedConfigs)
      .set({ status })
      .where(inArray(feedConfigs.id, feedIds));

    // Invalidate the feeds cache so the list reflects the new status
    invalidateFeedsCache();

    return NextResponse.json({
      success: true,
      updatedCount: feedIds.length,
      status,
    });
  } catch (error: any) {
    console.error("Error updating group status:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update group status" },
      { status: 500 }
    );
  }
}
