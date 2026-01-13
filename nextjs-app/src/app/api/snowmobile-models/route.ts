import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const make = searchParams.get("make");

    const conditions = [
      sql`LOWER(${vehicles.vertical}) = 'snowmobile'`,
      eq(vehicles.isActive, true),
      eq(vehicles.status, 'In Stock'),
      sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`,
    ];

    if (make) {
      conditions.push(ilike(vehicles.make, make));
    }

    const models = await db
      .select({
        name: vehicles.model,
        make: vehicles.make,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.model, vehicles.make)
      .orderBy(sql`count(*) DESC`);

    const result = models.map((m, i) => ({
      id: i + 1,
      name: m.name,
      make: m.make,
      count: m.count,
    }));

    return NextResponse.json({ models: result });
  } catch (error) {
    console.error("Snowmobile models fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch snowmobile models" }, { status: 500 });
  }
}
