import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs, importJobs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// Helper to trigger auto-processing after queuing
async function triggerAutoProcess() {
  try {
    const baseUrl = process.env.NEXTAUTH_URL || process.env.REPLIT_DOMAINS?.split(',')[0] || 'http://localhost:5000';
    const url = baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`;
    
    // Fire and forget - don't await, let it process in background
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
    
    // Parse body safely - it may be empty
    let body = {};
    try {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch {
      // Empty body is fine
    }

    const [feed] = await db
      .select()
      .from(feedConfigs)
      .where(eq(feedConfigs.id, id))
      .limit(1);

    if (!feed) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    const [job] = await db
      .insert(importJobs)
      .values({
        feedConfigId: id,
        status: "pending",
        totalRecords: 0,
        processedRecords: 0,
        successfulRecords: 0,
        failedRecords: 0,
      })
      .returning();

    // Auto-trigger processing (fire and forget)
    triggerAutoProcess();

    return NextResponse.json({
      jobId: job.id,
      feedId: id,
      status: "queued",
      options: body,
      queuedAt: new Date().toISOString(),
      autoProcessing: true
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ error: "Failed to queue import" }, { status: 500 });
  }
}
