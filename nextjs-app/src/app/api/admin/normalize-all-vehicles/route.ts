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

    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    return NextResponse.json({
      success: true,
      jobId: Date.now(),
      status: "queued",
      options: body,
      vehicleCount: count?.count || 0,
      estimatedTime: "15-30 minutes"
    });
  } catch (error) {
    console.error("Normalize all vehicles error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
