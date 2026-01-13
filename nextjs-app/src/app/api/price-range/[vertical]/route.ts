import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, and, isNotNull, gte, lt } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const [stats] = await db.select({
      min: sql<number>`min(${vehicles.advertisedPrice})::int`,
      max: sql<number>`max(${vehicles.advertisedPrice})::int`
    }).from(vehicles).where(and(eq(vehicles.vertical, vertical), isNotNull(vehicles.advertisedPrice)));

    const buckets = [
      { min: 0, max: 50000 },
      { min: 50000, max: 100000 },
      { min: 100000, max: 200000 },
      { min: 200000, max: 500000 },
      { min: 500000, max: 10000000 }
    ];

    const bucketCounts = await Promise.all(buckets.map(async (bucket) => {
      const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(and(eq(vehicles.vertical, vertical), gte(vehicles.advertisedPrice, bucket.min), lt(vehicles.advertisedPrice, bucket.max)));
      return { ...bucket, count: count?.count || 0 };
    }));

    return NextResponse.json({
      vertical,
      priceRange: {
        min: stats?.min || 0,
        max: stats?.max || 0,
        buckets: bucketCounts.filter(b => b.count > 0)
      }
    });
  } catch (error) {
    console.error("Price range error:", error);
    return NextResponse.json({ vertical: (await params).vertical, priceRange: { min: 0, max: 0, buckets: [] } });
  }
}
