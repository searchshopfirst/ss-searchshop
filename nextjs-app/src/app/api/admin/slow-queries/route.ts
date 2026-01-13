import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await db.execute(sql`
      SELECT query, calls, mean_exec_time, max_exec_time
      FROM pg_stat_statements
      ORDER BY mean_exec_time DESC
      LIMIT 10
    `).catch(() => ({ rows: [] }));

    const queries = result.rows.map((row: any, idx: number) => ({
      id: idx + 1,
      query: row.query?.substring(0, 200) || "Unknown",
      avgTime: Math.round(row.mean_exec_time || 0),
      maxTime: Math.round(row.max_exec_time || 0),
      count: row.calls || 0,
      table: "various"
    }));

    return NextResponse.json({
      queries,
      threshold: 200,
      period: "last 24 hours"
    });
  } catch (error) {
    console.error("Get slow queries error:", error);
    return NextResponse.json({ queries: [], threshold: 200, period: "last 24 hours" });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body.action === "clear") {
      await db.execute(sql`SELECT pg_stat_statements_reset()`).catch(() => null);
      return NextResponse.json({ success: true, cleared: 0 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Clear slow queries error:", error);
    return NextResponse.json({ error: "Failed to clear" }, { status: 500 });
  }
}
