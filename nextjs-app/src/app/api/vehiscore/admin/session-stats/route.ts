import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehiscoreQuizSessions } from "@/lib/db/schema";
import { sql, desc } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [totalSessionsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehiscoreQuizSessions);

    const [completedSessionsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehiscoreQuizSessions)
      .where(sql`${vehiscoreQuizSessions.resultsCount} > 0`);

    const [avgScoreResult] = await db
      .select({ avg: sql<number>`coalesce(avg(${vehiscoreQuizSessions.topMatchScore}), 0)` })
      .from(vehiscoreQuizSessions)
      .where(sql`${vehiscoreQuizSessions.topMatchScore} > 0`);

    const [topShopTypeResult] = await db
      .select({ 
        shopType: vehiscoreQuizSessions.shopType,
        count: sql<number>`count(*)`
      })
      .from(vehiscoreQuizSessions)
      .groupBy(vehiscoreQuizSessions.shopType)
      .orderBy(sql`count(*) desc`)
      .limit(1);

    const recentSessions = await db
      .select({
        sessionId: vehiscoreQuizSessions.sessionId,
        shopType: vehiscoreQuizSessions.shopType,
        resultsCount: vehiscoreQuizSessions.resultsCount,
        topMatchScore: vehiscoreQuizSessions.topMatchScore,
        createdAt: vehiscoreQuizSessions.createdAt,
      })
      .from(vehiscoreQuizSessions)
      .orderBy(desc(vehiscoreQuizSessions.createdAt))
      .limit(10);

    return NextResponse.json({
      totalSessions: totalSessionsResult?.count || 0,
      completedSessions: completedSessionsResult?.count || 0,
      averageScore: Math.round(avgScoreResult?.avg || 0),
      topShopType: topShopTypeResult?.shopType || "rv",
      recentSessions: recentSessions.map(s => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Session stats error:", error);
    return NextResponse.json({ error: "Failed to fetch session stats" }, { status: 500 });
  }
}
