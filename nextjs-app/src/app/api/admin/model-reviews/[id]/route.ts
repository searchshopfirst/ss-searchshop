import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { modelReviews } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [review] = await db
      .select()
      .from(modelReviews)
      .where(eq(modelReviews.id, id))
      .limit(1);

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    return NextResponse.json({
      review: {
        id: review.id,
        makeModel: `${review.makeName} ${review.modelName}`,
        vertical: review.vertical,
        status: review.status,
        content: review.overview,
        rating: review.rating,
        pros: review.pros,
        cons: review.cons,
        createdAt: review.createdAt?.toISOString().split("T")[0]
      }
    });
  } catch (error) {
    console.error("Get review error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function PATCH(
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

    const [review] = await db
      .update(modelReviews)
      .set({
        overview: body.content,
        rating: body.rating,
        pros: body.pros,
        cons: body.cons,
        updatedAt: new Date(),
      })
      .where(eq(modelReviews.id, id))
      .returning();

    return NextResponse.json({ review });
  } catch (error) {
    console.error("Update review error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    await db.delete(modelReviews).where(eq(modelReviews.id, id));

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete review error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
