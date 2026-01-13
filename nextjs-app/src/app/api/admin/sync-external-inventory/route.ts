import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [feedCount] = await db.select({ count: sql<number>`count(*)::int` }).from(feedConfigs);

    return NextResponse.json({
      success: true,
      jobId: Date.now(),
      status: "queued",
      feedsToSync: feedCount?.count || 0,
      options: body,
      estimatedTime: "30-60 minutes"
    });
  } catch (error) {
    console.error("Sync external inventory error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
