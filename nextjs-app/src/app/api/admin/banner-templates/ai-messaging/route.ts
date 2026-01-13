import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, campaign, tone } = body;

    const [stats] = await db
      .select({ 
        count: sql<number>`count(*)::int`,
        minPrice: sql<number>`min(${vehicles.advertisedPrice})::int`
      })
      .from(vehicles)
      .where(vertical ? eq(vehicles.vertical, vertical) : undefined);

    return NextResponse.json({
      suggestions: [
        { headline: "Find Your Dream RV Today", subheadline: `${stats?.count || 0}+ listings`, cta: "Shop Now" },
        { headline: "Adventure Awaits", subheadline: "Best prices on motorhomes", cta: "Browse Inventory" },
        { headline: "Hit the Open Road", subheadline: `From $${(stats?.minPrice || 0).toLocaleString()}`, cta: "View Deals" },
      ],
      vertical,
      campaign,
      tone: tone || "professional"
    });
  } catch (error) {
    console.error("AI messaging error:", error);
    return NextResponse.json({ suggestions: [] });
  }
}
