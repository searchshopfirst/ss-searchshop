import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, searchQueries } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const topMakes = await db
      .select({
        make: vehicles.make,
        vertical: vehicles.vertical,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(vertical ? eq(vehicles.vertical, vertical) : undefined)
      .groupBy(vehicles.make, vehicles.vertical)
      .orderBy(desc(sql`count(*)`))
      .limit(10);

    const priceRanges = await db
      .select({
        vertical: vehicles.vertical,
        avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
        minPrice: sql<number>`min(${vehicles.advertisedPrice})::int`,
        maxPrice: sql<number>`max(${vehicles.advertisedPrice})::int`
      })
      .from(vehicles)
      .where(vertical ? eq(vehicles.vertical, vertical) : undefined)
      .groupBy(vehicles.vertical);

    return NextResponse.json({
      searches: [],
      makes: topMakes.map(m => ({ make: m.make, vertical: m.vertical, count: m.count })),
      priceRanges: priceRanges
    });
  } catch (error) {
    console.error("Trending data error:", error);
    return NextResponse.json({ searches: [], makes: [], priceRanges: [] });
  }
}
