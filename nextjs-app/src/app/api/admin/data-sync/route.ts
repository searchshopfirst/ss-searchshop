import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { 
  syncDevelopmentToProduction, 
  getProductionStats, 
  getDevelopmentStats 
} from "@/lib/services/data-sync-service";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const devStats = await getDevelopmentStats();
    
    let prodStats;
    let prodError = null;
    try {
      prodStats = await getProductionStats();
    } catch (err) {
      prodError = err instanceof Error ? err.message : String(err);
      console.error("[Data Sync] Production connection error:", prodError);
      prodStats = { dealers: 0, vehicles: 0, connected: false };
    }

    return NextResponse.json({
      development: devStats,
      production: prodStats,
      prodError,
      hasProdUrl: !!process.env.PROD_DATABASE_URL,
    });
  } catch (error) {
    console.error("Error getting sync stats:", error);
    return NextResponse.json(
      { error: "Failed to get stats", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log("[Data Sync] Starting sync from development to production...");
    const result = await syncDevelopmentToProduction();
    console.log("[Data Sync] Completed:", result);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error syncing data:", error);
    return NextResponse.json(
      { error: "Sync failed", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
