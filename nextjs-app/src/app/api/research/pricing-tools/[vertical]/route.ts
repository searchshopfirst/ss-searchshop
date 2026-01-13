import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, and, isNotNull } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const [stats] = await db.select({
      count: sql<number>`count(*)::int`,
      avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`
    }).from(vehicles).where(and(eq(vehicles.vertical, vertical), isNotNull(vehicles.advertisedPrice)));

    return NextResponse.json({
      vertical,
      pricingTools: {
        averagePrices: {
          all: stats?.avgPrice || 0
        },
        totalListings: stats?.count || 0,
        marketTrends: "Market data based on current inventory"
      }
    });
  } catch (error) {
    console.error("Pricing tools error:", error);
    return NextResponse.json({ vertical: (await params).vertical, pricingTools: {} });
  }
}
