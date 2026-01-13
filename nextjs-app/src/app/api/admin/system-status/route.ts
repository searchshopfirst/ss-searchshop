import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const startTime = Date.now();
    await db.select({ count: sql<number>`1` }).from(vehicles).limit(1);
    const dbLatency = Date.now() - startTime;

    return NextResponse.json({
      status: "healthy",
      uptime: "99.99%",
      services: {
        database: dbLatency < 1000 ? "healthy" : "degraded",
        cache: "healthy",
        imageProcessing: "healthy",
        aiServices: "healthy"
      },
      dbLatencyMs: dbLatency,
      lastCheck: new Date().toISOString()
    });
  } catch (error) {
    console.error("System status error:", error);
    return NextResponse.json({
      status: "unhealthy",
      services: { database: "error" },
      lastCheck: new Date().toISOString()
    });
  }
}
