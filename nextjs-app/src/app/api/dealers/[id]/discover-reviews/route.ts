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

    const [dealer] = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        googleRating: dealers.googleRating,
        googleReviewCount: dealers.googleReviewCount,
      })
      .from(dealers)
      .where(eq(dealers.id, id))
      .limit(1);

    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      dealerId: id,
      reviewsFound: dealer.googleReviewCount || 0,
      sources: ["Google"],
      status: "completed"
    });
  } catch (error) {
    console.error("Discover reviews error:", error);
    return NextResponse.json({ error: "Failed to discover reviews" }, { status: 500 });
  }
}
