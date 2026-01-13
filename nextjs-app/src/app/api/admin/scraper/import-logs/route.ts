import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { eq, desc, and, sql, lt } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    // Auto-detect and mark stale "running" imports as "partial"
    // An import is considered stale if it's been "running" for more than 30 minutes
    // without completing (meaning the background process died or is stuck)
    // Increased from 5 minutes because large imports can legitimately take 30+ minutes
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    
    const staleImports = await db
      .update(scraperImportLogs)
      .set({
        status: "partial",
        completedAt: new Date(),
        errorMessage: "Import process interrupted - workflow restarted. Can be resumed.",
      })
      .where(
        and(
          eq(scraperImportLogs.status, "running"),
          lt(scraperImportLogs.startedAt, thirtyMinutesAgo),
          sql`(${scraperImportLogs.vehiclesProcessed} > 0 OR ${scraperImportLogs.importSettings}->>'lastCursor' IS NOT NULL)`
        )
      )
      .returning({ id: scraperImportLogs.id });

    if (staleImports.length > 0) {
      console.log(`[IMPORT-LOGS] Auto-marked ${staleImports.length} stale imports as partial`);
    }

    // Also mark truly dead imports (no progress at all) as failed
    await db
      .update(scraperImportLogs)
      .set({
        status: "failed",
        completedAt: new Date(),
        errorMessage: "Import process never started or died immediately.",
      })
      .where(
        and(
          eq(scraperImportLogs.status, "running"),
          lt(scraperImportLogs.startedAt, thirtyMinutesAgo),
          sql`${scraperImportLogs.vehiclesProcessed} = 0`,
          sql`(${scraperImportLogs.importSettings}->>'lastCursor' IS NULL)`
        )
      );

    // Filter to only show scraper imports (no feedType), not feed imports
    const scraperOnlyCondition = sql`(${scraperImportLogs.importSettings}->>'feedType' IS NULL OR ${scraperImportLogs.importSettings}->>'feedType' = '')`;
    
    const conditions = status 
      ? and(eq(scraperImportLogs.status, status as any), scraperOnlyCondition)
      : scraperOnlyCondition;

    const logs = await db
      .select()
      .from(scraperImportLogs)
      .where(conditions)
      .orderBy(desc(scraperImportLogs.createdAt))
      .limit(50);

    const mappedLogs = logs.map(log => ({
      id: log.id,
      startedAt: log.startedAt?.toISOString() || log.createdAt?.toISOString() || null,
      completedAt: log.completedAt?.toISOString() || null,
      createdAt: log.createdAt?.toISOString() || null,
      status: log.status,
      vehiclesProcessed: log.vehiclesProcessed || 0,
      vehiclesCreated: log.vehiclesCreated || 0,
      vehiclesUpdated: log.vehiclesUpdated || 0,
      vehiclesSkipped: log.vehiclesSkipped || 0,
      vehiclesFailed: log.vehiclesFailed || 0,
      errorMessage: log.errorMessage,
      importSettings: log.importSettings,
      progress: log.status === "running" ? 50 : undefined,
    }));

    return NextResponse.json({ logs: mappedLogs });
  } catch (error) {
    console.error("Import logs error:", error);
    return NextResponse.json({ logs: [] });
  }
}
