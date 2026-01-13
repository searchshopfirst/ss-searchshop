import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { facebookAdsService } from "@/lib/services/facebook-ads";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { accountId } = await params;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "campaigns";

    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    const dateRange = {
      since: thirtyDaysAgo.toISOString().split("T")[0],
      until: today.toISOString().split("T")[0],
    };

    if (type === "campaigns") {
      const campaigns = await facebookAdsService.getCampaigns(accountId);
      return NextResponse.json({ campaigns });
    }

    if (type === "adsets") {
      const adSets = await facebookAdsService.getAdSets(accountId);
      return NextResponse.json({ adSets });
    }

    if (type === "ads") {
      const ads = await facebookAdsService.getAds(accountId);
      return NextResponse.json({ ads });
    }

    if (type === "insights") {
      const insights = await facebookAdsService.getAccountInsights(
        accountId,
        dateRange
      );
      const score = insights
        ? facebookAdsService.calculatePerformanceScore(insights)
        : 0;
      return NextResponse.json({ insights, performanceScore: score });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (error: any) {
    console.error("Facebook account data error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch data" },
      { status: 500 }
    );
  }
}
