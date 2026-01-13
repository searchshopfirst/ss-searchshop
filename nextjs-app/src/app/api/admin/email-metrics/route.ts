import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { sql, gte } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [todayLeads] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leads)
      .where(gte(leads.createdAt, today));

    const [weekLeads] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leads)
      .where(gte(leads.createdAt, weekAgo));

    const metrics = {
      sent: { today: todayLeads?.count || 0, week: weekLeads?.count || 0, month: 0 },
      delivered: { today: todayLeads?.count || 0, week: weekLeads?.count || 0, month: 0 },
      opened: { today: 0, week: 0, month: 0 },
      clicked: { today: 0, week: 0, month: 0 },
      bounced: { today: 0, week: 0, month: 0 },
      rates: {
        delivery: 100,
        open: 0,
        click: 0,
        bounce: 0
      },
      byType: [
        { type: "Lead Notification", sent: weekLeads?.count || 0, opened: 0 },
      ]
    };

    return NextResponse.json(metrics);
  } catch (error) {
    console.error("Get email metrics error:", error);
    return NextResponse.json({ sent: {}, delivered: {}, rates: {} });
  }
}
