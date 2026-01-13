import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { feedId } = body;

    if (!feedId) {
      return NextResponse.json({ error: "feedId required" }, { status: 400 });
    }

    const [feed] = await db
      .select({ id: feedConfigs.id })
      .from(feedConfigs)
      .where(eq(feedConfigs.id, feedId))
      .limit(1);

    if (!feed) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      feedId,
      columnsIgnored: [],
      count: 0
    });
  } catch (error) {
    console.error("Auto ignore error:", error);
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }
}
