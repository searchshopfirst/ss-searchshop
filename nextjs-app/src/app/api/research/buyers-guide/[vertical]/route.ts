import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const [stats] = await db
      .select({
        count: sql<number>`count(*)::int`,
        avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
        minPrice: sql<number>`min(${vehicles.advertisedPrice})::int`,
        maxPrice: sql<number>`max(${vehicles.advertisedPrice})::int`
      })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical));

    return NextResponse.json({
      vertical,
      guide: {
        title: `${vertical.toUpperCase()} Buyer's Guide`,
        stats: stats || { count: 0, avgPrice: 0, minPrice: 0, maxPrice: 0 },
        sections: [
          { title: "What to Look For", content: "Guide content..." },
          { title: "Price Ranges", content: `Average price: $${(stats?.avgPrice || 0).toLocaleString()}` },
          { title: "Top Brands", content: "Brand overview..." },
        ],
        lastUpdated: new Date().toISOString().split("T")[0]
      }
    });
  } catch (error) {
    console.error("Buyers guide error:", error);
    return NextResponse.json({ vertical: (await params).vertical, guide: null });
  }
}
