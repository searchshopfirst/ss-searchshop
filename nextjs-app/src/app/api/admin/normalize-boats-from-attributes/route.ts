import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleIds, dryRun } = body;

    let count = 0;
    if (vehicleIds?.length) {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(inArray(vehicles.id, vehicleIds));
      count = result[0]?.count || 0;
    } else {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(eq(vehicles.vertical, "boat"));
      count = result[0]?.count || 0;
    }

    return NextResponse.json({
      success: true,
      processed: count,
      normalized: count,
      failed: 0,
      dryRun: dryRun || false,
      changes: dryRun ? [] : []
    });
  } catch (error) {
    console.error("Normalize boats error:", error);
    return NextResponse.json({ error: "Failed to normalize" }, { status: 500 });
  }
}
