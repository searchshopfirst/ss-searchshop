import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { siteImages } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import ImageKit from "imagekit";

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || "",
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const [image] = await db
      .select()
      .from(siteImages)
      .where(eq(siteImages.id, id))
      .limit(1);

    if (!image) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    return NextResponse.json(image);
  } catch (error) {
    console.error("Error fetching image:", error);
    return NextResponse.json(
      { error: "Failed to fetch image" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { altText, title, category, fileName } = body;

    const [existingImage] = await db
      .select()
      .from(siteImages)
      .where(eq(siteImages.id, id))
      .limit(1);

    if (!existingImage) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const updates: Partial<typeof siteImages.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (altText !== undefined) updates.altText = altText;
    if (title !== undefined) updates.title = title;
    if (category !== undefined) updates.category = category;

    if (fileName && fileName !== existingImage.fileName) {
      try {
        await imagekit.renameFile({
          filePath: existingImage.filePath,
          newFileName: fileName.replace(/[^a-zA-Z0-9.-]/g, "-").toLowerCase(),
          purgeCache: true,
        });
        updates.fileName = fileName;
      } catch (renameError) {
        console.error("Error renaming file in ImageKit:", renameError);
      }
    }

    const [updatedImage] = await db
      .update(siteImages)
      .set(updates)
      .where(eq(siteImages.id, id))
      .returning();

    return NextResponse.json(updatedImage);
  } catch (error) {
    console.error("Error updating image:", error);
    return NextResponse.json(
      { error: "Failed to update image" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const [image] = await db
      .select()
      .from(siteImages)
      .where(eq(siteImages.id, id))
      .limit(1);

    if (!image) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    if (image.referenceCount > 0) {
      return NextResponse.json(
        { error: "Cannot delete image that is still in use" },
        { status: 400 }
      );
    }

    try {
      await imagekit.deleteFile(image.fileId);
    } catch (deleteError) {
      console.error("Error deleting file from ImageKit:", deleteError);
    }

    await db.delete(siteImages).where(eq(siteImages.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting image:", error);
    return NextResponse.json(
      { error: "Failed to delete image" },
      { status: 500 }
    );
  }
}
