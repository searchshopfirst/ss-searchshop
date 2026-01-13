import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { modelReviews, vehicles } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const reviews = await db.select().from(modelReviews).where(eq(modelReviews.vertical, vertical)).orderBy(desc(modelReviews.createdAt)).limit(20);

    return NextResponse.json({ vertical, reviews });
  } catch (error) {
    console.error("Research reviews error:", error);
    return NextResponse.json({ vertical: (await params).vertical, reviews: [] });
  }
}
