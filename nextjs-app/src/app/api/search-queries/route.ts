import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { searchQueries } from "@/lib/db/schema";
import { sql, ilike, desc, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const limit = parseInt(searchParams.get("limit") || "100");

    const conditions = [];
    if (vertical) {
      conditions.push(ilike(searchQueries.vertical, vertical));
    }

    const queries = await db
      .select({
        query: searchQueries.query,
        vertical: searchQueries.vertical,
        count: sql<number>`count(*)::int`,
        avgResultCount: sql<number>`avg(${searchQueries.resultCount})::int`,
      })
      .from(searchQueries)
      .where(conditions.length > 0 ? conditions[0] : undefined)
      .groupBy(searchQueries.query, searchQueries.vertical)
      .orderBy(sql`count(*) DESC`)
      .limit(limit);

    const totalStats = await db
      .select({
        totalSearches: sql<number>`count(*)::int`,
        uniqueQueries: sql<number>`count(distinct ${searchQueries.query})::int`,
        avgResultsPerSearch: sql<number>`avg(${searchQueries.resultCount})::int`,
        zeroResultQueries: sql<number>`count(*) filter (where ${searchQueries.resultCount} = 0)::int`,
      })
      .from(searchQueries);

    const result = queries.map(q => ({
      query: q.query || "(no query)",
      vertical: q.vertical,
      count: q.count,
      conversions: 0,
      conversionRate: 0,
    }));

    return NextResponse.json({ 
      queries: result, 
      stats: {
        totalSearches: totalStats[0]?.totalSearches || 0,
        uniqueQueries: totalStats[0]?.uniqueQueries || 0,
        avgResultsPerSearch: totalStats[0]?.avgResultsPerSearch || 0,
        zeroResultQueries: totalStats[0]?.zeroResultQueries || 0,
      }
    });
  } catch (error) {
    console.error("Search queries fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch queries" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { query, vertical, filters, resultCount } = body;

    const session = await auth();

    await db
      .insert(searchQueries)
      .values({
        query: query || null,
        vertical: vertical || "rv",
        filters: filters || null,
        resultCount: resultCount || 0,
        userId: session?.user?.id || null,
      });

    return NextResponse.json({ logged: true });
  } catch (error) {
    console.error("Log search query error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
