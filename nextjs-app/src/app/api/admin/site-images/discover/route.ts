import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, bannerTemplates, listingPhotos } from "@/lib/db/schema";
import { sql, isNotNull, ne, and } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import ImageKit from "imagekit";
import fs from "fs";
import path from "path";

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || "",
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
});

interface ImageSource {
  source: string;
  count: number;
  sampleUrls: string[];
  samplePaths?: string[];
  description: string;
}

interface ImagekitFolder {
  path: string;
  count: number;
}

interface LocalImage {
  path: string;
  size: number;
  category: string;
  folder: string;
}

interface FolderInfo {
  path: string;
  count: number;
  totalSize: number;
}

function scanLocalImages(dir: string, basePath: string = "", rootSource: string = ""): LocalImage[] {
  const images: LocalImage[] = [];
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
          images.push(...scanLocalImages(fullPath, relativePath, rootSource));
        } else if (stat.isFile()) {
          const ext = path.extname(item).toLowerCase();
          if (imageExtensions.includes(ext)) {
            const pathParts = basePath.split(path.sep);
            const category = pathParts[0] || "root";
            const folder = basePath || "root";
            images.push({
              path: "/" + relativePath.replace(/\\/g, "/"),
              size: stat.size,
              category,
              folder,
            });
          }
        }
      } catch (e) {
        // Silently skip files we can't read
      }
    }
  } catch (e) {
    // Silently skip directories we can't read
  }
  
  return images;
}

function getFolderStats(images: LocalImage[]): FolderInfo[] {
  const folderMap = new Map<string, { count: number; totalSize: number }>();
  
  for (const img of images) {
    const existing = folderMap.get(img.folder) || { count: 0, totalSize: 0 };
    existing.count++;
    existing.totalSize += img.size;
    folderMap.set(img.folder, existing);
  }
  
  return Array.from(folderMap.entries())
    .map(([path, stats]) => ({ path, ...stats }))
    .sort((a, b) => b.count - a.count);
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sources: ImageSource[] = [];

    const [
      vehicleImageStats,
      dealerLogoStats,
      bannerStats,
      listingPhotoStats,
    ] = await Promise.all([
      db
        .select({
          count: sql<number>`count(*)`,
          totalImages: sql<number>`COALESCE(SUM(array_length(image_urls, 1)), 0)`,
        })
        .from(vehicles)
        .where(sql`image_urls IS NOT NULL AND array_length(image_urls, 1) > 0`),

      db
        .select({
          count: sql<number>`count(*)`,
        })
        .from(dealers)
        .where(and(isNotNull(dealers.logoUrl), ne(dealers.logoUrl, ""))),

      db
        .select({
          count: sql<number>`count(*)`,
        })
        .from(bannerTemplates)
        .where(isNotNull(bannerTemplates.backgroundImageUrl)),

      db
        .select({
          count: sql<number>`count(*)`,
        })
        .from(listingPhotos),
    ]);

    const vehicleSamples = await db
      .select({ imageUrls: vehicles.imageUrls })
      .from(vehicles)
      .where(sql`image_urls IS NOT NULL AND array_length(image_urls, 1) > 0`)
      .limit(5);

    const dealerSamples = await db
      .select({ logoUrl: dealers.logoUrl })
      .from(dealers)
      .where(and(isNotNull(dealers.logoUrl), ne(dealers.logoUrl, "")))
      .limit(5);

    const bannerSamples = await db
      .select({ backgroundImageUrl: bannerTemplates.backgroundImageUrl })
      .from(bannerTemplates)
      .where(isNotNull(bannerTemplates.backgroundImageUrl))
      .limit(5);

    const listingSamples = await db
      .select({ imageUrl: listingPhotos.imageUrl })
      .from(listingPhotos)
      .limit(5);

    sources.push({
      source: "vehicle_images",
      count: Number(vehicleImageStats[0]?.totalImages || 0),
      sampleUrls: vehicleSamples
        .flatMap((v) => v.imageUrls || [])
        .slice(0, 5),
      description: `Vehicle listing photos from ${vehicleImageStats[0]?.count || 0} vehicles`,
    });

    sources.push({
      source: "dealer_logos",
      count: Number(dealerLogoStats[0]?.count || 0),
      sampleUrls: dealerSamples
        .map((d) => d.logoUrl)
        .filter((url): url is string => !!url)
        .slice(0, 5),
      description: "Dealer profile logos and branding images",
    });

    sources.push({
      source: "banner_templates",
      count: Number(bannerStats[0]?.count || 0),
      sampleUrls: bannerSamples
        .map((b) => b.backgroundImageUrl)
        .filter((url): url is string => !!url)
        .slice(0, 5),
      description: "Marketing banner background images",
    });

    sources.push({
      source: "listing_photos",
      count: Number(listingPhotoStats[0]?.count || 0),
      sampleUrls: listingSamples
        .map((l) => l.imageUrl)
        .filter((url): url is string => !!url)
        .slice(0, 5),
      description: "Private seller listing photos",
    });

    const nextjsPublicDir = path.join(process.cwd(), "nextjs-app", "public");
    const rootPublicDir = path.join(process.cwd(), "public");
    const attachedAssetsDir = path.join(process.cwd(), "attached_assets");
    
    const nextjsPublicImages = scanLocalImages(nextjsPublicDir);
    const rootPublicImages = scanLocalImages(rootPublicDir);
    const attachedAssetsImages = scanLocalImages(attachedAssetsDir);
    
    const nextjsPublicFolders = getFolderStats(nextjsPublicImages);
    const rootPublicFolders = getFolderStats(rootPublicImages);
    const attachedAssetsFolders = getFolderStats(attachedAssetsImages);

    sources.push({
      source: "static_nextjs_public",
      count: nextjsPublicImages.length,
      sampleUrls: [],
      samplePaths: nextjsPublicImages.slice(0, 5).map((img) => img.path),
      description: `Next.js public folder (${nextjsPublicFolders.length} folders)`,
    });

    sources.push({
      source: "static_root_public",
      count: rootPublicImages.length,
      sampleUrls: [],
      samplePaths: rootPublicImages.slice(0, 5).map((img) => img.path),
      description: `Root public folder (${rootPublicFolders.length} folders)`,
    });

    sources.push({
      source: "attached_assets",
      count: attachedAssetsImages.length,
      sampleUrls: [],
      samplePaths: attachedAssetsImages.slice(0, 5).map((img) => img.path),
      description: `Attached assets (${attachedAssetsFolders.length} folders)`,
    });

    const localFolders = {
      nextjsPublic: nextjsPublicFolders,
      rootPublic: rootPublicFolders,
      attachedAssets: attachedAssetsFolders,
    };

    let imagekitFolders: ImagekitFolder[] = [];
    try {
      const folders = ["/site", "/dealers", "/vehicles", "/banners", "/listings"];
      for (const folder of folders) {
        try {
          const files = await imagekit.listFiles({
            path: folder,
            limit: 1,
          });
          if (files && files.length > 0) {
            const allFiles = await imagekit.listFiles({
              path: folder,
              limit: 1000,
            });
            imagekitFolders.push({
              path: folder,
              count: allFiles.length,
            });
          }
        } catch (e) {
        }
      }
    } catch (imagekitError) {
      console.error("ImageKit folder scan error:", imagekitError);
    }

    const totalImages = sources.reduce((sum, s) => sum + s.count, 0);
    const imagekitTotal = imagekitFolders.reduce((sum, f) => sum + f.count, 0);

    const urlPatterns = await analyzeImageUrlPatterns();

    return NextResponse.json({
      sources,
      totalImages,
      imagekitFolders,
      imagekitTotal,
      localFolders,
      urlPatterns,
      summary: {
        databaseImages: totalImages,
        imagekitImages: imagekitTotal,
        sourceCount: sources.filter((s) => s.count > 0).length,
      },
    });
  } catch (error) {
    console.error("Error discovering images:", error);
    return NextResponse.json(
      { error: "Failed to discover images" },
      { status: 500 }
    );
  }
}

async function analyzeImageUrlPatterns(): Promise<{
  patterns: { domain: string; count: number }[];
}> {
  try {
    const vehicleUrls = await db
      .select({ imageUrls: vehicles.imageUrls })
      .from(vehicles)
      .where(sql`image_urls IS NOT NULL AND array_length(image_urls, 1) > 0`)
      .limit(1000);

    const dealerUrls = await db
      .select({ logoUrl: dealers.logoUrl })
      .from(dealers)
      .where(and(isNotNull(dealers.logoUrl), ne(dealers.logoUrl, "")))
      .limit(1000);

    const allUrls: string[] = [];
    vehicleUrls.forEach((v) => {
      if (v.imageUrls) allUrls.push(...v.imageUrls);
    });
    dealerUrls.forEach((d) => {
      if (d.logoUrl) allUrls.push(d.logoUrl);
    });

    const domainCounts: Record<string, number> = {};
    allUrls.forEach((url) => {
      try {
        const domain = new URL(url).hostname;
        domainCounts[domain] = (domainCounts[domain] || 0) + 1;
      } catch (e) {
      }
    });

    const patterns = Object.entries(domainCounts)
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return { patterns };
  } catch (error) {
    console.error("Error analyzing URL patterns:", error);
    return { patterns: [] };
  }
}
