import { NextRequest, NextResponse } from "next/server";
import { 
  syncDevelopmentToProduction, 
  shouldAutoSync,
  getProductionStats 
} from "@/lib/services/data-sync-service";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const expectedKey = process.env.CRON_SECRET || process.env.SCRAPER_API_KEY;
  
  if (authHeader !== `Bearer ${expectedKey}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const needsSync = await shouldAutoSync();
    
    if (!needsSync) {
      const stats = await getProductionStats();
      return NextResponse.json({ 
        message: "Production already has data, skipping sync",
        production: stats 
      });
    }

    const result = await syncDevelopmentToProduction();

    return NextResponse.json({
      message: "Auto sync completed",
      result,
    });
  } catch (error) {
    console.error("[Auto Sync] Error:", error);
    return NextResponse.json(
      { error: "Auto sync failed", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
