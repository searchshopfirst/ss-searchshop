import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads, vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "30d";

    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(leads);

    const byVertical = await db
      .select({
        vertical: vehicles.vertical,
        count: sql<number>`count(*)::int`
      })
      .from(leads)
      .innerJoin(vehicles, sql`${leads.vehicleId} = ${vehicles.id}`)
      .groupBy(vehicles.vertical);

    const verticalCounts: Record<string, number> = {};
    byVertical.forEach(v => { verticalCounts[v.vertical] = v.count; });

    return NextResponse.json({
      period,
      leads: {
        total: total?.count || 0,
        byType: { contact: total?.count || 0 },
        byVertical: verticalCounts,
        conversionRate: 0
      }
    });
  } catch (error) {
    console.error("Get leads analytics error:", error);
    return NextResponse.json({ period: "30d", leads: {} });
  }
}
