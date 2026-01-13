import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    await db
      .update(popularSearches)
      .set({
        clicks: sql`${popularSearches.clicks} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(popularSearches.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Click tracking error:", error);
    return NextResponse.json(
      { error: "Failed to track click" },
      { status: 500 }
    );
  }
}
