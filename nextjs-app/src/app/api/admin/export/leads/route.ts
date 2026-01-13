import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { format, dateRange } = body;

    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(leads);

    return NextResponse.json({
      success: true,
      exportId: Date.now(),
      format: format || "csv",
      dateRange,
      status: "queued",
      estimatedRecords: count?.count || 0
    });
  } catch (error) {
    console.error("Export leads error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
