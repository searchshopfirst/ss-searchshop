import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, and } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, force } = body;

    const conditions = [eq(vehicles.isActive, true)];
    if (vertical && vertical !== "all") {
      conditions.push(eq(vehicles.vertical, vertical));
    }

    const [count] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));

    return NextResponse.json({
      success: true,
      jobId: Date.now(),
      vertical: vertical || "all",
      force: force || false,
      status: "queued",
      estimatedVehicles: count?.count || 0
    });
  } catch (error) {
    console.error("Backfill error:", error);
    return NextResponse.json({ error: "Failed to start backfill" }, { status: 500 });
  }
}
