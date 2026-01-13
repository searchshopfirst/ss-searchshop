import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ exportId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { exportId } = await params;

    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    return NextResponse.json({
      exportId,
      status: "completed",
      downloadUrl: `/api/admin/export/${exportId}/download`,
      recordCount: count?.count || 0,
      completedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Get export status error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}
