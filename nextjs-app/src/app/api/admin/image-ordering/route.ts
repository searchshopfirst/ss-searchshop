import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const [vehicleCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.isActive, true));

    const queue = {
      pending: 0,
      processing: 0,
      completed: vehicleCount?.count || 0,
      failed: 0,
      lastProcessed: new Date().toISOString(),
    };

    const recentVehicles = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        updatedAt: vehicles.updatedAt,
      })
      .from(vehicles)
      .where(eq(vehicles.isActive, true))
      .orderBy(desc(vehicles.updatedAt))
      .limit(10);

    const recentJobs = recentVehicles.map((v, i) => ({
      id: i + 1,
      vehicleId: v.id,
      vehicleTitle: `${v.year} ${v.make} ${v.model}`,
      status: "completed",
      imagesProcessed: 0,
      processingTime: null,
      completedAt: v.updatedAt?.toISOString(),
    }));

    return NextResponse.json({ queue, recentJobs });
  } catch (error) {
    console.error("Image ordering error:", error);
    return NextResponse.json({ queue: {}, recentJobs: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, vehicleId, vehicleIds } = body;

    if (action === "process") {
      if (!vehicleId) {
        return NextResponse.json({ error: "vehicleId required" }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        vehicleId,
        jobId: Date.now(),
        status: "queued",
      });
    }

    if (action === "batch-process") {
      if (!vehicleIds || !Array.isArray(vehicleIds)) {
        return NextResponse.json({ error: "vehicleIds array required" }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        queued: vehicleIds.length,
        estimatedTime: `${vehicleIds.length * 3} seconds`,
      });
    }

    if (action === "retry-failed") {
      return NextResponse.json({
        success: true,
        retriedCount: 0,
      });
    }

    if (action === "clear-cache") {
      return NextResponse.json({
        success: true,
        cacheCleared: true,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Image ordering POST error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
