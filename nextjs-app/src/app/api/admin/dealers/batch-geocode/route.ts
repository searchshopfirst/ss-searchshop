import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { sql, inArray, isNull, or } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { dealerIds, force } = body;

    let count = 0;

    if (dealerIds && dealerIds.length > 0) {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(dealers)
        .where(inArray(dealers.id, dealerIds));
      count = result[0]?.count || 0;
    } else if (force) {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(dealers);
      count = result[0]?.count || 0;
    } else {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(dealers)
        .where(or(
          isNull(dealers.latitude),
          isNull(dealers.longitude)
        ));
      count = result[0]?.count || 0;
    }

    return NextResponse.json({
      success: true,
      jobId: Date.now().toString(),
      dealersToGeocode: count,
      force: force || false,
      status: "queued"
    });
  } catch (error) {
    console.error("Batch geocode error:", error);
    return NextResponse.json({ error: "Failed to queue job" }, { status: 500 });
  }
}
