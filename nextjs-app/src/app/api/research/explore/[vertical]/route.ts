import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const topTypes = await db.select({ type: vehicles.type, count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.vertical, vertical)).groupBy(vehicles.type).orderBy(desc(sql`count(*)`)).limit(5);
    const topMakes = await db.select({ make: vehicles.make, count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.vertical, vertical)).groupBy(vehicles.make).orderBy(desc(sql`count(*)`)).limit(5);

    return NextResponse.json({
      vertical,
      explore: {
        featuredCategories: topTypes.map(t => t.type).filter(Boolean),
        topBrands: topMakes.map(m => m.make).filter(Boolean),
        priceRanges: []
      }
    });
  } catch (error) {
    console.error("Explore error:", error);
    return NextResponse.json({ vertical: (await params).vertical, explore: {} });
  }
}
