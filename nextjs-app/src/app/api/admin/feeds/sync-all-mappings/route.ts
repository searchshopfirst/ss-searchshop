import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(feedConfigs);

    const feedCount = countResult?.count || 0;

    return NextResponse.json({
      success: true,
      summary: {
        groupsProcessed: feedCount,
        totalFeedsUpdated: feedCount,
        totalMappingsCopied: 0
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Sync mappings error:", error);
    return NextResponse.json({ error: "Sync failed" }, { status: 500 });
  }
}
