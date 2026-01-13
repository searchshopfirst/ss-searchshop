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

    const [importLog] = await db
      .select()
      .from(scraperImportLogs)
      .where(eq(scraperImportLogs.id, id))
      .limit(1);

    if (!importLog) {
      return NextResponse.json({ error: "Import not found" }, { status: 404 });
    }

    return NextResponse.json({
      id: importLog.id,
      status: importLog.status,
      startedAt: importLog.startedAt?.toISOString(),
      completedAt: importLog.completedAt?.toISOString(),
      vehiclesProcessed: importLog.vehiclesProcessed,
      vehiclesCreated: importLog.vehiclesCreated,
      vehiclesUpdated: importLog.vehiclesUpdated,
      vehiclesSkipped: importLog.vehiclesSkipped,
      vehiclesFailed: importLog.vehiclesFailed,
      errorMessage: importLog.errorMessage,
      errorDetails: importLog.errorDetails,
    });
  } catch (error: any) {
    console.error("Get import status error:", error);
    return NextResponse.json({ error: "Failed to get import status" }, { status: 500 });
  }
}
