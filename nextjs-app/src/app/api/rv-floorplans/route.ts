import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const model = searchParams.get("model");
    const make = searchParams.get("make");

    const conditions = [
      eq(vehicles.isActive, true),
      eq(vehicles.status, 'In Stock'),
      ilike(vehicles.vertical, 'rv'),
      sql`${vehicles.floorplan} IS NOT NULL AND ${vehicles.floorplan} != ''`,
    ];

    if (model) {
      conditions.push(ilike(vehicles.model, model));
    }
    if (make) {
      conditions.push(ilike(vehicles.make, make));
    }

    const floorplans = await db
      .select({
        name: vehicles.floorplan,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.floorplan)
      .orderBy(sql`count(*) DESC`)
      .limit(100);

    const result = floorplans.map((f, i) => ({
      id: i + 1,
      name: f.name,
      count: f.count,
    }));

    return NextResponse.json({ floorplans: result });
  } catch (error) {
    console.error("RV floorplans error:", error);
    return NextResponse.json({ floorplans: [] });
  }
}
