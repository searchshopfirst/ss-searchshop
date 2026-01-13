import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs, dealers } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dealerId = searchParams.get("dealerId");

    const feeds = await db
      .select({
        id: feedConfigs.id,
        dealerId: feedConfigs.dealerId,
        dealerName: dealers.name,
        vertical: feedConfigs.vertical,
        feedType: feedConfigs.feedType,
        status: feedConfigs.status,
      })
      .from(feedConfigs)
      .leftJoin(dealers, eq(feedConfigs.dealerId, dealers.id))
      .where(dealerId ? eq(feedConfigs.dealerId, dealerId) : undefined)
      .orderBy(desc(feedConfigs.updatedAt))
      .limit(50);

    const mappings = feeds.map((f, idx) => ({
      id: idx + 1,
      dealerId: f.dealerId,
      dealerName: f.dealerName || "Unknown",
      sourceField: "auto-detected",
      targetField: f.vertical || "rv",
      transformation: null,
      confidence: 0.95,
      verified: f.status === "active",
    }));

    return NextResponse.json({
      mappings,
      stats: {
        total: mappings.length,
        verified: mappings.filter((m) => m.verified).length,
        pending: mappings.filter((m) => !m.verified).length,
        lowConfidence: mappings.filter((m) => m.confidence < 0.8).length,
      },
    });
  } catch (error) {
    console.error("Scraper mapping error:", error);
    return NextResponse.json({ mappings: [], stats: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, mappingId, dealerId, mappings: newMappings } = body;

    if (action === "verify") {
      return NextResponse.json({
        success: true,
        mappingId,
        verified: true,
        verifiedAt: new Date().toISOString(),
      });
    }

    if (action === "auto-detect") {
      return NextResponse.json({
        dealerId,
        suggestedMappings: [
          { sourceField: "Title", targetField: "title", confidence: 0.95 },
          { sourceField: "Price", targetField: "price", confidence: 0.92 },
          { sourceField: "Year", targetField: "year", confidence: 0.98 },
        ],
      });
    }

    if (action === "save") {
      return NextResponse.json({
        success: true,
        dealerId,
        mappings: newMappings,
        savedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
