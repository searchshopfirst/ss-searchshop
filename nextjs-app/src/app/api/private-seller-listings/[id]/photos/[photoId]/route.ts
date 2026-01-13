import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { listingPhotos, privateSellerListings } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, photoId } = await params;

    const [listing] = await db.select().from(privateSellerListings).where(and(eq(privateSellerListings.id, id), eq(privateSellerListings.userId, session.user.id))).limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await db.delete(listingPhotos).where(and(eq(listingPhotos.id, photoId), eq(listingPhotos.listingId, id)));

    return NextResponse.json({
      success: true,
      listingId: id,
      photoId,
      deleted: true
    });
  } catch (error) {
    console.error("Delete photo error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, photoId } = await params;
    const body = await request.json();

    const [listing] = await db.select().from(privateSellerListings).where(and(eq(privateSellerListings.id, id), eq(privateSellerListings.userId, session.user.id))).limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const [updated] = await db.update(listingPhotos).set(body).where(and(eq(listingPhotos.id, photoId), eq(listingPhotos.listingId, id))).returning();

    return NextResponse.json({
      success: true,
      listingId: id,
      photoId,
      updated
    });
  } catch (error) {
    console.error("Update photo error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
