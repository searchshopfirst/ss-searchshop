import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehiscoreQuizSessions, vehiscoreVehicleInteractions, vehiscoreSavedVehiscores } from "@/lib/db/schema";
import { sql, eq, gte } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [totalSessionsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehiscoreQuizSessions)
      .where(gte(vehiscoreQuizSessions.createdAt, thirtyDaysAgo));

    const [savedSearchesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehiscoreSavedVehiscores)
      .where(gte(vehiscoreSavedVehiscores.createdAt, thirtyDaysAgo));

    const [totalInteractionsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehiscoreVehicleInteractions)
      .where(gte(vehiscoreVehicleInteractions.createdAt, thirtyDaysAgo));

    const [detailViewsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehiscoreVehicleInteractions)
      .where(sql`${vehiscoreVehicleInteractions.interactionType} = 'details_click' AND ${vehiscoreVehicleInteractions.createdAt} >= ${thirtyDaysAgo}`);

    const totalSessions = totalSessionsResult?.count || 0;
    const savedSearches = savedSearchesResult?.count || 0;
    const totalInteractions = totalInteractionsResult?.count || 0;
    const detailViews = detailViewsResult?.count || 0;

    return NextResponse.json({
      totalSessions,
      savedSearches,
      totalInteractions,
      detailViews,
      saveRate: totalSessions > 0 ? Math.round((savedSearches / totalSessions) * 100) : 0,
      engagementRate: totalSessions > 0 ? Math.round((totalInteractions / totalSessions) * 100) : 0,
    });
  } catch (error) {
    console.error("Conversions error:", error);
    return NextResponse.json({ error: "Failed to fetch conversion metrics" }, { status: 500 });
  }
}
