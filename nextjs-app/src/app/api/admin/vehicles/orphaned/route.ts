import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { sql, isNull, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    const orphanedVehicles = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
        dealerId: vehicles.dealerId,
        vertical: vehicles.vertical,
        createdAt: vehicles.createdAt,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(sql`${dealers.id} IS NULL OR ${vehicles.dealerId} IS NULL`)
      .limit(limit)
      .offset(offset);

    const totalResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(sql`${dealers.id} IS NULL OR ${vehicles.dealerId} IS NULL`);

    const vehiclesWithReason = orphanedVehicles.map(v => ({
      ...v,
      reason: v.dealerId ? "Dealer deleted" : "No dealer assigned"
    }));

    return NextResponse.json({ 
      vehicles: vehiclesWithReason, 
      total: totalResult[0]?.count || 0 
    });
  } catch (error) {
    console.error("Orphaned vehicles fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch orphaned vehicles" }, { status: 500 });
  }
}
