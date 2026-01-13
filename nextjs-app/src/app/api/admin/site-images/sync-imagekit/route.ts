import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { siteImages } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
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
    const folder = body.folder || "/site";
    
    let allFiles: any[] = [];
    let skip = 0;
    const limit = 100;
    let hasMore = true;

    while (hasMore) {
      const response = await imagekit.listFiles({
        path: folder,
        skip,
        limit,
      });

      if (response.length === 0) {
        hasMore = false;
      } else {
        allFiles = [...allFiles, ...response];
        skip += limit;
        if (response.length < limit) {
          hasMore = false;
        }
      }
    }

    let added = 0;
    let skipped = 0;

    for (const file of allFiles) {
      if (file.type !== "file") continue;

      const existing = await db
        .select({ id: siteImages.id })
        .from(siteImages)
        .where(eq(siteImages.fileId, file.fileId))
        .limit(1);

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      const pathParts = file.filePath.split("/");
      let category = "general";
      let vertical = null;

      if (pathParts.includes("banner") || pathParts.includes("banners")) {
        category = "banner";
      } else if (pathParts.includes("logo") || pathParts.includes("logos")) {
        category = "logo";
      } else if (pathParts.includes("hero")) {
        category = "hero";
      } else if (pathParts.includes("content")) {
        category = "content";
      }

      const verticals = ["rv", "boat", "cycle", "atv", "auto", "snowmobile"];
      for (const v of verticals) {
        if (pathParts.includes(v)) {
          vertical = v;
          break;
        }
      }

      await db.insert(siteImages).values({
        fileId: file.fileId,
        fileName: file.name,
        filePath: file.filePath,
        fileUrl: file.url,
        fileSize: file.size,
        width: file.width,
        height: file.height,
        mimeType: file.mime,
        category,
        vertical,
        uploadedBy: session.user.id,
      });
      added++;
    }

    return NextResponse.json({
      success: true,
      found: allFiles.length,
      added,
      skipped,
    });
  } catch (error) {
    console.error("Error syncing from ImageKit:", error);
    return NextResponse.json(
      { error: "Failed to sync from ImageKit" },
      { status: 500 }
    );
  }
}
