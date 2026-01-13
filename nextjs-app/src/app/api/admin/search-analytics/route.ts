import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { searchQueries, vehicles } from "@/lib/db/schema";
import { sql, eq, desc, gte, and } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "7d";
    const vertical = searchParams.get("vertical");

    const periodDays = period === "24h" ? 1 : period === "7d" ? 7 : period === "30d" ? 30 : 7;
    const since = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000);

    const [overview] = await db
      .select({
        totalSearches: sql<number>`count(*)::int`,
        uniqueUsers: sql<number>`count(distinct ${searchQueries.sessionId})::int`,
        avgResults: sql<number>`avg(${searchQueries.resultCount})::int`,
      })
      .from(searchQueries)
      .where(gte(searchQueries.createdAt, since));

    const topQueries = await db
      .select({
        query: searchQueries.query,
        count: sql<number>`count(*)::int`,
      })
      .from(searchQueries)
      .where(gte(searchQueries.createdAt, since))
      .groupBy(searchQueries.query)
      .orderBy(sql`count(*) desc`)
      .limit(10);

    const zeroResultQueries = await db
      .select({
        query: searchQueries.query,
        count: sql<number>`count(*)::int`,
      })
      .from(searchQueries)
      .where(and(
        gte(searchQueries.createdAt, since),
        eq(searchQueries.resultCount, 0)
      ))
      .groupBy(searchQueries.query)
      .orderBy(sql`count(*) desc`)
      .limit(5);

    const byVerticalResults = await db
      .select({
        vertical: searchQueries.vertical,
        searches: sql<number>`count(*)::int`,
      })
      .from(searchQueries)
      .where(gte(searchQueries.createdAt, since))
      .groupBy(searchQueries.vertical);

    const totalSearches = overview?.totalSearches || 0;

    const analytics = {
      period,
      overview: {
        totalSearches,
        uniqueUsers: overview?.uniqueUsers || 0,
        avgResultsPerSearch: overview?.avgResults || 0,
        avgTimeToClick: 0,
        zeroResultRate: totalSearches > 0 
          ? (zeroResultQueries.reduce((sum, q) => sum + q.count, 0) / totalSearches * 100).toFixed(1)
          : 0,
      },
      topQueries: topQueries.map(q => ({
        query: q.query,
        count: q.count,
        clickRate: 0,
      })),
      zeroResultQueries: zeroResultQueries.map(q => ({
        query: q.query,
        count: q.count,
      })),
      byVertical: byVerticalResults.map(v => ({
        vertical: v.vertical || "unknown",
        searches: v.searches,
        percentage: totalSearches > 0 ? ((v.searches / totalSearches) * 100).toFixed(1) : 0,
      })),
    };

    return NextResponse.json({ analytics });
  } catch (error) {
    console.error("Search analytics error:", error);
    return NextResponse.json({ analytics: {} });
  }
}
