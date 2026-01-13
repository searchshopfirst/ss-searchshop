import { db } from "./db";
import { vehicles, imageAnalysisCache } from "@shared/schema";
import { sql, isNotNull, notInArray } from "drizzle-orm";
import { analyzeImageQuality } from "./imageAnalysis";

interface BatchProgress {
  isRunning: boolean;
  totalVehicles: number;
  processedVehicles: number;
  totalImages: number;
  analyzedImages: number;
  skippedImages: number;
  errorImages: number;
  currentVehicle: string;
  startedAt: Date | null;
  lastUpdate: Date | null;
  errors: string[];
}

let batchProgress: BatchProgress = {
  isRunning: false,
  totalVehicles: 0,
  processedVehicles: 0,
  totalImages: 0,
  analyzedImages: 0,
  skippedImages: 0,
  errorImages: 0,
  currentVehicle: "",
  startedAt: null,
  lastUpdate: null,
  errors: [],
};

export function getBatchProgress(): BatchProgress {
  return { ...batchProgress };
}

export function stopBatchProcessing(): void {
  batchProgress.isRunning = false;
}

export async function startBatchImageAnalysis(options: {
  vertical?: string;
  batchSize?: number;
  delayMs?: number;
  maxImages?: number;
}): Promise<void> {
  if (batchProgress.isRunning) {
    throw new Error("Batch processing already running");
  }

  const { vertical, batchSize = 50, delayMs = 300, maxImages } = options;

  // Reset progress
  batchProgress = {
    isRunning: true,
    totalVehicles: 0,
    processedVehicles: 0,
    totalImages: 0,
    analyzedImages: 0,
    skippedImages: 0,
    errorImages: 0,
    currentVehicle: "",
    startedAt: new Date(),
    lastUpdate: new Date(),
    errors: [],
  };

  try {
    // Build query for vehicles with images
    const allVehicles = await db
      .select({
        id: vehicles.id,
        vertical: vehicles.vertical,
        make: vehicles.make,
        model: vehicles.model,
        imageUrls: vehicles.imageUrls,
      })
      .from(vehicles)
      .where(
        vertical
          ? sql`${vehicles.imageUrls} IS NOT NULL AND LOWER(${vehicles.vertical}) = LOWER(${vertical})`
          : isNotNull(vehicles.imageUrls)
      );
    batchProgress.totalVehicles = allVehicles.length;

    console.log(`[ImageAnalysis] Starting batch analysis for ${allVehicles.length} vehicles`);

    let imageCount = 0;

    for (const vehicle of allVehicles) {
      if (!batchProgress.isRunning) {
        console.log("[ImageAnalysis] Batch processing stopped by user");
        break;
      }

      if (maxImages && imageCount >= maxImages) {
        console.log(`[ImageAnalysis] Reached max images limit (${maxImages})`);
        break;
      }

      if (!vehicle.imageUrls || vehicle.imageUrls.length === 0) {
        batchProgress.processedVehicles++;
        continue;
      }

      batchProgress.currentVehicle = `${vehicle.make} ${vehicle.model}`;

      // Get first 3 images per vehicle (primary display images)
      const imagesToAnalyze = vehicle.imageUrls.slice(0, 3);

      for (const imageUrl of imagesToAnalyze) {
        if (!batchProgress.isRunning) break;
        if (maxImages && imageCount >= maxImages) break;

        // Skip tech drawings and floor plans
        if (imageUrl.includes("tech_drawing") || imageUrl.includes("floorplan")) {
          batchProgress.skippedImages++;
          continue;
        }

        // Check if already cached
        const existing = await db
          .select({ id: imageAnalysisCache.id })
          .from(imageAnalysisCache)
          .where(sql`image_url = ${imageUrl}`)
          .limit(1);

        if (existing.length > 0) {
          batchProgress.skippedImages++;
          continue;
        }

        batchProgress.totalImages++;
        imageCount++;

        try {
          const result = await analyzeImageQuality(imageUrl);

          await db
            .insert(imageAnalysisCache)
            .values({
              imageUrl,
              angle: result.angle,
              isExteriorShot: result.isExteriorShot,
              wheelsVisible: result.wheelsVisible,
              score: result.score,
              reasoning: result.reasoning,
            })
            .onConflictDoNothing();

          batchProgress.analyzedImages++;
          batchProgress.lastUpdate = new Date();

          // Log progress every 10 images
          if (batchProgress.analyzedImages % 10 === 0) {
            console.log(
              `[ImageAnalysis] Progress: ${batchProgress.analyzedImages} analyzed, ${batchProgress.skippedImages} skipped, ${batchProgress.errorImages} errors`
            );
          }

          // Rate limiting delay
          await new Promise((r) => setTimeout(r, delayMs));
        } catch (error) {
          batchProgress.errorImages++;
          const errorMsg = error instanceof Error ? error.message : String(error);
          
          // Only store first 50 errors to prevent memory issues
          if (batchProgress.errors.length < 50) {
            batchProgress.errors.push(`${imageUrl.slice(-40)}: ${errorMsg.slice(0, 60)}`);
          }

          // For file too large errors, cache with score 0 to skip next time
          if (errorMsg.includes("Too Large") || errorMsg.includes("Not Found")) {
            await db
              .insert(imageAnalysisCache)
              .values({
                imageUrl,
                angle: "other",
                isExteriorShot: false,
                wheelsVisible: false,
                score: 0,
                reasoning: errorMsg.slice(0, 200),
              })
              .onConflictDoNothing();
          }
        }
      }

      batchProgress.processedVehicles++;
    }

    console.log(
      `[ImageAnalysis] Batch complete: ${batchProgress.analyzedImages} analyzed, ${batchProgress.skippedImages} skipped, ${batchProgress.errorImages} errors`
    );
  } catch (error) {
    console.error("[ImageAnalysis] Batch processing error:", error);
    batchProgress.errors.push(`Fatal: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    batchProgress.isRunning = false;
    batchProgress.lastUpdate = new Date();
  }
}

export async function getCacheStats(): Promise<{
  totalCached: number;
  byAngle: Record<string, number>;
  byScore: { excellent: number; good: number; acceptable: number; poor: number };
  byVertical: Record<string, number>;
}> {
  // Count by angle
  const angleStats = await db.execute(sql`
    SELECT angle, COUNT(*) as count 
    FROM image_analysis_cache 
    GROUP BY angle
  `);

  // Count by score ranges
  const scoreStats = await db.execute(sql`
    SELECT 
      COUNT(*) FILTER (WHERE score >= 85) as excellent,
      COUNT(*) FILTER (WHERE score >= 70 AND score < 85) as good,
      COUNT(*) FILTER (WHERE score >= 50 AND score < 70) as acceptable,
      COUNT(*) FILTER (WHERE score < 50) as poor,
      COUNT(*) as total
    FROM image_analysis_cache
  `);

  // Count cached images by vehicle vertical
  const verticalStats = await db.execute(sql`
    SELECT v.vertical, COUNT(DISTINCT iac.image_url) as count
    FROM image_analysis_cache iac
    JOIN vehicles v ON v.image_urls @> ARRAY[iac.image_url]
    GROUP BY v.vertical
  `);

  const byAngle: Record<string, number> = {};
  for (const row of angleStats.rows as any[]) {
    byAngle[row.angle] = parseInt(row.count);
  }

  const byVertical: Record<string, number> = {};
  for (const row of verticalStats.rows as any[]) {
    byVertical[row.vertical] = parseInt(row.count);
  }

  const scores = scoreStats.rows[0] as any;

  return {
    totalCached: parseInt(scores?.total || "0"),
    byAngle,
    byScore: {
      excellent: parseInt(scores?.excellent || "0"),
      good: parseInt(scores?.good || "0"),
      acceptable: parseInt(scores?.acceptable || "0"),
      poor: parseInt(scores?.poor || "0"),
    },
    byVertical,
  };
}
