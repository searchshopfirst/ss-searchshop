import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { primaryVehicleId, secondaryVehicleIds } = body;

    if (secondaryVehicleIds?.length) {
      await db
        .update(vehicles)
        .set({ isActive: false })
        .where(inArray(vehicles.id, secondaryVehicleIds));
    }

    return NextResponse.json({
      success: true,
      primaryVehicleId,
      mergedCount: secondaryVehicleIds?.length || 0,
      mergedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Merge vehicles error:", error);
    return NextResponse.json({ error: "Failed to merge" }, { status: 500 });
  }
}
