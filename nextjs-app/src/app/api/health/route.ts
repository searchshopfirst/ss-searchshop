import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  try {
    const [dbCheck] = await db.select({ count: sql<number>`1` }).from(vehicles).limit(1);

    const health = {
      status: "ok",
      database: dbCheck ? "connected" : "error",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: {
        used: process.memoryUsage().heapUsed,
        total: process.memoryUsage().heapTotal,
      },
    };

    return NextResponse.json(health);
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json({
      status: "error",
      database: "disconnected",
      timestamp: new Date().toISOString()
    }, { status: 503 });
  }
}
