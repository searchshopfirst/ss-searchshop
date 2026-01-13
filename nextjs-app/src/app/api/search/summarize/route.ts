import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, and, gte, lte } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vertical, filters } = body;

    const conditions = [eq(vehicles.isActive, true)];
    if (vertical) {
      conditions.push(eq(vehicles.vertical, vertical));
    }

    const [stats] = await db
      .select({
        count: sql<number>`count(*)::int`,
        avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
        minPrice: sql<number>`min(${vehicles.advertisedPrice})::int`,
        maxPrice: sql<number>`max(${vehicles.advertisedPrice})::int`,
      })
      .from(vehicles)
      .where(and(...conditions));

    const topMakes = await db
      .select({
        make: vehicles.make,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.make)
      .orderBy(sql`count(*) desc`)
      .limit(5);

    const topTypes = await db
      .select({
        type: vehicles.type,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.type)
      .orderBy(sql`count(*) desc`)
      .limit(5);

    const yearDist = await db
      .select({
        year: vehicles.year,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(...conditions))
      .groupBy(vehicles.year)
      .orderBy(sql`${vehicles.year} desc`)
      .limit(5);

    const yearDistribution: Record<string, number> = {};
    yearDist.forEach(y => {
      if (y.year) yearDistribution[String(y.year)] = y.count;
    });

    const summary = {
      totalResults: stats?.count || 0,
      priceRange: {
        min: stats?.minPrice || 0,
        max: stats?.maxPrice || 0,
        average: stats?.avgPrice || 0,
        median: stats?.avgPrice || 0,
      },
      topMakes: topMakes.filter(m => m.make).map(m => ({ make: m.make!, count: m.count })),
      topTypes: topTypes.filter(t => t.type).map(t => ({ type: t.type!, count: t.count })),
      yearDistribution,
      insights: [
        `Average price is $${(stats?.avgPrice || 0).toLocaleString()} across all results`,
        topMakes[0]?.make ? `${topMakes[0].make} has the most listings in this search` : "",
        yearDist[0]?.year ? `Majority of vehicles are ${yearDist[0].year} models` : "",
      ].filter(Boolean)
    };

    return NextResponse.json({ summary });
  } catch (error) {
    console.error("Summarize error:", error);
    return NextResponse.json({ summary: {} });
  }
}
