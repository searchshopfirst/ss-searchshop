import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { format, filters } = body;

    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    return NextResponse.json({
      success: true,
      exportId: Date.now(),
      format: format || "csv",
      filters,
      status: "queued",
      estimatedRecords: count?.count || 0
    });
  } catch (error) {
    console.error("Export vehicles error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
