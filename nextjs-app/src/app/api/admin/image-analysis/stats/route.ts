import { NextResponse } from "next/server";
import { getAnalysisStats } from "@/lib/services/image-analysis";

export async function GET() {
  try {
    const stats = await getAnalysisStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Get image analysis stats error:", error);
    return NextResponse.json({ totalAnalyzed: 0, exteriorShots: 0, highQualityImages: 0 });
  }
}
