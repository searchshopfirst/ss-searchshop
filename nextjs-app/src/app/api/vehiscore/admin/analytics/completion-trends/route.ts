import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehiscoreQuizSessions } from "@/lib/db/schema";
import { sql, gte } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const trends = await db
      .select({
        date: sql<string>`date_trunc('day', ${vehiscoreQuizSessions.createdAt})::date::text`,
        total: sql<number>`count(*)`,
        completed: sql<number>`count(*) filter (where ${vehiscoreQuizSessions.resultsCount} > 0)`,
      })
      .from(vehiscoreQuizSessions)
      .where(gte(vehiscoreQuizSessions.createdAt, thirtyDaysAgo))
      .groupBy(sql`date_trunc('day', ${vehiscoreQuizSessions.createdAt})`)
      .orderBy(sql`date_trunc('day', ${vehiscoreQuizSessions.createdAt})`);

    const formattedTrends = trends.map(t => ({
      date: t.date,
      total: t.total,
      completed: t.completed,
      completionRate: t.total > 0 ? Math.round((t.completed / t.total) * 100) : 0,
    }));

    return NextResponse.json({ trends: formattedTrends });
  } catch (error) {
    console.error("Completion trends error:", error);
    return NextResponse.json({ error: "Failed to fetch completion trends" }, { status: 500 });
  }
}
