import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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
    const body = await request.json();
    const { rating, reviewCount } = body;

    const [dealer] = await db
      .select({ id: dealers.id })
      .from(dealers)
      .where(eq(dealers.id, id))
      .limit(1);

    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    if (rating !== undefined || reviewCount !== undefined) {
      await db
        .update(dealers)
        .set({
          googleRating: rating,
          googleReviewCount: reviewCount,
        })
        .where(eq(dealers.id, id));
    }

    return NextResponse.json({
      success: true,
      dealerId: id,
      newRating: rating,
      newReviewCount: reviewCount
    });
  } catch (error) {
    console.error("Apply reviews error:", error);
    return NextResponse.json({ error: "Failed to apply reviews" }, { status: 500 });
  }
}
