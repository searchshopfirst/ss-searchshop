/**
 * Bulk Image Analysis Script
 * 
 * Analyzes vehicle images across all verticals using AI to identify camera angles.
 * Prioritizes front three-quarter exterior shots for display.
 * 
 * Usage:
 *   npx tsx scripts/analyze-all-images.ts                    # All verticals
 *   npx tsx scripts/analyze-all-images.ts --vertical=rv      # RVs only
 *   npx tsx scripts/analyze-all-images.ts --vertical=auto    # Autos only
 *   npx tsx scripts/analyze-all-images.ts --limit=100        # Limit to 100 images
 */

import { db } from "../server/db";
import { vehicles, imageAnalysisCache } from "../shared/schema";
import { sql, isNotNull } from "drizzle-orm";
import { analyzeImageQuality } from "../server/imageAnalysis";

interface Args {
  vertical?: string;
  limit?: number;
}

function parseArgs(): Args {
  const args: Args = {};
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--vertical=")) {
      args.vertical = arg.split("=")[1];
    }
    if (arg.startsWith("--limit=")) {
      args.limit = parseInt(arg.split("=")[1]);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs();
  
  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║         BULK IMAGE ANALYSIS - Vehicle Marketplace        ║");
  console.log("╚══════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Vertical: ${args.vertical || "ALL"}`);
  console.log(`Max images: ${args.limit || "unlimited"}`);
  console.log("");

  let analyzed = 0;
  let skipped = 0;
  let errors = 0;
  let imageCount = 0;
  const batchSize = 100;
  let offset = 0;

  const startTime = Date.now();

  while (true) {
    if (args.limit && imageCount >= args.limit) {
      console.log(`\nReached limit of ${args.limit} images`);
      break;
    }

    const vehicleBatch = await db
      .select({
        id: vehicles.id,
        vertical: vehicles.vertical,
        make: vehicles.make,
        model: vehicles.model,
        imageUrls: vehicles.imageUrls,
      })
      .from(vehicles)
      .where(
        args.vertical
          ? sql`${vehicles.imageUrls} IS NOT NULL AND LOWER(${vehicles.vertical}) = LOWER(${args.vertical})`
          : isNotNull(vehicles.imageUrls)
      )
      .limit(batchSize)
      .offset(offset);

    if (vehicleBatch.length === 0) {
      console.log("\nNo more vehicles to process");
      break;
    }

    console.log(`\nProcessing batch ${Math.floor(offset / batchSize) + 1} (${vehicleBatch.length} vehicles)...`);
    offset += batchSize;

    for (const vehicle of vehicleBatch) {
      if (args.limit && imageCount >= args.limit) break;

      if (!vehicle.imageUrls || vehicle.imageUrls.length === 0) continue;

      const imagesToAnalyze = vehicle.imageUrls.slice(0, 3);

      for (const imageUrl of imagesToAnalyze) {
        if (args.limit && imageCount >= args.limit) break;

        if (imageUrl.includes("tech_drawing") || imageUrl.includes("floorplan")) {
          skipped++;
          continue;
        }

        const existing = await db
          .select({ id: imageAnalysisCache.id })
          .from(imageAnalysisCache)
          .where(sql`image_url = ${imageUrl}`)
          .limit(1);

        if (existing.length > 0) {
          skipped++;
          continue;
        }

        imageCount++;

        try {
          const filename = imageUrl.split("/").pop()?.substring(0, 40) || "unknown";
          process.stdout.write(`[${vehicle.vertical}] ${vehicle.make} ${vehicle.model}: ${filename}...`);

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

          console.log(` ${result.angle} (${result.score})`);
          analyzed++;

          await new Promise((resolve) => setTimeout(resolve, 1200));
        } catch (error: any) {
          console.log(` ERROR: ${error.message?.substring(0, 50) || "Unknown"}`);
          errors++;

          if (error.message?.includes("429") || error.message?.includes("quota")) {
            console.log("\nRate limited! Waiting 30 seconds...");
            await new Promise((resolve) => setTimeout(resolve, 30000));
          }
        }
      }
    }
  }

  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  
  console.log("");
  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║                      SUMMARY                             ║");
  console.log("╚══════════════════════════════════════════════════════════╝");
  console.log(`  Analyzed: ${analyzed}`);
  console.log(`  Skipped (cached/excluded): ${skipped}`);
  console.log(`  Errors: ${errors}`);
  console.log(`  Time: ${elapsed} seconds`);
  console.log("");

  const stats = await db
    .select({
      angle: imageAnalysisCache.angle,
      count: sql<number>`count(*)`,
      avgScore: sql<number>`round(avg(score))`,
    })
    .from(imageAnalysisCache)
    .groupBy(imageAnalysisCache.angle);

  console.log("Cache Statistics by Angle:");
  for (const stat of stats) {
    console.log(`  ${stat.angle}: ${stat.count} images (avg score: ${stat.avgScore})`);
  }

  process.exit(0);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
