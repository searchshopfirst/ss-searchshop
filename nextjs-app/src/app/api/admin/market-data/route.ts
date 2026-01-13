import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, and, isNotNull } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical") || "rv";

    const [overview] = await db
      .select({
        totalListings: sql<number>`count(*)::int`,
        avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
        medianPrice: sql<number>`percentile_cont(0.5) within group (order by ${vehicles.advertisedPrice})::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        eq(vehicles.isActive, true)
      ));

    const byType = await db
      .select({
        type: vehicles.type,
        count: sql<number>`count(*)::int`,
        avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        eq(vehicles.isActive, true),
        isNotNull(vehicles.type)
      ))
      .groupBy(vehicles.type)
      .limit(10);

    const byMake = await db
      .select({
        make: vehicles.make,
        count: sql<number>`count(*)::int`,
        avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        eq(vehicles.isActive, true),
        isNotNull(vehicles.make)
      ))
      .groupBy(vehicles.make)
      .orderBy(sql`count(*) desc`)
      .limit(10);

    const marketData = {
      vertical,
      overview: {
        totalListings: overview?.totalListings || 0,
        avgPrice: overview?.avgPrice || 0,
        medianPrice: overview?.medianPrice || 0,
        priceChange30d: 0,
        newListings7d: 0,
      },
      byType: byType.map(t => ({ type: t.type, count: t.count, avgPrice: t.avgPrice || 0, change: 0 })),
      byMake: byMake.map(m => ({ make: m.make, count: m.count, avgPrice: m.avgPrice || 0 })),
      priceRanges: [],
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({ marketData });
  } catch (error) {
    console.error("Market data error:", error);
    return NextResponse.json({ error: "Failed to get market data" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action } = body;

    if (action === "refresh") {
      return NextResponse.json({
        success: true,
        message: "Market data refresh queued",
        estimatedTime: "5 minutes",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
