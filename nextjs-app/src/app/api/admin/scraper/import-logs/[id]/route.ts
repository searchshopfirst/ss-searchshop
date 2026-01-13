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

    return NextResponse.json({
      log: {
        id: log.id,
        startedAt: log.startedAt?.toISOString(),
        completedAt: log.completedAt?.toISOString(),
        status: log.status,
        vehiclesProcessed: log.vehiclesProcessed || 0,
        vehiclesCreated: log.vehiclesCreated || 0,
        vehiclesUpdated: log.vehiclesUpdated || 0,
        vehiclesSkipped: log.vehiclesSkipped || 0,
        vehiclesFailed: log.vehiclesFailed || 0,
        errorMessage: log.errorMessage,
        errorDetails: log.errorDetails,
      }
    });
  } catch (error) {
    console.error("Get import log error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    if (body.action === "cancel") {
      const { cancelImport } = await import("@/lib/services/import-processor");
      cancelImport(id);
      
      await db
        .update(scraperImportLogs)
        .set({ status: "cancelled" })
        .where(eq(scraperImportLogs.id, id));

      return NextResponse.json({ success: true, id, status: "cancelled" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Update import log error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json({ error: "Import ID is required" }, { status: 400 });
    }

    // Cancel the import if it's running (in case it's stuck)
    const { cancelImport } = await import("@/lib/services/import-processor");
    cancelImport(id);

    const [deleted] = await db
      .delete(scraperImportLogs)
      .where(eq(scraperImportLogs.id, id))
      .returning({ id: scraperImportLogs.id });

    if (!deleted) {
      return NextResponse.json({ error: "Import not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Import record deleted",
    });
  } catch (error: any) {
    console.error("Delete import error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete import" },
      { status: 500 }
    );
  }
}
