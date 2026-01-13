/**
 * Image Analysis Queue
 * 
 * Queues vehicle images for background AI analysis after import.
 * Uses a simple in-memory queue with periodic processing.
 */

import { db } from "./db";
import { imageAnalysisCache } from "@shared/schema";
import { sql } from "drizzle-orm";
import { analyzeImageQuality } from "./imageAnalysis";

interface QueueItem {
  vehicleId: string;
  imageUrls: string[];
  addedAt: Date;
}

// In-memory queue for image analysis
const analysisQueue: QueueItem[] = [];
let isProcessing = false;
let processedCount = 0;
let errorCount = 0;

/**
 * Queue a vehicle's images for analysis
 * Called after vehicle creation/update during import
 */
export function queueVehicleForImageAnalysis(vehicleId: string, imageUrls: string[] | null): void {
  if (!imageUrls || imageUrls.length === 0) return;
  
  // Only queue first 3 images (primary display images)
  const imagesToQueue = imageUrls
    .slice(0, 3)
    .filter(url => !url.includes("tech_drawing") && !url.includes("floorplan") && !url.includes("placeholder"));
  
  if (imagesToQueue.length === 0) return;
  
  analysisQueue.push({
    vehicleId,
    imageUrls: imagesToQueue,
    addedAt: new Date(),
  });
  
  // Start processing if not already running
  if (!isProcessing) {
    processQueue();
  }
}

/**
 * Get queue status
 */
export function getQueueStatus(): {
  queueLength: number;
  isProcessing: boolean;
  processedCount: number;
  errorCount: number;
} {
  return {
    queueLength: analysisQueue.length,
    isProcessing,
    processedCount,
    errorCount,
  };
}

/**
 * Process queued images in the background
 */
async function processQueue(): Promise<void> {
  if (isProcessing || analysisQueue.length === 0) return;
  
  isProcessing = true;
  console.log(`[ImageQueue] Starting to process ${analysisQueue.length} vehicles in queue`);
  
  while (analysisQueue.length > 0) {
    const item = analysisQueue.shift();
    if (!item) break;
    
    for (const imageUrl of item.imageUrls) {
      try {
        // Check if already cached
        const existing = await db
          .select({ id: imageAnalysisCache.id })
          .from(imageAnalysisCache)
          .where(sql`image_url = ${imageUrl}`)
          .limit(1);
        
        if (existing.length > 0) {
          continue; // Already cached
        }
        
        // Analyze image
        const result = await analyzeImageQuality(imageUrl);
        
        // Cache result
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
        
        processedCount++;
        
        // Rate limit to avoid overwhelming the AI service
        await new Promise(r => setTimeout(r, 500));
        
      } catch (error: any) {
        errorCount++;
        const errorMsg = error?.message || String(error);
        
        // Cache failed images to skip next time
        if (errorMsg.includes("Too Large") || errorMsg.includes("Not Found")) {
          await db
            .insert(imageAnalysisCache)
            .values({
              imageUrl,
              score: 0,
              isExteriorShot: false,
              angle: "other",
              reasoning: errorMsg.slice(0, 200),
            })
            .onConflictDoNothing();
        }
      }
    }
  }
  
  isProcessing = false;
  console.log(`[ImageQueue] Queue processing complete. Processed: ${processedCount}, Errors: ${errorCount}`);
}

/**
 * Force process all queued items immediately
 */
export async function flushQueue(): Promise<{ processed: number; errors: number }> {
  const startProcessed = processedCount;
  const startErrors = errorCount;
  
  await processQueue();
  
  return {
    processed: processedCount - startProcessed,
    errors: errorCount - startErrors,
  };
}
