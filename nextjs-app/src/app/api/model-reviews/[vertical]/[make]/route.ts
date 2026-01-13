import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { modelReviews } from "@/lib/db/schema";
import { eq, and, desc, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; make: string }> }
) {
  try {
    const { vertical, make } = await params;
    const makeName = make.replace(/-/g, " ");

    const reviews = await db.select().from(modelReviews).where(and(eq(modelReviews.vertical, vertical), ilike(modelReviews.make, makeName))).orderBy(desc(modelReviews.createdAt)).limit(20);

    return NextResponse.json({ vertical, make, reviews });
  } catch (error) {
    console.error("Model reviews by make error:", error);
    return NextResponse.json({ vertical: (await params).vertical, make: (await params).make, reviews: [] });
  }
}
