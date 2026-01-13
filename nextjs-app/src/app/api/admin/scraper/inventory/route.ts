import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehicles, importJobs } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dealerId = searchParams.get("dealerId");

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles);

    const [active] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.isActive, true));

    const [inactive] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.isActive, false));

    const byVertical = await db
      .select({
        vertical: vehicles.vertical,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(eq(vehicles.isActive, true))
      .groupBy(vehicles.vertical);

    const verticalCounts: Record<string, number> = {};
    byVertical.forEach(v => { verticalCounts[v.vertical] = v.count; });

    const [lastImport] = await db
      .select({ completedAt: importJobs.completedAt })
      .from(importJobs)
      .orderBy(desc(importJobs.completedAt))
      .limit(1);

    return NextResponse.json({
      inventory: {
        total: total?.count || 0,
        byVertical: verticalCounts,
        byStatus: { 
          active: active?.count || 0, 
          pending: 0, 
          inactive: inactive?.count || 0 
        },
        lastImport: lastImport?.completedAt?.toISOString() || null
      }
    });
  } catch (error) {
    console.error("Get inventory error:", error);
    return NextResponse.json({ 
      inventory: { total: 0, byVertical: {}, byStatus: {}, lastImport: null } 
    });
  }
}
