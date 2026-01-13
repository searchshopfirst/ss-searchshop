import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, inArray, isNull } from "drizzle-orm";
import { invalidateNormalizationOverviewCache } from "@/app/api/admin/normalization-overview/route";
import { invalidateNotLiveBreakdownCache } from "@/app/api/admin/not-live-breakdown/route";

const BATCH_SIZE = 1000;

async function handleFlush(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let vertical: string | undefined;
    let dealerId: string | undefined;
    
    // Try to parse body if present
    try {
      const body = await request.json();
      vertical = body.vertical;
      dealerId = body.dealerId;
    } catch {
      // No body - flush all scraper records
    }

    // Only flush SCRAPER vehicles (those without feedConfigId)
    // Feed vehicles are preserved
    // Note: We DELETE records (not just set inactive) so next import creates fresh records
    const conditions = [
      isNull(vehicles.feedConfigId)  // Only scraper records (no feedConfigId)
    ];
    if (vertical && vertical !== "all") {
      conditions.push(eq(vehicles.vertical, vertical));
    }
    if (dealerId) {
      conditions.push(eq(vehicles.dealerId, dealerId));
    }

    // Get total count first
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));
    
    const totalCount = countResult?.count || 0;
    let processedCount = 0;

    console.log(`[Flush] Starting DELETE of ${totalCount} scraper vehicles in batches of ${BATCH_SIZE}`);

    // Process in batches to avoid timeout
    while (processedCount < totalCount) {
      // Get batch of vehicle IDs
      const batch = await db
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(and(...conditions))
        .limit(BATCH_SIZE);

      if (batch.length === 0) break;

      const ids = batch.map(v => v.id);

      // DELETE this batch permanently
      await db
        .delete(vehicles)
        .where(inArray(vehicles.id, ids));

      processedCount += batch.length;
      console.log(`[Flush] Deleted ${processedCount}/${totalCount} vehicles`);
    }

    console.log(`[Flush] Complete - permanently deleted ${processedCount} scraper vehicles`);

    // Invalidate caches so stats update immediately
    invalidateNormalizationOverviewCache();
    invalidateNotLiveBreakdownCache();

    return NextResponse.json({
      success: true,
      flushed: {
        vehicles: processedCount,
        images: 0,
        vertical: vertical || "all",
        dealerId: dealerId || null
      },
      deletedCount: processedCount
    });
  } catch (error) {
    console.error("Flush error:", error);
    return NextResponse.json({ error: "Failed to flush" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return handleFlush(request);
}

export async function DELETE(request: Request) {
  return handleFlush(request);
}
