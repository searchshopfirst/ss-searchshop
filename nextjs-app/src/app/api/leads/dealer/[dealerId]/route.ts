import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ dealerId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { dealerId } = await params;

    const allLeads = await db.select().from(leads).where(eq(leads.dealerId, dealerId)).orderBy(desc(leads.createdAt)).limit(50);
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(leads).where(eq(leads.dealerId, dealerId));

    return NextResponse.json({
      dealerId,
      leads: allLeads,
      total: total?.count || 0
    });
  } catch (error) {
    console.error("Get dealer leads error:", error);
    return NextResponse.json({ dealerId: (await params).dealerId, leads: [], total: 0 });
  }
}
