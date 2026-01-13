import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ dealerId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { dealerId } = await params;

    const feeds = await db
      .select({
        id: feedConfigs.id,
        type: feedConfigs.feedType,
        status: feedConfigs.status,
        lastSync: feedConfigs.lastRunAt,
        lastSuccess: feedConfigs.lastSuccessAt,
        schedule: feedConfigs.scheduleFrequency,
        vertical: feedConfigs.vertical,
      })
      .from(feedConfigs)
      .where(eq(feedConfigs.dealerId, dealerId))
      .orderBy(desc(feedConfigs.lastRunAt));

    return NextResponse.json({
      dealerId,
      feeds: feeds.map(f => ({
        ...f,
        name: `${f.type} Feed`,
      })),
    });
  } catch (error) {
    console.error("Dealer feeds error:", error);
    return NextResponse.json({ error: "Failed to fetch feeds" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ dealerId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { dealerId } = await params;
    const body = await request.json();

    const newFeed = await db
      .insert(feedConfigs)
      .values({
        dealerId,
        feedType: body.type || "csv",
        status: "active",
        scheduleFrequency: body.schedule || "daily",
        vertical: body.vertical || null,
        connectionConfig: JSON.stringify(body.connectionConfig || {}),
      })
      .returning();

    return NextResponse.json({
      success: true,
      dealerId,
      feed: newFeed[0],
    });
  } catch (error) {
    console.error("Create feed error:", error);
    return NextResponse.json({ error: "Failed to create feed" }, { status: 500 });
  }
}
