import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs, dealers, columnMappings, vehicles } from "@/lib/db/schema";
import { eq, sql, and } from "drizzle-orm";
import { invalidateFeedsCache } from "../route";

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
    
    const feed = await db
      .select({
        id: feedConfigs.id,
        dealerId: feedConfigs.dealerId,
        dealerName: dealers.name,
        feedType: feedConfigs.feedType,
        status: feedConfigs.status,
        scheduleFrequency: feedConfigs.scheduleFrequency,
        vertical: feedConfigs.vertical,
        connectionConfig: feedConfigs.connectionConfig,
        lastRunAt: feedConfigs.lastRunAt,
        lastSuccessAt: feedConfigs.lastSuccessAt,
        errorMessage: feedConfigs.errorMessage,
        notes: feedConfigs.notes,
        createdAt: feedConfigs.createdAt,
        updatedAt: feedConfigs.updatedAt,
      })
      .from(feedConfigs)
      .leftJoin(dealers, eq(feedConfigs.dealerId, dealers.id))
      .where(eq(feedConfigs.id, id))
      .limit(1);

    if (feed.length === 0) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    return NextResponse.json({ feed: feed[0] });
  } catch (error) {
    console.error("Feed fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch feed" }, { status: 500 });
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
    
    // If trying to set status to "active", validate that all columns are mapped or ignored
    if (body.status === "active") {
      // Get all column mappings for this feed
      const mappings = await db
        .select({
          id: columnMappings.id,
          targetField: columnMappings.targetField,
        })
        .from(columnMappings)
        .where(eq(columnMappings.feedConfigId, id));
      
      if (mappings.length === 0) {
        return NextResponse.json({ 
          error: "Cannot activate feed: No column mappings found. Please analyze the feed and map columns first.",
          code: "NO_MAPPINGS"
        }, { status: 400 });
      }
      
      // Count mapped (has targetField that's not null/empty) and ignored (targetField === "__IGNORE__")
      const mappedOrIgnoredCount = mappings.filter(m => 
        m.targetField && m.targetField.trim() !== ""
      ).length;
      
      const totalColumns = mappings.length;
      const percentage = Math.round((mappedOrIgnoredCount / totalColumns) * 100);
      
      if (percentage < 100) {
        const unmappedCount = totalColumns - mappedOrIgnoredCount;
        return NextResponse.json({ 
          error: `Cannot activate feed: ${unmappedCount} column(s) are not mapped or ignored. All columns must be mapped or explicitly ignored before activation. Current: ${percentage}%`,
          code: "INCOMPLETE_MAPPINGS",
          details: {
            totalColumns,
            mappedOrIgnored: mappedOrIgnoredCount,
            unmapped: unmappedCount,
            percentage
          }
        }, { status: 400 });
      }
    }
    
    // Get current feed to check status change
    const currentFeed = await db
      .select({ status: feedConfigs.status, dealerId: feedConfigs.dealerId })
      .from(feedConfigs)
      .where(eq(feedConfigs.id, id))
      .limit(1);
    
    if (currentFeed.length === 0) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }
    
    const previousStatus = currentFeed[0].status;
    const dealerId = currentFeed[0].dealerId;
    
    const result = await db
      .update(feedConfigs)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(feedConfigs.id, id))
      .returning();

    if (result.length === 0) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }
    
    // If feed status changed, update vehicle active status accordingly
    if (body.status && body.status !== previousStatus && dealerId) {
      const shouldActivate = body.status === "active";
      
      // Update all vehicles for this dealer to match feed active status
      const updateResult = await db
        .update(vehicles)
        .set({ isActive: shouldActivate })
        .where(eq(vehicles.dealerId, dealerId));
      
      console.log(`[Feed Status Change] Feed ${id} changed from ${previousStatus} to ${body.status}. Updated vehicles for dealer ${dealerId} to isActive=${shouldActivate}`);
    }

    // Invalidate the feeds cache so the list reflects changes
    invalidateFeedsCache();

    return NextResponse.json({ feed: result[0] });
  } catch (error) {
    console.error("Feed update error:", error);
    return NextResponse.json({ error: "Failed to update feed" }, { status: 500 });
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
    
    const result = await db
      .delete(feedConfigs)
      .where(eq(feedConfigs.id, id))
      .returning({ id: feedConfigs.id });

    if (result.length === 0) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    // Invalidate the feeds cache
    invalidateFeedsCache();

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Feed delete error:", error);
    return NextResponse.json({ error: "Failed to delete feed" }, { status: 500 });
  }
}
