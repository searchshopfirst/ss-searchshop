import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, imageAnalysisCache } from "@/lib/db/schema";
import { sql, eq, notInArray, and, isNotNull } from "drizzle-orm";
import { analyzeImageWithAI } from "@/lib/services/image-analysis";

const BATCH_SIZE = 10;

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const analyzedUrls = await db
      .select({ url: imageAnalysisCache.imageUrl })
      .from(imageAnalysisCache);

    const analyzedSet = new Set(analyzedUrls.map((r) => r.url));

    const vehiclesWithImages = await db
      .select({
        id: vehicles.id,
        imageUrls: vehicles.imageUrls,
      })
      .from(vehicles)
      .where(
        and(
          isNotNull(vehicles.imageUrls),
          sql`array_length(${vehicles.imageUrls}, 1) > 0`
        )
      )
      .limit(50);

    let analyzedCount = 0;
    let processedVehicles = 0;

    for (const vehicle of vehiclesWithImages) {
      if (analyzedCount >= BATCH_SIZE) break;

      const images = vehicle.imageUrls || [];
      const unanalyzedImages = images.filter((url: string) => !analyzedSet.has(url));

      for (const url of unanalyzedImages.slice(0, 3)) {
        if (analyzedCount >= BATCH_SIZE) break;

        const result = await analyzeImageWithAI(url);
        if (result) {
          analyzedCount++;
          analyzedSet.add(url);
        }
      }

      if (unanalyzedImages.length > 0) {
        processedVehicles++;
      }
    }

    return NextResponse.json({
      success: true,
      analyzed: analyzedCount,
      vehiclesProcessed: processedVehicles,
      message: `Analyzed ${analyzedCount} images from ${processedVehicles} vehicles`,
    });
  } catch (error) {
    console.error("Image analysis cron error:", error);
    return NextResponse.json(
      { error: "Failed to process images" },
      { status: 500 }
    );
  }
}
