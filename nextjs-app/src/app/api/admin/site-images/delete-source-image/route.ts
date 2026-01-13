import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, bannerTemplates, listingPhotos } from "@/lib/db/schema";
import { sql, eq, and, isNotNull, ne } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import ImageKit from "imagekit";
import fs from "fs";
import path from "path";

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || "",
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
});

async function countImageReferences(url: string): Promise<number> {
  let count = 0;
  
  const vehicleRefs = await db
    .select({ count: sql<number>`count(*)` })
    .from(vehicles)
    .where(sql`${url} = ANY(image_urls)`);
  count += Number(vehicleRefs[0]?.count || 0);
  
  const dealerRefs = await db
    .select({ count: sql<number>`count(*)` })
    .from(dealers)
    .where(eq(dealers.logoUrl, url));
  count += Number(dealerRefs[0]?.count || 0);
  
  const bannerRefs = await db
    .select({ count: sql<number>`count(*)` })
    .from(bannerTemplates)
    .where(eq(bannerTemplates.backgroundImageUrl, url));
  count += Number(bannerRefs[0]?.count || 0);
  
  const listingRefs = await db
    .select({ count: sql<number>`count(*)` })
    .from(listingPhotos)
    .where(eq(listingPhotos.imageUrl, url));
  count += Number(listingRefs[0]?.count || 0);
  
  return count;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { source, sourceId, url, purgeFromStorage } = body;

    if (!source || !url) {
      return NextResponse.json({ error: "Source and URL are required" }, { status: 400 });
    }

    const refCount = await countImageReferences(url);

    switch (source) {
      case "vehicle_images": {
        const vehicleId = String(sourceId);
        const vehicle = await db
          .select({ imageUrls: vehicles.imageUrls })
          .from(vehicles)
          .where(eq(vehicles.id, vehicleId))
          .limit(1);
        
        if (vehicle.length > 0 && vehicle[0].imageUrls) {
          const newImageUrls = vehicle[0].imageUrls.filter((imgUrl: string) => imgUrl !== url);
          await db.update(vehicles)
            .set({ imageUrls: newImageUrls })
            .where(eq(vehicles.id, vehicleId));
        }
        break;
      }
      
      case "dealer_logos": {
        const dealerId = String(sourceId);
        await db.update(dealers)
          .set({ logoUrl: null })
          .where(eq(dealers.id, dealerId));
        break;
      }
      
      case "banner_templates": {
        const bannerId = String(sourceId);
        await db.update(bannerTemplates)
          .set({ backgroundImageUrl: null })
          .where(eq(bannerTemplates.id, bannerId));
        break;
      }
      
      case "listing_photos": {
        const photoId = String(sourceId);
        await db.delete(listingPhotos)
          .where(eq(listingPhotos.id, photoId));
        break;
      }
      
      case "static_root_public": {
        // Delete static file from public directory (sourceId contains relative path like "stock_images/file.jpg")
        const relativePath = sourceId || url.replace(/^\//, '');
        if (relativePath) {
          const filePath = path.join(process.cwd(), 'public', String(relativePath));
          console.log(`[delete-source-image] static_root_public: Attempting to delete ${filePath}`);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(`[delete-source-image] Successfully deleted: ${filePath}`);
          } else {
            console.log(`[delete-source-image] File not found: ${filePath}`);
          }
        }
        break;
      }
      
      case "static_nextjs_public": {
        // Delete static file from nextjs-app/public directory (sourceId contains relative path)
        const relativePath = sourceId || url.replace(/^\//, '');
        if (relativePath) {
          const filePath = path.join(process.cwd(), 'public', String(relativePath));
          console.log(`[delete-source-image] static_nextjs_public: Attempting to delete ${filePath}`);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(`[delete-source-image] Successfully deleted: ${filePath}`);
          } else {
            console.log(`[delete-source-image] File not found: ${filePath}`);
          }
        }
        break;
      }
      
      case "attached_assets": {
        // Delete from attached_assets directory (sourceId contains relative path)
        const relativePath = sourceId || url.replace(/^\//, '');
        if (relativePath) {
          const filePath = path.join(process.cwd(), '..', 'attached_assets', String(relativePath));
          console.log(`[delete-source-image] attached_assets: Attempting to delete ${filePath}`);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(`[delete-source-image] Successfully deleted: ${filePath}`);
          } else {
            console.log(`[delete-source-image] File not found: ${filePath}`);
          }
        }
        break;
      }
      
      default:
        return NextResponse.json({ error: "Unknown source type" }, { status: 400 });
    }

    let storageDeleted = false;
    if (purgeFromStorage && url.includes("ik.imagekit.io")) {
      try {
        const fileIdMatch = url.match(/\/([^/?]+)\?/) || url.match(/\/([^/]+)$/);
        if (fileIdMatch) {
          const fileName = fileIdMatch[1];
          const files = await imagekit.listFiles({ name: fileName, limit: 1 });
          if (files.length > 0 && 'fileId' in files[0]) {
            await imagekit.deleteFile(files[0].fileId);
            storageDeleted = true;
          }
        }
      } catch (e) {
        console.error("Failed to delete from ImageKit:", e);
      }
    }

    const remainingRefs = refCount - 1;
    const isStaticSource = ["static_root_public", "static_nextjs_public", "attached_assets"].includes(source);
    let message = isStaticSource ? "Static file deleted successfully." : "Image reference removed from database.";
    if (remainingRefs > 0) {
      message += ` Warning: ${remainingRefs} other reference(s) to this image remain.`;
    }
    if (storageDeleted) {
      message += " Image file purged from storage.";
    }

    return NextResponse.json({
      success: true,
      message,
      storageDeleted,
      remainingReferences: remainingRefs,
    });
  } catch (error) {
    console.error("Error deleting source image:", error);
    return NextResponse.json(
      { error: "Failed to delete image" },
      { status: 500 }
    );
  }
}
