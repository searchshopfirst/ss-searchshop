import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const dealerId = session.user.dealerId;
    if (!dealerId) {
      return NextResponse.json({ leads: [], total: 0 });
    }

    const allLeads = await db.select().from(leads).where(eq(leads.dealerId, dealerId)).orderBy(desc(leads.createdAt)).limit(100);

    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(leads).where(eq(leads.dealerId, dealerId));

    const filtered = status ? allLeads.filter(l => l.status === status) : allLeads;
    return NextResponse.json({ leads: filtered, total: total?.count || 0 });
  } catch (error) {
    console.error("Dealer leads error:", error);
    return NextResponse.json({ leads: [], total: 0 });
  }
}
