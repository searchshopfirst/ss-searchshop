import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperImportLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

    const [deleted] = await db
      .delete(scraperImportLogs)
      .where(eq(scraperImportLogs.id, importId))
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
