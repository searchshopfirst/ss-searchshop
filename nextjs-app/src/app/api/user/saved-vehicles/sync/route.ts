import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { savedVehicles } from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleIds } = body;

    if (!vehicleIds || !Array.isArray(vehicleIds)) {
      return NextResponse.json({ error: "vehicleIds array required" }, { status: 400 });
    }

    const existing = await db
      .select({ vehicleId: savedVehicles.vehicleId })
      .from(savedVehicles)
      .where(eq(savedVehicles.userId, session.user.id));

    const existingIds = new Set(existing.map(e => e.vehicleId));
    const toAdd = vehicleIds.filter((id: string) => !existingIds.has(id));

    if (toAdd.length > 0) {
      await db
        .insert(savedVehicles)
        .values(toAdd.map((vehicleId: string) => ({
          userId: session.user.id,
          vehicleId,
        })))
        .onConflictDoNothing();
    }

    return NextResponse.json({
      success: true,
      synced: toAdd.length,
      total: vehicleIds.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Sync error:", error);
    return NextResponse.json({ error: "Sync failed" }, { status: 500 });
  }
}
