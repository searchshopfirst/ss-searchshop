import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleIds, limit } = body;

    let count = limit || 100;
    if (vehicleIds?.length) {
      const vehiclesToAnalyze = await db
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(inArray(vehicles.id, vehicleIds));
      count = vehiclesToAnalyze.length;
    }

    return NextResponse.json({
      success: true,
      jobId: Date.now(),
      vehiclesToAnalyze: count,
      status: "queued"
    });
  } catch (error) {
    console.error("Bulk analyze error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
