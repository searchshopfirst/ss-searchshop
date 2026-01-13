import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, bannerTemplates, listingPhotos } from "@/lib/db/schema";
import { sql, eq, isNotNull } from "drizzle-orm";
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
    const { source, sourceId, imageIndex, oldUrl, newFileName, altText } = body;

    if (!source || !oldUrl) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    let updatedReferences = 0;
    let newUrl = oldUrl;

    if (newFileName && oldUrl.includes("ik.imagekit.io")) {
      try {
        const urlParts = new URL(oldUrl);
        const pathParts = urlParts.pathname.split("/");
        const oldFileName = pathParts.pop();
        const folder = pathParts.join("/");
        
        const files = await imagekit.listFiles({
          path: folder,
          searchQuery: `name="${oldFileName}"`,
        });

        if (files && files.length > 0) {
          const file = files[0] as any;
          if (file.fileId) {
            await imagekit.updateFileDetails(file.fileId, {
              tags: [`renamed-from-${oldFileName}`],
            });
            
            newUrl = oldUrl.replace(oldFileName!, newFileName);
          }
        }
      } catch (imagekitError) {
        console.error("ImageKit rename error:", imagekitError);
      }
    }

    switch (source) {
      case "vehicle_images": {
        if (newUrl !== oldUrl) {
          const vehiclesWithImage = await db
            .select({ id: vehicles.id, imageUrls: vehicles.imageUrls })
            .from(vehicles)
            .where(sql`${oldUrl} = ANY(image_urls)`);

          for (const vehicle of vehiclesWithImage) {
            if (vehicle.imageUrls) {
              const updatedUrls = vehicle.imageUrls.map((url) =>
                url === oldUrl ? newUrl : url
              );
              await db
                .update(vehicles)
                .set({ imageUrls: updatedUrls })
                .where(eq(vehicles.id, vehicle.id));
              updatedReferences++;
            }
          }
        }
        break;
      }

      case "dealer_logos": {
        if (sourceId && newUrl !== oldUrl) {
          await db
            .update(dealers)
            .set({ logoUrl: newUrl })
            .where(eq(dealers.id, String(sourceId)));
          updatedReferences = 1;
        }
        break;
      }

      case "banner_templates": {
        if (sourceId && newUrl !== oldUrl) {
          await db
            .update(bannerTemplates)
            .set({ backgroundImageUrl: newUrl })
            .where(eq(bannerTemplates.id, sourceId as string));
          updatedReferences = 1;
        }
        break;
      }

      case "listing_photos": {
        if (sourceId && newUrl !== oldUrl) {
          await db
            .update(listingPhotos)
            .set({ imageUrl: newUrl })
            .where(eq(listingPhotos.id, sourceId as string));
          updatedReferences = 1;
        }
        break;
      }

      case "static_website_images": {
        return NextResponse.json({
          error: "Cannot rename static files - they are part of the codebase",
          suggestion: "To rename static files, update the file in the public folder and update code references manually",
        }, { status: 400 });
      }

      default:
        return NextResponse.json({ error: "Unknown source" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      oldUrl,
      newUrl,
      updatedReferences,
      message: `Updated ${updatedReferences} reference(s)`,
    });
  } catch (error) {
    console.error("Error updating image reference:", error);
    return NextResponse.json(
      { error: "Failed to update image" },
      { status: 500 }
    );
  }
}
