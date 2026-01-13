import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, bannerTemplates, listingPhotos } from "@/lib/db/schema";
import { sql, isNotNull, ne, and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import fs from "fs";
import path from "path";

interface ImageDetail {
  id: string;
  url: string;
  fileName: string;
  filePath: string;
  altText: string | null;
  source: string;
  sourceId: string | number;
  context?: string;
  referenceCount: number;
}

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

function scanLocalImages(dir: string, basePath: string = "", sourceType: string = "static_website_images"): ImageDetail[] {
  const images: ImageDetail[] = [];
  const imageExtensions = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"];
  
  try {
    if (!fs.existsSync(dir)) return images;
    
    const items = fs.readdirSync(dir);
    for (const item of items) {
      const fullPath = path.join(dir, item);
      const relativePath = path.join(basePath, item);
      
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          images.push(...scanLocalImages(fullPath, relativePath, sourceType));
        } else if (stat.isFile()) {
          const ext = path.extname(item).toLowerCase();
          if (imageExtensions.includes(ext)) {
            const category = basePath.split(path.sep)[0] || "root";
            images.push({
              id: `local-${relativePath.replace(/[^a-zA-Z0-9]/g, "-")}`,
              url: "/" + relativePath.replace(/\\/g, "/"),
              fileName: item,
              filePath: "/" + relativePath.replace(/\\/g, "/"),
              altText: null,
              source: sourceType,
              sourceId: relativePath,
              context: `Category: ${category}`,
              referenceCount: 0,
            });
          }
        }
      } catch (e) {
      }
    }
  } catch (e) {
  }
  
  return images;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const source = searchParams.get("source");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const search = searchParams.get("search") || "";

    if (!source) {
      return NextResponse.json({ error: "Source parameter required" }, { status: 400 });
    }

    let images: ImageDetail[] = [];
    let total = 0;

    switch (source) {
      case "vehicle_images": {
        const vehiclesWithImages = await db
          .select({
            id: vehicles.id,
            imageUrls: vehicles.imageUrls,
            year: vehicles.year,
            make: vehicles.make,
            model: vehicles.model,
          })
          .from(vehicles)
          .where(sql`image_urls IS NOT NULL AND array_length(image_urls, 1) > 0`)
          .limit(limit)
          .offset((page - 1) * limit);

        for (const vehicle of vehiclesWithImages) {
          if (vehicle.imageUrls) {
            for (let idx = 0; idx < vehicle.imageUrls.length; idx++) {
              const url = vehicle.imageUrls[idx];
              const fileName = url.split("/").pop() || "unknown";
              const refCount = await countImageReferences(url);
              images.push({
                id: `vehicle-${vehicle.id}-${idx}`,
                url,
                fileName,
                filePath: url,
                altText: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
                source: "vehicle_images",
                sourceId: vehicle.id,
                context: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
                referenceCount: refCount,
              });
            }
          }
        }

        const countResult = await db
          .select({ count: sql<number>`COALESCE(SUM(array_length(image_urls, 1)), 0)` })
          .from(vehicles)
          .where(sql`image_urls IS NOT NULL AND array_length(image_urls, 1) > 0`);
        total = Number(countResult[0]?.count || 0);
        break;
      }

      case "dealer_logos": {
        const dealersWithLogos = await db
          .select({
            id: dealers.id,
            name: dealers.name,
            logoUrl: dealers.logoUrl,
          })
          .from(dealers)
          .where(and(isNotNull(dealers.logoUrl), ne(dealers.logoUrl, "")))
          .limit(limit)
          .offset((page - 1) * limit);

        for (const dealer of dealersWithLogos) {
          const url = dealer.logoUrl || "";
          const fileName = url.split("/").pop() || "unknown";
          const refCount = await countImageReferences(url);
          images.push({
            id: `dealer-${dealer.id}`,
            url,
            fileName,
            filePath: url,
            altText: `${dealer.name} logo`,
            source: "dealer_logos",
            sourceId: dealer.id,
            context: dealer.name || "Unknown Dealer",
            referenceCount: refCount,
          });
        }

        const countResult = await db
          .select({ count: sql<number>`count(*)` })
          .from(dealers)
          .where(and(isNotNull(dealers.logoUrl), ne(dealers.logoUrl, "")));
        total = Number(countResult[0]?.count || 0);
        break;
      }

      case "banner_templates": {
        const banners = await db
          .select({
            id: bannerTemplates.id,
            name: bannerTemplates.name,
            backgroundImageUrl: bannerTemplates.backgroundImageUrl,
          })
          .from(bannerTemplates)
          .where(isNotNull(bannerTemplates.backgroundImageUrl))
          .limit(limit)
          .offset((page - 1) * limit);

        for (const banner of banners) {
          const url = banner.backgroundImageUrl || "";
          const fileName = url.split("/").pop() || "unknown";
          const refCount = await countImageReferences(url);
          images.push({
            id: `banner-${banner.id}`,
            url,
            fileName,
            filePath: url,
            altText: banner.name || null,
            source: "banner_templates",
            sourceId: banner.id,
            context: banner.name || "Banner Template",
            referenceCount: refCount,
          });
        }

        const countResult = await db
          .select({ count: sql<number>`count(*)` })
          .from(bannerTemplates)
          .where(isNotNull(bannerTemplates.backgroundImageUrl));
        total = Number(countResult[0]?.count || 0);
        break;
      }

      case "listing_photos": {
        const photos = await db
          .select({
            id: listingPhotos.id,
            listingId: listingPhotos.listingId,
            imageUrl: listingPhotos.imageUrl,
            displayOrder: listingPhotos.displayOrder,
          })
          .from(listingPhotos)
          .limit(limit)
          .offset((page - 1) * limit);

        for (const photo of photos) {
          const url = photo.imageUrl || "";
          const fileName = url.split("/").pop() || "unknown";
          const refCount = await countImageReferences(url);
          images.push({
            id: `listing-photo-${photo.id}`,
            url,
            fileName,
            filePath: url,
            altText: null,
            source: "listing_photos",
            sourceId: photo.id,
            context: `Listing #${photo.listingId}`,
            referenceCount: refCount,
          });
        }

        const countResult = await db
          .select({ count: sql<number>`count(*)` })
          .from(listingPhotos);
        total = Number(countResult[0]?.count || 0);
        break;
      }

      case "static_website_images":
      case "static_nextjs_public": {
        const publicDir = path.join(process.cwd(), "nextjs-app", "public");
        const allLocalImages = scanLocalImages(publicDir, "", "static_nextjs_public");
        total = allLocalImages.length;
        
        let filteredImages = allLocalImages;
        if (search) {
          const searchLower = search.toLowerCase();
          filteredImages = allLocalImages.filter(
            (img) => img.fileName.toLowerCase().includes(searchLower) || 
                     img.filePath.toLowerCase().includes(searchLower)
          );
          total = filteredImages.length;
        }
        
        images = filteredImages.slice((page - 1) * limit, page * limit);
        break;
      }

      case "static_root_public": {
        const publicDir = path.join(process.cwd(), "public");
        const allLocalImages = scanLocalImages(publicDir, "", "static_root_public");
        total = allLocalImages.length;
        
        let filteredImages = allLocalImages;
        if (search) {
          const searchLower = search.toLowerCase();
          filteredImages = allLocalImages.filter(
            (img) => img.fileName.toLowerCase().includes(searchLower) || 
                     img.filePath.toLowerCase().includes(searchLower)
          );
          total = filteredImages.length;
        }
        
        images = filteredImages.slice((page - 1) * limit, page * limit);
        break;
      }

      case "attached_assets": {
        const assetsDir = path.join(process.cwd(), "attached_assets");
        const allLocalImages = scanLocalImages(assetsDir, "", "attached_assets");
        total = allLocalImages.length;
        
        let filteredImages = allLocalImages;
        if (search) {
          const searchLower = search.toLowerCase();
          filteredImages = allLocalImages.filter(
            (img) => img.fileName.toLowerCase().includes(searchLower) || 
                     img.filePath.toLowerCase().includes(searchLower)
          );
          total = filteredImages.length;
        }
        
        images = filteredImages.slice((page - 1) * limit, page * limit);
        break;
      }

      default:
        return NextResponse.json({ error: "Unknown source" }, { status: 400 });
    }

    return NextResponse.json({
      images,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      source,
    });
  } catch (error) {
    console.error("Error fetching images by source:", error);
    return NextResponse.json(
      { error: "Failed to fetch images" },
      { status: 500 }
    );
  }
}
