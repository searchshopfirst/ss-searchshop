/**
 * Market Comparison Service
 * 
 * Calculates and stores pre-computed market comparison data for vehicles
 * to enable efficient deal badge display on search results.
 * 
 * This service:
 * - Finds similar vehicles (same type, year ±3, valid pricing)
 * - Calculates market median price
 * - Determines deal tier based on percentage below market:
 *   - Exceptional Deal: 10%+ below market
 *   - Great Deal: 7-9.9% below market
 *   - Good Deal: 1-6.9% below market
 * - Stores results in database for instant access
 */

import { db } from "./db";
import { vehicles } from "@shared/schema";
import { eq, and, between, gt, sql, isNotNull } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

interface MarketComparisonResult {
  vehicleId: string;
  marketMedianPrice: number | null;
  marketSavingsAmount: number | null;
  percentBelowMarket: number | null;
  isGreatDeal: boolean;
  dealTier: "exceptional" | "great" | "good" | null;
  similarVehicleCount: number;
}

/**
 * Calculate market comparison for a single vehicle
 */
export async function calculateMarketComparison(
  vehicleId: string,
  vertical: string
): Promise<MarketComparisonResult | null> {
  try {
    // Fetch the target vehicle
    const vehicle = await db.query.vehicles.findFirst({
      where: eq(vehicles.id, vehicleId),
    });

    if (!vehicle || !vehicle.advertisedPrice) {
      return null;
    }

    const currentPrice = parseFloat(vehicle.advertisedPrice);
    if (currentPrice <= 0) {
      return null;
    }

    // Get type ID value based on vertical
    const typeIdValue = getTypeIdValue(vehicle, vertical);
    if (!typeIdValue) {
      console.log(`[MARKET COMPARISON] No type ID for vehicle ${vehicleId}`);
      return null;
    }

    // Find similar vehicles based on vertical
    const minYear = vehicle.year - 3;
    const maxYear = vehicle.year + 3;

    // Build where clause based on vertical
    let similarVehicles;
    switch (vertical) {
      case "rv":
        similarVehicles = await db
          .select({ id: vehicles.id, advertisedPrice: vehicles.advertisedPrice })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.vertical, vertical),
              eq(vehicles.rvTypeId, typeIdValue),
              between(vehicles.year, minYear, maxYear),
              gt(vehicles.advertisedPrice, "0"),
              isNotNull(vehicles.advertisedPrice),
              sql`${vehicles.id} != ${vehicleId}`
            )
          );
        break;
      case "boat":
        similarVehicles = await db
          .select({ id: vehicles.id, advertisedPrice: vehicles.advertisedPrice })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.vertical, vertical),
              eq(vehicles.boatTypeId, typeIdValue),
              between(vehicles.year, minYear, maxYear),
              gt(vehicles.advertisedPrice, "0"),
              isNotNull(vehicles.advertisedPrice),
              sql`${vehicles.id} != ${vehicleId}`
            )
          );
        break;
      case "auto":
        similarVehicles = await db
          .select({ id: vehicles.id, advertisedPrice: vehicles.advertisedPrice })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.vertical, vertical),
              eq(vehicles.autoTypeId, typeIdValue),
              between(vehicles.year, minYear, maxYear),
              gt(vehicles.advertisedPrice, "0"),
              isNotNull(vehicles.advertisedPrice),
              sql`${vehicles.id} != ${vehicleId}`
            )
          );
        break;
      case "cycle":
        similarVehicles = await db
          .select({ id: vehicles.id, advertisedPrice: vehicles.advertisedPrice })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.vertical, vertical),
              eq(vehicles.cycleTypeId, typeIdValue),
              between(vehicles.year, minYear, maxYear),
              gt(vehicles.advertisedPrice, "0"),
              isNotNull(vehicles.advertisedPrice),
              sql`${vehicles.id} != ${vehicleId}`
            )
          );
        break;
      case "atv":
        similarVehicles = await db
          .select({ id: vehicles.id, advertisedPrice: vehicles.advertisedPrice })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.vertical, vertical),
              eq(vehicles.atvTypeId, typeIdValue),
              between(vehicles.year, minYear, maxYear),
              gt(vehicles.advertisedPrice, "0"),
              isNotNull(vehicles.advertisedPrice),
              sql`${vehicles.id} != ${vehicleId}`
            )
          );
        break;
      case "snowmobile":
        similarVehicles = await db
          .select({ id: vehicles.id, advertisedPrice: vehicles.advertisedPrice })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.vertical, vertical),
              eq(vehicles.snowmobileTypeId, typeIdValue),
              between(vehicles.year, minYear, maxYear),
              gt(vehicles.advertisedPrice, "0"),
              isNotNull(vehicles.advertisedPrice),
              sql`${vehicles.id} != ${vehicleId}`
            )
          );
        break;
      default:
        console.error(`[MARKET COMPARISON] Unknown vertical: ${vertical}`);
        return null;
    }

    if (similarVehicles.length === 0) {
      return {
        vehicleId,
        marketMedianPrice: null,
        marketSavingsAmount: null,
        percentBelowMarket: null,
        isGreatDeal: false,
        dealTier: null,
        similarVehicleCount: 0,
      };
    }

    // Calculate median price
    const prices = similarVehicles
      .map((v: { advertisedPrice: string | null }) => parseFloat(v.advertisedPrice || "0"))
      .filter((p: number) => p > 0)
      .sort((a: number, b: number) => a - b);

    if (prices.length === 0) {
      return {
        vehicleId,
        marketMedianPrice: null,
        marketSavingsAmount: null,
        percentBelowMarket: null,
        isGreatDeal: false,
        dealTier: null,
        similarVehicleCount: 0,
      };
    }

    const medianPrice =
      prices.length % 2 === 0
        ? (prices[prices.length / 2 - 1] + prices[prices.length / 2]) / 2
        : prices[Math.floor(prices.length / 2)];

    const savingsAmount = medianPrice - currentPrice;
    const percentBelowMarket = (savingsAmount / medianPrice) * 100;

    // Calculate deal tier based on percentage below market
    let dealTier: "exceptional" | "great" | "good" | null = null;
    if (percentBelowMarket >= 10) {
      dealTier = "exceptional";
    } else if (percentBelowMarket >= 7) {
      dealTier = "great";
    } else if (percentBelowMarket >= 1) {
      dealTier = "good";
    }

    // Legacy field: isGreatDeal is true for both exceptional and great tiers
    const isGreatDeal = percentBelowMarket >= 7;

    return {
      vehicleId,
      marketMedianPrice: medianPrice,
      marketSavingsAmount: savingsAmount,
      percentBelowMarket: Math.round(percentBelowMarket),
      isGreatDeal,
      dealTier,
      similarVehicleCount: prices.length,
    };
  } catch (error) {
    console.error(
      `[MARKET COMPARISON] Error calculating for vehicle ${vehicleId}:`,
      error
    );
    return null;
  }
}

/**
 * Update market comparison data for a vehicle in the database
 */
export async function updateVehicleMarketData(
  result: MarketComparisonResult
): Promise<void> {
  await db
    .update(vehicles)
    .set({
      marketMedianPrice: result.marketMedianPrice?.toString() || null,
      marketSavingsAmount: result.marketSavingsAmount?.toString() || null,
      percentBelowMarket: result.percentBelowMarket,
      isGreatDeal: result.isGreatDeal,
      dealTier: result.dealTier,
      marketCalculatedAt: new Date(),
      similarVehicleCount: result.similarVehicleCount,
    })
    .where(eq(vehicles.id, result.vehicleId));
}

/**
 * Calculate and update market comparisons for all vehicles in a vertical
 */
export async function recalculateMarketDataForVertical(
  vertical: string,
  limit?: number,
  onProgress?: (data: { processed: number; total: number; updated: number }) => void
): Promise<{ processed: number; updated: number }> {
  console.log(`[MARKET COMPARISON] Starting recalculation for ${vertical} vertical`);

  // Fetch all vehicles with valid pricing for this vertical
  let query = db
    .select({
      id: vehicles.id,
      vertical: vehicles.vertical,
    })
    .from(vehicles)
    .where(
      and(
        eq(vehicles.vertical, vertical),
        gt(vehicles.advertisedPrice, "0"),
        isNotNull(vehicles.advertisedPrice)
      )
    )
    .$dynamic();

  if (limit) {
    query = query.limit(limit) as any;
  }

  const vehiclesToProcess = await query;

  console.log(
    `[MARKET COMPARISON] Found ${vehiclesToProcess.length} vehicles to process`
  );

  let processed = 0;
  let updated = 0;

  // Process in batches to avoid overwhelming the database
  const BATCH_SIZE = 50;
  for (let i = 0; i < vehiclesToProcess.length; i += BATCH_SIZE) {
    const batch = vehiclesToProcess.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (vehicle: { id: string; vertical: string }) => {
        const result = await calculateMarketComparison(
          vehicle.id,
          vehicle.vertical
        );
        processed++;

        if (result) {
          await updateVehicleMarketData(result);
          if (result.isGreatDeal) {
            updated++;
          }
        }

        if (processed % 100 === 0) {
          console.log(
            `[MARKET COMPARISON] Progress: ${processed}/${vehiclesToProcess.length} (${updated} great deals found)`
          );
        }
      })
    );

    // Report progress after each batch
    if (onProgress) {
      onProgress({
        processed,
        total: vehiclesToProcess.length,
        updated
      });
    }
  }

  console.log(
    `[MARKET COMPARISON] Completed: ${processed} processed, ${updated} great deals found`
  );
  return { processed, updated };
}

/**
 * Calculate and update market comparisons for ALL vehicles (all verticals)
 */
export async function recalculateAllMarketData(
  limit?: number,
  onProgress?: (data: { currentVertical: string; processed: number; total: number; updated: number; verticalIndex: number; totalVerticals: number }) => void
): Promise<Record<string, { processed: number; updated: number }>> {
  const verticals = ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];
  const results: Record<string, { processed: number; updated: number }> = {};

  for (let i = 0; i < verticals.length; i++) {
    const vertical = verticals[i];
    results[vertical] = await recalculateMarketDataForVertical(
      vertical, 
      limit,
      (progressData) => {
        if (onProgress) {
          onProgress({
            currentVertical: vertical,
            processed: progressData.processed,
            total: progressData.total,
            updated: progressData.updated,
            verticalIndex: i,
            totalVerticals: verticals.length
          });
        }
      }
    );
  }

  return results;
}

// Helper function

function getTypeIdValue(vehicle: any, vertical: string): string | null {
  switch (vertical) {
    case "rv":
      return vehicle.rvTypeId;
    case "boat":
      return vehicle.boatTypeId;
    case "auto":
      return vehicle.autoTypeId;
    case "cycle":
      return vehicle.cycleTypeId;
    case "atv":
      return vehicle.atvTypeId;
    case "snowmobile":
      return vehicle.snowmobileTypeId;
    default:
      return null;
  }
}
