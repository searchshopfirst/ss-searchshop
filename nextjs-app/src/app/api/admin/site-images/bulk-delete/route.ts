import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { siteImages } from "@/lib/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import ImageKit from "imagekit";

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || "",
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { ids, unusedOnly } = body;

    let imagesToDelete;

    if (unusedOnly) {
      imagesToDelete = await db
        .select()
        .from(siteImages)
        .where(eq(siteImages.referenceCount, 0));
    } else if (ids && ids.length > 0) {
      imagesToDelete = await db
        .select()
        .from(siteImages)
        .where(
          and(
            inArray(siteImages.id, ids),
            eq(siteImages.referenceCount, 0)
          )
        );
    } else {
      return NextResponse.json(
        { error: "No images specified for deletion" },
        { status: 400 }
      );
    }

    let deleted = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const image of imagesToDelete) {
      try {
        await imagekit.deleteFile(image.fileId);
        await db.delete(siteImages).where(eq(siteImages.id, image.id));
        deleted++;
      } catch (error) {
        failed++;
        errors.push(`Failed to delete ${image.fileName}: ${error}`);
      }
    }

    return NextResponse.json({
      success: true,
      deleted,
      failed,
      errors: errors.slice(0, 10),
    });
  } catch (error) {
    console.error("Error bulk deleting images:", error);
    return NextResponse.json(
      { error: "Failed to bulk delete images" },
      { status: 500 }
    );
  }
}
