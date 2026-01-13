import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleIds, dealerId } = body;

    if (!vehicleIds || !Array.isArray(vehicleIds) || vehicleIds.length === 0) {
      return NextResponse.json({ error: "Vehicle IDs required" }, { status: 400 });
    }

    if (!dealerId) {
      return NextResponse.json({ error: "Dealer ID required" }, { status: 400 });
    }

    const result = await db
      .update(vehicles)
      .set({ 
        dealerId,
        updatedAt: new Date()
      })
      .where(inArray(vehicles.id, vehicleIds))
      .returning({ id: vehicles.id });

    return NextResponse.json({
      success: true,
      reassigned: result.length,
      dealerId,
      reassignedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Reassign error:", error);
    return NextResponse.json({ error: "Failed to reassign vehicles" }, { status: 500 });
  }
}
