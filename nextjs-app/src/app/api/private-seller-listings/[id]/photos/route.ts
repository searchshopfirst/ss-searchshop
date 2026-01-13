import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { listingPhotos, privateSellerListings } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const photos = await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, parseInt(id)));
    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Get photos error:", error);
    return NextResponse.json({ photos: [] });
  }
}

export async function POST(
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
    const { url, thumbnailUrl } = body;

    const [maxOrder] = await db.select({ max: sql<number>`COALESCE(MAX(${listingPhotos.displayOrder}), -1)` }).from(listingPhotos).where(eq(listingPhotos.listingId, parseInt(id)));

    const [photo] = await db.insert(listingPhotos).values({
      listingId: parseInt(id),
      url: url || "",
      thumbnailUrl: thumbnailUrl || null,
      displayOrder: (maxOrder?.max || 0) + 1
    }).returning();

    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    console.error("Upload photo error:", error);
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
    const { searchParams } = new URL(request.url);
    const photoId = searchParams.get("photoId");

    if (photoId) {
      await db.delete(listingPhotos).where(eq(listingPhotos.id, parseInt(photoId)));
    }

    return NextResponse.json({ success: true, listingId: parseInt(id), deletedPhotoId: parseInt(photoId || "0") });
  } catch (error) {
    console.error("Delete photo error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
