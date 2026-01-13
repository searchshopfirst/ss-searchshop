import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { siteImages, bannerTemplates, dealers, listingPhotos } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const allImages = await db.select().from(siteImages);
    let updated = 0;

    for (const image of allImages) {
      let referenceCount = 0;

      const bannerRefs = await db
        .select({ count: sql<number>`count(*)` })
        .from(bannerTemplates)
        .where(
          sql`${bannerTemplates.backgroundImageUrl} LIKE ${`%${image.fileId}%`} OR ${bannerTemplates.backgroundImageUrl} = ${image.fileUrl} OR ${bannerTemplates.previewImageUrl} LIKE ${`%${image.fileId}%`} OR ${bannerTemplates.previewImageUrl} = ${image.fileUrl}`
        );
      referenceCount += Number(bannerRefs[0]?.count || 0);

      const dealerLogoRefs = await db
        .select({ count: sql<number>`count(*)` })
        .from(dealers)
        .where(
          sql`${dealers.logoUrl} LIKE ${`%${image.fileId}%`} OR ${dealers.logoUrl} = ${image.fileUrl}`
        );
      referenceCount += Number(dealerLogoRefs[0]?.count || 0);

      const listingPhotoRefs = await db
        .select({ count: sql<number>`count(*)` })
        .from(listingPhotos)
        .where(
          sql`${listingPhotos.imageUrl} LIKE ${`%${image.fileId}%`} OR ${listingPhotos.imageUrl} = ${image.fileUrl}`
        );
      referenceCount += Number(listingPhotoRefs[0]?.count || 0);

      if (image.referenceCount !== referenceCount) {
        await db
          .update(siteImages)
          .set({
            referenceCount,
            lastUsedAt: referenceCount > 0 ? new Date() : image.lastUsedAt,
            updatedAt: new Date(),
          })
          .where(eq(siteImages.id, image.id));
        updated++;
      }
    }

    return NextResponse.json({
      success: true,
      scanned: allImages.length,
      updated,
    });
  } catch (error) {
    console.error("Error scanning image references:", error);
    return NextResponse.json(
      { error: "Failed to scan references" },
      { status: 500 }
    );
  }
}
