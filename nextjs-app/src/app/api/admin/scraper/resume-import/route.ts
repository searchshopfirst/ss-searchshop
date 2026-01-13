import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { resumePartialImport } from "@/lib/services/import-processor";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { importId } = await request.json();

    if (!importId) {
      return NextResponse.json({ error: "Import ID is required" }, { status: 400 });
    }

    console.log(`[API] Starting resume of import ${importId}`);

    // Get the partial import to copy its counts
    const [partialImport] = await db
      .select()
      .from(scraperImportLogs)
      .where(eq(scraperImportLogs.id, importId))
      .limit(1);

    if (!partialImport) {
      return NextResponse.json({ error: "Import not found" }, { status: 404 });
    }

    if (partialImport.status !== "partial") {
      return NextResponse.json({ error: `Cannot resume import with status: ${partialImport.status}` }, { status: 400 });
    }

    const settings = partialImport.importSettings as any || {};
    if (!settings.canResume || !settings.lastCursor) {
      return NextResponse.json({ error: "This import cannot be resumed - no cursor saved" }, { status: 400 });
    }

    // Create new log entry with the existing counts from the partial import
    const [newLog] = await db
      .insert(scraperImportLogs)
      .values({
        status: "running",
        startedAt: new Date(),
        vehiclesProcessed: partialImport.vehiclesProcessed || 0,
        vehiclesCreated: partialImport.vehiclesCreated || 0,
        vehiclesUpdated: partialImport.vehiclesUpdated || 0,
        vehiclesSkipped: partialImport.vehiclesSkipped || 0,
        vehiclesFailed: partialImport.vehiclesFailed || 0,
        importedBy: session.user.id || null,
        importSettings: { 
          ...settings,
          resumedFrom: importId 
        } as any,
      })
      .returning();

    // Fire and forget - don't await
    resumePartialImport(importId, newLog.id).catch(error => {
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
      success: true,
      importId: newLog.id,
      resumedFrom: importId,
      startingFrom: {
        cursor: settings.lastCursor,
        page: settings.pageNumber,
        processed: partialImport.vehiclesProcessed,
        created: partialImport.vehiclesCreated,
        updated: partialImport.vehiclesUpdated,
      },
      message: "Import resuming in background",
    });
  } catch (error: any) {
    console.error("Resume import error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to resume import" },
      { status: 500 }
    );
  }
}
