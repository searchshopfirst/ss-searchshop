import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    let jobs;
    if (status) {
      jobs = await db
        .select()
        .from(importJobs)
        .where(sql`${importJobs.status} = ${status}`)
        .orderBy(desc(importJobs.createdAt))
        .limit(50);
    } else {
      jobs = await db
        .select()
        .from(importJobs)
        .orderBy(desc(importJobs.createdAt))
        .limit(50);
    }

    return NextResponse.json({ jobs });
  } catch (error) {
    console.error("Get jobs error:", error);
    return NextResponse.json({ jobs: [] });
  }
}
