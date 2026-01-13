import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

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

    const jobs = await db
      .select()
      .from(importJobs)
      .where(eq(importJobs.feedConfigId, id))
      .orderBy(desc(importJobs.createdAt))
      .limit(20);

    const result = jobs.map(j => ({
      id: j.id,
      feedId: id,
      status: j.status,
      totalRecords: j.totalRecords || 0,
      processedRecords: j.processedRecords || 0,
      successfulRecords: j.successfulRecords || 0,
      failedRecords: j.failedRecords || 0,
      vehiclesImported: j.successfulRecords || 0,
      startedAt: j.startedAt?.toISOString(),
      completedAt: j.completedAt?.toISOString(),
      createdAt: j.createdAt.toISOString(),
    }));

    return NextResponse.json({ importJobs: result });
  } catch (error) {
    console.error("Import jobs error:", error);
    return NextResponse.json({ importJobs: [] });
  }
}
