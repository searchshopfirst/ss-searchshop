import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ feedId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { feedId } = await params;

    const jobs = await db
      .select()
      .from(importJobs)
      .where(eq(importJobs.feedConfigId, feedId))
      .orderBy(desc(importJobs.createdAt))
      .limit(20);

    const result = jobs.map(j => ({
      id: j.id,
      status: j.status,
      startedAt: j.startedAt?.toISOString(),
      completedAt: j.completedAt?.toISOString(),
      vehiclesProcessed: j.processedRecords || 0,
      vehiclesImported: j.successfulRecords || 0,
    }));

    return NextResponse.json({ feedId, jobs: result });
  } catch (error) {
    console.error("Feed jobs error:", error);
    return NextResponse.json({ feedId: (await params).feedId, jobs: [] });
  }
}
