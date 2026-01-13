import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, isNotNull } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical } = body;

    const duplicateVins = await db
      .select({
        vin: vehicles.vin,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(isNotNull(vehicles.vin))
      .groupBy(vehicles.vin)
      .having(sql`count(*) > 1`)
      .limit(50);

    const duplicates = await Promise.all(
      duplicateVins.slice(0, 10).map(async (d) => {
        const vehicleList = await db
          .select({ id: vehicles.id, dealerId: vehicles.dealerId })
          .from(vehicles)
          .where(eq(vehicles.vin, d.vin!))
          .limit(5);
        return { vin: d.vin, vehicles: vehicleList };
      })
    );

    return NextResponse.json({
      duplicates,
      total: duplicateVins.length,
      vertical: vertical || "all"
    });
  } catch (error) {
    console.error("Find duplicates error:", error);
    return NextResponse.json({ duplicates: [], total: 0 });
  }
}
