import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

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

    const [listing] = await db
      .select()
      .from(privateSellerListings)
      .where(eq(privateSellerListings.id, id))
      .limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    return NextResponse.json({ listing });
  } catch (error) {
    console.error("Get private listing error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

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
    const { action, reason } = body;

    if (action === "approve") {
      await db
        .update(privateSellerListings)
        .set({ status: "approved" })
        .where(eq(privateSellerListings.id, id));

      return NextResponse.json({
        success: true,
        id,
        status: "approved",
        approvedAt: new Date().toISOString()
      });
    }

    if (action === "reject") {
      await db
        .update(privateSellerListings)
        .set({ status: "rejected" })
        .where(eq(privateSellerListings.id, id));

      return NextResponse.json({
        success: true,
        id,
        status: "rejected",
        reason: reason || "Does not meet requirements",
        rejectedAt: new Date().toISOString()
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Process private listing error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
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
    await db.delete(privateSellerListings).where(eq(privateSellerListings.id, id));
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete private listing error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
