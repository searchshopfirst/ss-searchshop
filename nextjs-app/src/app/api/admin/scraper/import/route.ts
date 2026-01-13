import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperImportLogs, vehicles } from "@/lib/db/schema";
import { eq, desc, and, isNotNull, sql, isNull, or } from "drizzle-orm";
import { processScraperImport, resumePartialImport } from "@/lib/services/import-processor";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { vertical = "rv", dealer, limit = 500, mode = "auto", flushBeforeImport = false } = body;

    // Handle flush before import - delete all scraper vehicles (no feedConfigId = scraper-sourced)
    if (flushBeforeImport) {
      console.log(`[IMPORT] Flushing all scraper vehicles before import...`);
      const deleteResult = await db
        .delete(vehicles)
        .where(isNull(vehicles.feedConfigId));
      console.log(`[IMPORT] Flushed scraper vehicles (feedConfigId IS NULL), starting fresh import`);
    }

    // Check for the most recent partial import that can be resumed
    // Support both cursor-based (lastCursor) and offset-based (lastOffset) pagination
    const [latestPartial] = await db
      .select()
      .from(scraperImportLogs)
      .where(
        and(
          eq(scraperImportLogs.status, "partial"),
          sql`${scraperImportLogs.importSettings}->>'canResume' = 'true'`,
          // Accept either lastCursor OR lastOffset for resume
          sql`(${scraperImportLogs.importSettings}->>'lastCursor' IS NOT NULL OR ${scraperImportLogs.importSettings}->>'lastOffset' IS NOT NULL)`,
          // Only scraper imports (no feedType)
          sql`(${scraperImportLogs.importSettings}->>'feedType' IS NULL OR ${scraperImportLogs.importSettings}->>'feedType' = '')`
        )
      )
      .orderBy(desc(scraperImportLogs.createdAt))
      .limit(1);

    // If there's a resumable partial import and mode is not explicitly "fresh", resume it
    if (latestPartial && mode !== "fresh") {
      const settings = latestPartial.importSettings as any || {};
      const resumePoint = settings.lastCursor || settings.lastOffset || 'unknown';
      console.log(`[IMPORT] Found partial import ${latestPartial.id} with ${latestPartial.vehiclesProcessed} records at offset/cursor ${resumePoint}. Auto-resuming...`);

      // Create new log entry with the existing counts from the partial import
      const [newLog] = await db
        .insert(scraperImportLogs)
        .values({
          status: "running",
          startedAt: new Date(),
          vehiclesProcessed: latestPartial.vehiclesProcessed || 0,
          vehiclesCreated: latestPartial.vehiclesCreated || 0,
          vehiclesUpdated: latestPartial.vehiclesUpdated || 0,
          vehiclesSkipped: latestPartial.vehiclesSkipped || 0,
          vehiclesFailed: latestPartial.vehiclesFailed || 0,
          importedBy: session.user.id || null,
          importSettings: { 
            ...settings,
            resumedFrom: latestPartial.id 
          } as any,
        })
        .returning();

      // Fire and forget - resume the import
      resumePartialImport(latestPartial.id, newLog.id).catch(error => {
        console.error("[RESUME IMPORT] Background resume failed:", error);
        db.update(scraperImportLogs)
          .set({ 
            status: "partial", 
            errorMessage: error.message,
            completedAt: new Date()
          })
          .where(eq(scraperImportLogs.id, newLog.id))
          .catch(console.error);
      });

      return NextResponse.json({
        importId: newLog.id,
        success: true,
        resumed: true,
        resumedFrom: latestPartial.id,
        startingFrom: {
          cursor: settings.lastCursor,
          offset: settings.lastOffset,
          page: settings.pageNumber,
          processed: latestPartial.vehiclesProcessed,
          created: latestPartial.vehiclesCreated,
          updated: latestPartial.vehiclesUpdated,
        },
        message: `Resuming from ${latestPartial.vehiclesProcessed} records (page ${settings.pageNumber})`,
        status: "running",
      });
    }

    // No partial import to resume - start fresh
    console.log(`[IMPORT] Starting fresh import (mode=${mode}, no partial import found)`);

    // Create a log entry immediately so the frontend can track it
    const [logEntry] = await db
      .insert(scraperImportLogs)
      .values({
        status: "running",
        startedAt: new Date(),
        vehiclesProcessed: 0,
        vehiclesCreated: 0,
        vehiclesUpdated: 0,
        vehiclesSkipped: 0,
        vehiclesFailed: 0,
        importedBy: session.user.id || null,
        importSettings: { vertical, dealer, limit, mode } as any,
      })
      .returning();

    // Start the import in the background (fire and forget)
    processScraperImport({
      importId: logEntry.id,
      vertical,
      dealer,
      limit,
      userId: session.user.id,
    }).catch(error => {
      console.error("[SCRAPER IMPORT] Background import failed:", error);
      // Update the log entry with the error
      db.update(scraperImportLogs)
        .set({
          status: "partial",
          errorMessage: error.message,
          completedAt: new Date(),
        })
        .where(eq(scraperImportLogs.id, logEntry.id))
        .catch(console.error);
    });

    return NextResponse.json({
      importId: logEntry.id,
      success: true,
      resumed: false,
      message: "Import started from beginning",
      status: "running",
    });
  } catch (error: any) {
    console.error("Start import error:", error);
    return NextResponse.json(
      { error: "Failed to start import", details: error.message },
      { status: 500 }
    );
  }
}
