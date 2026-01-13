import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { modelReviews, vehicles } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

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

    const [review] = await db
      .select()
      .from(modelReviews)
      .where(eq(modelReviews.id, id))
      .limit(1);

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    const [inventoryCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.vertical, review.vertical),
        eq(vehicles.year, review.year),
        sql`lower(${vehicles.make}) = lower(${review.makeName})`
      ));

    await db
      .update(modelReviews)
      .set({
        activeInventoryCount: inventoryCount?.count || 0,
        lastInventorySync: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(modelReviews.id, id));

    return NextResponse.json({ 
      success: true, 
      reviewId: id, 
      vehiclesLinked: inventoryCount?.count || 0,
      syncedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Sync inventory error:", error);
    return NextResponse.json({ error: "Failed to sync" }, { status: 500 });
  }
}
