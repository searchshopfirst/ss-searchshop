import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { searchQueries } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50");

    const queries = await db
      .select({
        query: searchQueries.query,
        vertical: searchQueries.vertical,
        count: sql<number>`count(*)::int`
      })
      .from(searchQueries)
      .groupBy(searchQueries.query, searchQueries.vertical)
      .orderBy(desc(sql`count(*)`))
      .limit(limit);

    return NextResponse.json({ queries });
  } catch (error) {
    console.error("Get search queries error:", error);
    return NextResponse.json({ queries: [] });
  }
}
