import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { feedConfigs, importJobs, dealers } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";

async function triggerAutoProcess() {
  try {
    const baseUrl = process.env.NEXTAUTH_URL || process.env.REPLIT_DOMAINS?.split(',')[0] || 'http://localhost:5000';
    const url = baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`;
    
    fetch(`${url}/api/cron/process-imports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).catch(err => {
      console.log('[Auto-process] Background trigger failed (non-blocking):', err.message);
    });
  } catch (err) {
    console.log('[Auto-process] Failed to trigger (non-blocking):', err);
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { feedIds } = body;

    if (!feedIds || !Array.isArray(feedIds) || feedIds.length === 0) {
      return NextResponse.json({ error: "feedIds array is required" }, { status: 400 });
    }

    const feeds = await db
      .select({
        id: feedConfigs.id,
        dealerId: feedConfigs.dealerId,
        dealerName: dealers.name,
        status: feedConfigs.status,
      })
      .from(feedConfigs)
      .leftJoin(dealers, eq(feedConfigs.dealerId, dealers.id))
      .where(inArray(feedConfigs.id, feedIds));

    if (feeds.length === 0) {
      return NextResponse.json({ error: "No feeds found" }, { status: 404 });
    }

    const activeFeeds = feeds.filter(f => f.status === 'active');
    
    if (activeFeeds.length === 0) {
      return NextResponse.json({ 
        error: "No active feeds in group", 
        message: "All feeds in this group are paused or have errors. Please activate at least one feed." 
      }, { status: 400 });
    }

    const queuedJobs: { jobId: string; feedId: string; dealerName: string }[] = [];

    for (const feed of activeFeeds) {
      const [job] = await db
        .insert(importJobs)
        .values({
          feedConfigId: feed.id,
          status: "pending",
          totalRecords: 0,
          processedRecords: 0,
          successfulRecords: 0,
          failedRecords: 0,
        })
        .returning();

      queuedJobs.push({
        jobId: job.id,
        feedId: feed.id,
        dealerName: feed.dealerName || 'Unknown',
      });
    }

    triggerAutoProcess();

    console.log(`[Group Import] Queued ${queuedJobs.length} import jobs for group of ${feedIds.length} feeds`);

    return NextResponse.json({
      success: true,
      queuedCount: queuedJobs.length,
      totalInGroup: feedIds.length,
      skippedCount: feedIds.length - activeFeeds.length,
      jobs: queuedJobs,
      message: `Queued ${queuedJobs.length} imports for group`,
    });
  } catch (error) {
    console.error("Group import error:", error);
    return NextResponse.json({ error: "Failed to queue group import" }, { status: 500 });
  }
}
