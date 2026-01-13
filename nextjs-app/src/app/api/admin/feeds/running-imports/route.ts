import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs, feedConfigs, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const runningJobs = await db
      .select({
        id: importJobs.id,
        feedId: importJobs.feedConfigId,
        status: importJobs.status,
        processedRecords: importJobs.processedRecords,
        totalRecords: importJobs.totalRecords,
        startedAt: importJobs.startedAt,
        createdAt: importJobs.createdAt,
      })
      .from(importJobs)
      .where(eq(importJobs.status, 'running'))
      .limit(20);

    const result = runningJobs.map(j => ({
      id: j.id,
      feedId: j.feedId,
      status: j.status,
      progress: j.processedRecords && j.totalRecords 
        ? Math.round((j.processedRecords / j.totalRecords) * 100)
        : 0,
      startedAt: j.startedAt?.toISOString() || j.createdAt.toISOString(),
      vehiclesProcessed: j.processedRecords || 0,
    }));

    return NextResponse.json({ 
      imports: result, 
      count: result.length,
      feedIds: result.map(r => r.feedId),
    });
  } catch (error) {
    console.error("Running imports error:", error);
    return NextResponse.json({ imports: [], count: 0, feedIds: [] });
  }
}
