import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, force } = body;

    let count = 0;
    if (vertical) {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(eq(vehicles.vertical, vertical));
      count = result[0]?.count || 0;
    } else {
      const result = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
      count = result[0]?.count || 0;
    }

    return NextResponse.json({
      success: true,
      jobId: Date.now(),
      vertical: vertical || "all",
      force: force || false,
      status: "queued",
      estimatedVehicles: count
    });
  } catch (error) {
    console.error("Reindex search error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
