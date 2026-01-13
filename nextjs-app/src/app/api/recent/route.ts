import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { viewingHistory, vehicles, savedSearches } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ searches: [], vehicles: [] });
  }

  try {
    const recentViews = await db
      .select({
        vehicleId: viewingHistory.vehicleId,
        viewedAt: viewingHistory.viewedAt
      })
      .from(viewingHistory)
      .where(eq(viewingHistory.visitorId, session.user.id))
      .orderBy(desc(viewingHistory.viewedAt))
      .limit(10);

    const recentSearches = await db
      .select()
      .from(savedSearches)
      .where(eq(savedSearches.userId, session.user.id))
      .orderBy(desc(savedSearches.createdAt))
      .limit(5);

    return NextResponse.json({
      searches: recentSearches,
      vehicles: recentViews
    });
  } catch (error) {
    console.error("Get recent error:", error);
    return NextResponse.json({ searches: [], vehicles: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { type, data } = body;

    if (type === "vehicle") {
      const [view] = await db
        .insert(viewingHistory)
        .values({
          visitorId: session.user.id,
          vehicleId: data.vehicleId
        })
        .returning();
      return NextResponse.json({ view });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (error) {
    console.error("Record recent error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");

    if (!type || !id) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete recent error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
