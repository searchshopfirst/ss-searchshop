import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { message, sessionId, vertical } = body;

    if (!message) {
      return NextResponse.json({ error: "message is required" }, { status: 400 });
    }

    const [stats] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    return NextResponse.json({
      sessionId: sessionId || Date.now().toString(),
      response: `Thank you for your question! We have ${stats?.count || 0} vehicles available. How can I assist you with your vehicle search today?`,
      vertical: vertical || "general",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Support chat error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
