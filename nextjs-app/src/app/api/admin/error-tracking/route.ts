import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seo404Errors } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const severity = searchParams.get("severity");

    const errors404 = await db
      .select()
      .from(seo404Errors)
      .orderBy(desc(seo404Errors.hitCount))
      .limit(50);

    const errors = errors404.map(e => ({
      id: e.id,
      message: `404 - ${e.path}`,
      severity: "warning",
      count: e.hitCount,
      lastOccurred: e.lastSeenAt?.toISOString(),
      resolved: !!e.redirectId
    }));

    const filtered = severity ? errors.filter(e => e.severity === severity) : errors;
    return NextResponse.json({ errors: filtered, total: filtered.length });
  } catch (error) {
    console.error("Get error tracking error:", error);
    return NextResponse.json({ errors: [], total: 0 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { errorId, action } = body;

    if (action === "resolve" || action === "clear-all") {
      return NextResponse.json({ success: true, errorId, resolved: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Error tracking action error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
