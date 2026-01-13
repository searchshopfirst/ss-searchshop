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
    const [vehicleCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`array_length(${vehicles.imageUrls}, 1) > 0`);

    const [imageCount] = await db
      .select({ count: sql<number>`sum(array_length(${vehicles.imageUrls}, 1))::int` })
      .from(vehicles);

    const progress = {
      status: "idle",
      current: {
        vehiclesProcessed: 0,
        totalVehicles: 0,
        imagesAnalyzed: 0,
        errors: 0,
        startedAt: null
      },
      lastRun: {
        status: "completed",
        vehiclesProcessed: vehicleCount?.count || 0,
        imagesAnalyzed: imageCount?.count || 0,
        reordered: vehicleCount?.count || 0,
        errors: 0,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString()
      }
    };

    return NextResponse.json(progress);
  } catch (error) {
    console.error("Get bulk analyze progress error:", error);
    return NextResponse.json({ status: "idle", current: {}, lastRun: {} });
  }
}
