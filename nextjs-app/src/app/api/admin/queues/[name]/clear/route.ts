import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { name } = await params;

    const result = await db
      .delete(importJobs)
      .where(eq(importJobs.status, "pending" as any))
      .returning();

    return NextResponse.json({
      success: true,
      queue: name,
      cleared: result.length,
      clearedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Clear queue error:", error);
    return NextResponse.json({ error: "Failed to clear" }, { status: 500 });
  }
}
