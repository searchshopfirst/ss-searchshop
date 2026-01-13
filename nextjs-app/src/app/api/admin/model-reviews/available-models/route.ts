import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const conditions = [
      eq(vehicles.isActive, true),
      sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`,
      sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`
    ];

    if (vertical) {
      conditions.push(ilike(vehicles.vertical, vertical));
    }

    const models = await db
      .select({
        make: vehicles.make,
        model: vehicles.model,
        vertical: vehicles.vertical,
        vehicleCount: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.make, vehicles.model, vehicles.vertical)
      .orderBy(sql`count(*) DESC`)
      .limit(200);

    const result = models.map(m => ({
      make: m.make,
      model: m.model,
      vertical: m.vertical,
      hasReview: false,
      vehicleCount: m.vehicleCount,
    }));

    return NextResponse.json({ models: result });
  } catch (error) {
    console.error("Available models error:", error);
    return NextResponse.json({ models: [] });
  }
}
