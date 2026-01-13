import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { sql, isNotNull } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [stats] = await db
      .select({
        totalDealers: sql<number>`count(*)::int`,
        geocodedDealers: sql<number>`count(*) filter (where ${dealers.latitude} is not null)::int`,
        enrichedDealers: sql<number>`count(*) filter (where ${dealers.website} is not null)::int`,
      })
      .from(dealers);

    const apiKeyExists = !!process.env.SERPAPI_API_KEY;

    return NextResponse.json({
      connected: apiKeyExists,
      apiKeyValid: apiKeyExists,
      stats: {
        totalDealers: stats?.totalDealers || 0,
        geocodedDealers: stats?.geocodedDealers || 0,
        enrichedDealers: stats?.enrichedDealers || 0,
      },
      lastQuery: new Date().toISOString()
    });
  } catch (error) {
    console.error("SerpAPI status error:", error);
    return NextResponse.json({
      connected: false,
      error: "Failed to get status"
    });
  }
}
