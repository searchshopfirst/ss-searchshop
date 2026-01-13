import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, feedConfigs } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [feed] = await db
      .select({ dealerId: feedConfigs.dealerId })
      .from(feedConfigs)
      .where(eq(feedConfigs.id, id))
      .limit(1);

    if (!feed || !feed.dealerId) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.dealerId, feed.dealerId));

    const count = countResult?.count || 0;

    await db
      .update(vehicles)
      .set({ isActive: false })
      .where(eq(vehicles.dealerId, feed.dealerId));

    return NextResponse.json({ 
      success: true, 
      feedId: id, 
      vehiclesFlushed: count 
    });
  } catch (error) {
    console.error("Flush error:", error);
    return NextResponse.json({ error: "Failed to flush" }, { status: 500 });
  }
}
