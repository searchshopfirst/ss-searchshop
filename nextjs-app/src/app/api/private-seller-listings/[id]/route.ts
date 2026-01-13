import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings, users } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [listing] = await db.select().from(privateSellerListings).where(eq(privateSellerListings.id, parseInt(id))).limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    return NextResponse.json({ listing });
  } catch (error) {
    console.error("Get private seller listing error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    const [updated] = await db.update(privateSellerListings).set(body).where(and(eq(privateSellerListings.id, parseInt(id)), eq(privateSellerListings.userId, session.user.id))).returning();

    return NextResponse.json({ listing: updated });
  } catch (error) {
    console.error("Update private seller listing error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    await db.delete(privateSellerListings).where(and(eq(privateSellerListings.id, parseInt(id)), eq(privateSellerListings.userId, session.user.id)));
    return NextResponse.json({ success: true, id: parseInt(id) });
  } catch (error) {
    console.error("Delete private seller listing error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
