import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vertical, answers } = body;

    const [count] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical || "rv"));

    return NextResponse.json({
      vertical,
      count: count?.count || 0,
      answers
    });
  } catch (error) {
    console.error("Match count error:", error);
    return NextResponse.json({ count: 0 });
  }
}
