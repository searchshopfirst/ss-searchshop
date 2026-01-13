import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc, and, or, isNull } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "10");

    const vehicleList = await db.select().from(vehicles).where(and(
      eq(vehicles.vertical, vertical),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, "In Stock"), isNull(vehicles.status)),
      sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
      or(
        sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
        sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
      )
    )).orderBy(desc(vehicles.createdAt)).limit(limit);

    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.vertical, vertical));

    const withPriceDrops = vehicleList.map(v => ({
      ...v,
      previousPrice: v.retailPrice || null,
      savings: v.retailPrice && v.advertisedPrice ? v.retailPrice - v.advertisedPrice : 0
    }));

    return NextResponse.json({ vertical, vehicles: withPriceDrops, total: total?.count || 0 });
  } catch (error) {
    console.error("Price drops error:", error);
    return NextResponse.json({ vertical: (await params).vertical, vehicles: [], total: 0 });
  }
}
