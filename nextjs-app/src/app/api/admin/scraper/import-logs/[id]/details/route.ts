import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [log] = await db
      .select()
      .from(scraperImportLogs)
      .where(eq(scraperImportLogs.id, id))
      .limit(1);

    if (!log) {
      return NextResponse.json({ error: "Log not found" }, { status: 404 });
    }

    const settings = log.importSettings as any || {};
    const errorDetails = log.errorDetails as any || {};
    
    const feedName = settings.feedName || "Scraper Import";

    return NextResponse.json({
      summary: {
        vehiclesProcessed: log.vehiclesProcessed || 0,
        vehiclesCreated: log.vehiclesCreated || 0,
        vehiclesUpdated: log.vehiclesUpdated || 0,
        vehiclesSkipped: log.vehiclesSkipped || 0,
        vehiclesFailed: log.vehiclesFailed || 0,
        totalDealersAffected: 0,
      },
      soldVehiclesCount: 0,
      dealerStats: [],
      errorTracking: {
        totalErrors: errorDetails.totalErrorCount || 0,
        errorTypeSummary: errorDetails.errorTypeSummary || {},
        recentErrors: errorDetails.errors || [],
      },
      importSettings: {
        feedName,
        dealer: settings.dealer,
        vertical: settings.vertical,
        limit: settings.limit,
        pageNumber: settings.pageNumber,
        lastCursor: settings.lastCursor,
        canResume: settings.canResume,
      },
      metadata: {
        id: log.id,
        status: log.status,
        errorMessage: log.errorMessage,
        startedAt: log.startedAt?.toISOString(),
        completedAt: log.completedAt?.toISOString(),
        totalCountBefore: log.totalCountBefore,
        totalCountAfter: log.totalCountAfter,
      }
    });
  } catch (error) {
    console.error("Get import log details error:", error);
    return NextResponse.json({ error: "Failed to get details" }, { status: 500 });
  }
}
