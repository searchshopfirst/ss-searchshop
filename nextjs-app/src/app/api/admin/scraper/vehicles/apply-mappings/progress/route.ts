import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId");

    if (jobId) {
      const [job] = await db
        .select()
        .from(importJobs)
        .where(eq(importJobs.id, jobId))
        .limit(1);

      if (job) {
        const progress = job.totalRecords 
          ? Math.round((job.processedRecords || 0) / job.totalRecords * 100)
          : 0;

        return NextResponse.json({
          jobId,
          status: job.status,
          progress,
          total: job.totalRecords || 0,
          processed: job.processedRecords || 0,
          errors: job.failedRecords || 0
        });
      }
    }

    return NextResponse.json({
      jobId,
      status: "completed",
      progress: 100,
      total: 0,
      processed: 0,
      errors: 0
    });
  } catch (error) {
    console.error("Get progress error:", error);
    return NextResponse.json({ status: "error", progress: 0 });
  }
}
