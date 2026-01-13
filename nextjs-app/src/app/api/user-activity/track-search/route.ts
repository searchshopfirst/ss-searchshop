import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { searchQueries } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { query, vertical, filters, resultsCount, sessionId, userId } = body;

    if (!query && !vertical) {
      return NextResponse.json({ success: true });
    }

    await db.insert(searchQueries).values({
      query: query || '',
      vertical: vertical || 'rv',
      filters: filters || {},
      resultsCount: resultsCount || 0,
      sessionId: sessionId || null,
      userId: userId || null,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Track search error:", error);
    return NextResponse.json({ success: true });
  }
}
