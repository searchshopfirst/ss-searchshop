import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dismissedAuditRecommendations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const dismissed = await db
      .select({ metric: dismissedAuditRecommendations.metric })
      .from(dismissedAuditRecommendations);
    
    return NextResponse.json({ 
      dismissed: dismissed.map(d => d.metric) 
    });
  } catch (error) {
    console.error("Error fetching dismissed recommendations:", error);
    return NextResponse.json({ error: "Failed to fetch dismissed recommendations" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { metric } = await request.json();
    
    if (!metric || typeof metric !== "string") {
      return NextResponse.json({ error: "Metric name is required" }, { status: 400 });
    }
    
    await db
      .insert(dismissedAuditRecommendations)
      .values({ metric })
      .onConflictDoNothing();
    
    return NextResponse.json({ success: true, metric });
  } catch (error) {
    console.error("Error dismissing recommendation:", error);
    return NextResponse.json({ error: "Failed to dismiss recommendation" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const metric = searchParams.get("metric");
    
    if (!metric) {
      return NextResponse.json({ error: "Metric name is required" }, { status: 400 });
    }
    
    await db
      .delete(dismissedAuditRecommendations)
      .where(eq(dismissedAuditRecommendations.metric, metric));
    
    return NextResponse.json({ success: true, metric });
  } catch (error) {
    console.error("Error restoring recommendation:", error);
    return NextResponse.json({ error: "Failed to restore recommendation" }, { status: 500 });
  }
}
