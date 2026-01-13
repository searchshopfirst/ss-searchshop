import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, vehicleIds } = body;

    let count = 0;

    if (vehicleIds && vehicleIds.length > 0) {
      const [result] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(inArray(vehicles.id, vehicleIds));
      count = result?.count || 0;
    } else if (vertical) {
      const [result] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(eq(vehicles.vertical, vertical));
      count = result?.count || 0;
    } else {
      const [result] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles);
      count = result?.count || 0;
    }

    return NextResponse.json({
      success: true,
      jobId: Date.now(),
      vertical: vertical || "all",
      vehiclesToProcess: count,
      status: "queued"
    });
  } catch (error) {
    console.error("Recalculate error:", error);
    return NextResponse.json({ error: "Failed to queue recalculation" }, { status: 500 });
  }
}
