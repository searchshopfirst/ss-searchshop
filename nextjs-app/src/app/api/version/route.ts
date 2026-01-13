import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  try {
    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    return NextResponse.json({
      version: "2.0.0",
      name: "Searchshop Next.js",
      environment: process.env.NODE_ENV || "development",
      buildTime: process.env.BUILD_TIME || new Date().toISOString(),
      vehicleCount: count?.count || 0
    });
  } catch (error) {
    console.error("Version check error:", error);
    return NextResponse.json({
      version: "2.0.0",
      name: "Searchshop Next.js",
      environment: process.env.NODE_ENV || "development",
    });
  }
}
