import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { cancelImport } from "@/lib/services/import-processor";
import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { importId } = body;

    if (!importId) {
      return NextResponse.json({ error: "Import ID required" }, { status: 400 });
    }

    // Set in-memory cancellation flag (for active imports)
    cancelImport(importId);
    
    // Get the current import to preserve settings
    const [currentLog] = await db
      .select()
      .from(scraperImportLogs)
      .where(and(
        eq(scraperImportLogs.id, importId),
        eq(scraperImportLogs.status, "running")
      ))
      .limit(1);
    
    if (currentLog) {
      const currentSettings = (currentLog.importSettings as any) || {};
      await db
        .update(scraperImportLogs)
        .set({
          status: "partial",
          completedAt: new Date(),
          errorMessage: "Import cancelled by user",
          importSettings: { ...currentSettings, canResume: true } as any,
        })
        .where(eq(scraperImportLogs.id, importId));
    }

    return NextResponse.json({
      success: true,
      updated: !!currentLog,
      message: currentLog 
        ? "Import cancelled and marked as partial (can be resumed)" 
        : "Cancellation requested (import may already be stopped)",
    });
  } catch (error: any) {
    console.error("Cancel import error:", error);
    return NextResponse.json({ error: "Failed to cancel import" }, { status: 500 });
  }
}
