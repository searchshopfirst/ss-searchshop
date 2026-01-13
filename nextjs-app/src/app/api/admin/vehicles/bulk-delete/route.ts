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
    const { vehicleIds } = body;

    if (!vehicleIds || !Array.isArray(vehicleIds) || vehicleIds.length === 0) {
      return NextResponse.json({ error: "Vehicle IDs required" }, { status: 400 });
    }

    const result = await db
      .delete(vehicles)
      .where(inArray(vehicles.id, vehicleIds))
      .returning({ id: vehicles.id });

    return NextResponse.json({
      success: true,
      deleted: result.length,
      deletedIds: result.map(r => r.id),
      deletedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Bulk delete error:", error);
    return NextResponse.json({ error: "Failed to delete vehicles" }, { status: 500 });
  }
}
