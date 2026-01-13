import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs, feedConfigs } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const feedId = searchParams.get("feedId");
    const limit = parseInt(searchParams.get("limit") || "50");

    const jobs = await db
      .select({
        id: importJobs.id,
        feedId: importJobs.feedConfigId,
        feedType: feedConfigs.feedType,
        dealerId: feedConfigs.dealerId,
        status: importJobs.status,
        startedAt: importJobs.startedAt,
        completedAt: importJobs.completedAt,
        vehiclesProcessed: importJobs.processedRecords,
        vehiclesAdded: importJobs.successfulRecords,
        vehiclesUpdated: sql<number>`0`,
        vehiclesSkipped: importJobs.failedRecords,
        errors: importJobs.errorLog,
        totalRecords: importJobs.totalRecords,
      })
      .from(importJobs)
      .leftJoin(feedConfigs, eq(importJobs.feedConfigId, feedConfigs.id))
      .orderBy(desc(importJobs.createdAt))
      .limit(limit);

    let filtered = jobs;
    if (status) {
      filtered = filtered.filter((j) => j.status === status);
    }
    if (feedId) {
      filtered = filtered.filter((j) => j.feedId === feedId);
    }

    const stats = await db
      .select({
        total: sql<number>`count(*)::int`,
        running: sql<number>`count(*) filter (where ${importJobs.status} = 'running')::int`,
        completed: sql<number>`count(*) filter (where ${importJobs.status} = 'completed')::int`,
        failed: sql<number>`count(*) filter (where ${importJobs.status} = 'failed')::int`,
      })
      .from(importJobs);

    return NextResponse.json({
      jobs: filtered.map(j => ({
        ...j,
        feedName: `${j.feedType} Feed - ${j.dealerId?.slice(0, 8) || 'Unknown'}`,
        errors: j.errors ? JSON.parse(j.errors) : [],
        progress: j.totalRecords && j.vehiclesProcessed 
          ? Math.round((j.vehiclesProcessed / j.totalRecords) * 100) 
          : 0,
      })),
      stats: stats[0],
    });
  } catch (error) {
    console.error("Import jobs fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch jobs" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, jobId, feedId } = body;

    if (action === "start") {
      if (!feedId) {
        return NextResponse.json({ error: "feedId required" }, { status: 400 });
      }

      const job = await db
        .insert(importJobs)
        .values({
          feedConfigId: feedId,
          status: "pending",
        })
        .returning();

      return NextResponse.json({ job: job[0] });
    }

    if (action === "cancel") {
      if (!jobId) {
        return NextResponse.json({ error: "jobId required" }, { status: 400 });
      }

      await db
        .update(importJobs)
        .set({ status: "cancelled" as "failed", completedAt: new Date() })
        .where(eq(importJobs.id, jobId));

      return NextResponse.json({ success: true, jobId, status: "cancelled" });
    }

    if (action === "retry") {
      if (!jobId) {
        return NextResponse.json({ error: "jobId required" }, { status: 400 });
      }

      const original = await db
        .select({ feedConfigId: importJobs.feedConfigId })
        .from(importJobs)
        .where(eq(importJobs.id, jobId))
        .limit(1);

      if (original.length === 0) {
        return NextResponse.json({ error: "Job not found" }, { status: 404 });
      }

      const newJob = await db
        .insert(importJobs)
        .values({
          feedConfigId: original[0].feedConfigId,
          status: "pending",
        })
        .returning();

      return NextResponse.json({ job: newJob[0] });
    }

    if (action === "cleanup") {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      
      const deleted = await db
        .delete(importJobs)
        .where(sql`${importJobs.createdAt} < ${sevenDaysAgo}`)
        .returning({ id: importJobs.id });

      return NextResponse.json({
        success: true,
        cleaned: deleted.length,
        message: `Cleaned up ${deleted.length} jobs older than 7 days`,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Import job action error:", error);
    return NextResponse.json({ error: "Failed to process action" }, { status: 500 });
  }
}
