import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [pending] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(importJobs)
      .where(eq(importJobs.status, "pending"));

    const [completed] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(importJobs)
      .where(eq(importJobs.status, "completed"));

    const [failed] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(importJobs)
      .where(eq(importJobs.status, "failed"));

    const queues = [
      { 
        name: "imports", 
        pending: pending?.count || 0, 
        processing: 0, 
        completed: completed?.count || 0, 
        failed: failed?.count || 0 
      }
    ];

    return NextResponse.json({ queues });
  } catch (error) {
    console.error("Get queues error:", error);
    return NextResponse.json({ queues: [] });
  }
}
