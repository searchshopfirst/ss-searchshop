import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await db.execute(sql`SELECT pg_stat_statements_reset()`).catch(() => null);

    return NextResponse.json({
      success: true,
      clearedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Clear slow queries error:", error);
    return NextResponse.json({ error: "Failed to clear" }, { status: 500 });
  }
}
