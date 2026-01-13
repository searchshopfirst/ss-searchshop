import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, feedConfigs } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET(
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

    if (!feed) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.dealerId, feed.dealerId!));

    return NextResponse.json({ 
      feedId: id, 
      count: result?.count || 0, 
      lastUpdated: new Date().toISOString() 
    });
  } catch (error) {
    console.error("Count records error:", error);
    return NextResponse.json({ feedId: (await params).id, count: 0 });
  }
}
