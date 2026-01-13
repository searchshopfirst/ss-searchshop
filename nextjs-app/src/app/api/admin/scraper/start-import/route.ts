import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { processScraperImport } from "@/lib/services/import-processor";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { vertical = "rv", dealer, limit = 500 } = body;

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
        importSettings: { vertical, dealer, limit } as any,
      })
      .returning();

    processScraperImport({
      importId: logEntry.id,
      vertical,
      dealer,
      limit,
      userId: session.user.id,
    }).catch(error => {
      console.error("[SCRAPER IMPORT] Background import failed:", error);
    });

    return NextResponse.json({
      success: true,
      importId: logEntry.id,
      message: "Import started in background",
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
