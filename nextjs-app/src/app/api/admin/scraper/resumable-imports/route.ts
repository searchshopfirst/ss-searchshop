import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const resumableImports = await db
      .select({
        id: scraperImportLogs.id,
        status: scraperImportLogs.status,
        startedAt: scraperImportLogs.startedAt,
        completedAt: scraperImportLogs.completedAt,
        vehiclesProcessed: scraperImportLogs.vehiclesProcessed,
        vehiclesCreated: scraperImportLogs.vehiclesCreated,
        vehiclesUpdated: scraperImportLogs.vehiclesUpdated,
        vehiclesFailed: scraperImportLogs.vehiclesFailed,
        errorMessage: scraperImportLogs.errorMessage,
        importSettings: scraperImportLogs.importSettings,
      })
      .from(scraperImportLogs)
      .where(
        and(
          eq(scraperImportLogs.status, "partial"),
          sql`(${scraperImportLogs.importSettings}->>'canResume')::boolean = true`
        )
      )
      .orderBy(desc(scraperImportLogs.startedAt))
      .limit(10);

    return NextResponse.json({
      imports: resumableImports,
      count: resumableImports.length,
    });
  } catch (error: any) {
    console.error("Error fetching resumable imports:", error);
    return NextResponse.json(
      { error: "Failed to fetch resumable imports" },
      { status: 500 }
    );
  }
}
