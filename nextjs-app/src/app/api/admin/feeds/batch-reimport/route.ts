import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs, feedConfigs } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { feedIds } = body;

    if (!feedIds || !Array.isArray(feedIds) || feedIds.length === 0) {
      return NextResponse.json({ error: "feedIds array required" }, { status: 400 });
    }

    const feeds = await db
      .select({ id: feedConfigs.id })
      .from(feedConfigs)
      .where(inArray(feedConfigs.id, feedIds));

    const jobs = await db
      .insert(importJobs)
      .values(feeds.map(f => ({
        feedConfigId: f.id,
        status: "pending" as const,
        totalRecords: 0,
        processedRecords: 0,
        successfulRecords: 0,
        failedRecords: 0,
      })))
      .returning();

    return NextResponse.json({
      success: true,
      jobIds: jobs.map(j => j.id),
      feedsQueued: jobs.length,
      status: "queued",
      queuedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Batch reimport error:", error);
    return NextResponse.json({ error: "Failed to queue imports" }, { status: 500 });
  }
}
