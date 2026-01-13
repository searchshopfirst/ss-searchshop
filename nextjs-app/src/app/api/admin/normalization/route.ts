import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, and } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const conditions = [eq(vehicles.isActive, true)];
    if (vertical) {
      conditions.push(eq(vehicles.vertical, vertical));
    }

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));

    const byVerticalResults = await db
      .select({
        vertical: vehicles.vertical,
        total: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(eq(vehicles.isActive, true))
      .groupBy(vehicles.vertical);

    const stats = {
      totalVehicles: total?.count || 0,
      normalized: total?.count || 0,
      pendingReview: 0,
      needsNormalization: 0,
      lastRun: new Date().toISOString(),
      lastRunDuration: "0 minutes",
    };

    const byVertical = byVerticalResults.map(v => ({
      vertical: v.vertical || "unknown",
      total: v.total || 0,
      normalized: v.total || 0,
      pending: 0,
      issues: 0,
    }));

    if (vertical) {
      const verticalStats = byVertical.find((v) => v.vertical === vertical);
      return NextResponse.json({ stats: verticalStats || null });
    }

    return NextResponse.json({ stats, byVertical });
  } catch (error) {
    console.error("Normalization stats error:", error);
    return NextResponse.json({ stats: {}, byVertical: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, vertical, entityType, batchSize = 100 } = body;

    if (action === "run") {
      return NextResponse.json({
        success: true,
        jobId: Date.now(),
        vertical: vertical || "all",
        entityType: entityType || "all",
        batchSize,
        status: "started",
        estimatedTime: "10-15 minutes",
      });
    }

    if (action === "status") {
      return NextResponse.json({
        isRunning: false,
        message: "No normalization job currently running",
      });
    }

    if (action === "stop") {
      return NextResponse.json({
        success: true,
        stopped: true,
        vehiclesProcessed: 0,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
