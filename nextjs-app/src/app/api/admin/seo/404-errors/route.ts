import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seo404Errors } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const resolved = searchParams.get("resolved") === "true";

    const errors = await db
      .select()
      .from(seo404Errors)
      .where(eq(seo404Errors.isResolved, resolved))
      .orderBy(desc(seo404Errors.hitCount))
      .limit(100);

    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        unresolved: sql<number>`count(*) filter (where ${seo404Errors.isResolved} = false)::int`,
        resolved: sql<number>`count(*) filter (where ${seo404Errors.isResolved} = true)::int`,
        totalHits: sql<number>`sum(${seo404Errors.hitCount})::int`,
      })
      .from(seo404Errors);

    return NextResponse.json({
      errors: errors.map(e => ({
        id: e.id,
        path: e.path,
        hits: e.hitCount,
        lastHit: e.lastSeenAt?.toISOString(),
        referrer: e.referrer,
        resolved: e.isResolved,
        redirectId: e.redirectId,
      })),
      stats: {
        total: stats?.total || 0,
        unresolved: stats?.unresolved || 0,
        resolved: stats?.resolved || 0,
        totalHits: stats?.totalHits || 0,
      },
    });
  } catch (error) {
    console.error("404 errors fetch error:", error);
    return NextResponse.json({ errors: [], stats: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, id, redirectTo } = body;

    if (action === "resolve") {
      if (!id) {
        return NextResponse.json({ error: "ID required" }, { status: 400 });
      }

      await db
        .update(seo404Errors)
        .set({ 
          isResolved: true,
        })
        .where(eq(seo404Errors.id, id));

      return NextResponse.json({
        success: true,
        id,
        resolved: true,
        redirectTo: redirectTo || null,
      });
    }

    if (action === "ignore") {
      if (!id) {
        return NextResponse.json({ error: "ID required" }, { status: 400 });
      }

      await db
        .update(seo404Errors)
        .set({ isResolved: true })
        .where(eq(seo404Errors.id, id));

      return NextResponse.json({ success: true, id, ignored: true });
    }

    if (action === "clear-resolved") {
      const result = await db
        .delete(seo404Errors)
        .where(eq(seo404Errors.isResolved, true))
        .returning();

      return NextResponse.json({ success: true, clearedCount: result.length });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("404 error action error:", error);
    return NextResponse.json({ error: "Action failed" }, { status: 500 });
  }
}
