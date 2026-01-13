import { db } from "./db.js";
import { vehicles } from "../shared/schema.js";
import { sql, eq, lt, and, isNull } from "drizzle-orm";

interface InventoryHealthMetrics {
  staleListings: Array<{
    id: string;
    make: string;
    model: string;
    year: number;
    daysOld: number;
    dealerId: string | null;
    vertical: string;
  }>;
  missingImages: Array<{
    id: string;
    make: string;
    model: string;
    year: number;
    photoCount: number;
    vertical: string;
  }>;
  priceAnomalies: Array<{
    id: string;
    make: string;
    model: string;
    year: number;
    price: number;
    marketMedian: number;
    deviation: number;
    vertical: string;
  }>;
  inventoryTurnover: {
    total: number;
    lastWeek: number;
    lastMonth: number;
    avgDaysListed: number;
  };
  qualityScores: {
    avgPhotosPerListing: number;
    percentWithDescription: number;
    percentWithSpecs: number;
    percentWithPricing: number;
  };
  verticalBreakdown: Record<string, {
    total: number;
    stale: number;
    missingPhotos: number;
    avgPrice: number;
  }>;
}

export async function getInventoryHealthMetrics(): Promise<InventoryHealthMetrics> {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Find stale listings (>90 days old)
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const staleListingsResult = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
        createdAt: vehicles.createdAt,
        dealerId: vehicles.dealerId,
        vertical: vehicles.vertical
      })
      .from(vehicles)
      .where(lt(vehicles.createdAt, ninetyDaysAgo))
      .limit(50);

    const staleListings = staleListingsResult.map(v => ({
      id: v.id,
      make: v.make || 'Unknown',
      model: v.model || 'Unknown',
      year: v.year || 0,
      daysOld: Math.floor((Date.now() - new Date(v.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
      dealerId: v.dealerId,
      vertical: v.vertical || 'rv'
    }));

    // Find vehicles with missing or few images
    const allVehicles = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
        vertical: vehicles.vertical,
        imageUrls: vehicles.imageUrls
      })
      .from(vehicles)
      .limit(1000);

    const missingImages = allVehicles
      .filter(v => (v.imageUrls?.length || 0) < 3)
      .slice(0, 50)
      .map(v => ({
        id: v.id,
        make: v.make || 'Unknown',
        model: v.model || 'Unknown',
        year: v.year || 0,
        photoCount: v.imageUrls?.length || 0,
        vertical: v.vertical || 'rv'
      }));

    // Find price anomalies (vehicles priced 50%+ above/below market median)
    const priceAnomalies = allVehicles
      .filter(v => {
        // Would compare against market comparison data if available
        return false; // Placeholder
      })
      .slice(0, 50)
      .map(v => ({
        id: v.id,
        make: v.make || 'Unknown',
        model: v.model || 'Unknown',
        year: v.year || 0,
        price: 0,
        marketMedian: 0,
        deviation: 0,
        vertical: v.vertical || 'rv'
      }));

    // Inventory turnover stats
    const totalVehicles = allVehicles.length;
    
    const recentVehicles = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.createdAt} > ${sevenDaysAgo}`);
    
    const monthlyVehicles = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.createdAt} > ${thirtyDaysAgo}`);

    const inventoryTurnover = {
      total: totalVehicles,
      lastWeek: recentVehicles[0]?.count || 0,
      lastMonth: monthlyVehicles[0]?.count || 0,
      avgDaysListed: 45 // Placeholder - would calculate from actual data
    };

    // Quality scores
    const vehiclesWithDescription = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.description} IS NOT NULL AND ${vehicles.description} != ''`);

    const vehiclesWithPrice = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.advertisedPrice} IS NOT NULL AND ${vehicles.advertisedPrice} > 0`);

    const totalPhotos = allVehicles.reduce((sum, v) => sum + (v.imageUrls?.length || 0), 0);
    
    const qualityScores = {
      avgPhotosPerListing: totalVehicles > 0 
        ? totalPhotos / totalVehicles 
        : 0,
      percentWithDescription: totalVehicles > 0 
        ? (vehiclesWithDescription[0]?.count || 0) / totalVehicles 
        : 0,
      percentWithSpecs: 0.75, // Placeholder
      percentWithPricing: totalVehicles > 0 
        ? (vehiclesWithPrice[0]?.count || 0) / totalVehicles 
        : 0
    };

    // Vertical breakdown - normalize to lowercase to consolidate duplicates like "RV" and "Rv"
    const verticalStats = await db
      .select({
        vertical: sql<string>`LOWER(COALESCE(${vehicles.vertical}, 'rv'))`,
        count: sql<number>`COUNT(*)::int`,
        avgPrice: sql<number>`AVG(${vehicles.advertisedPrice})::int`
      })
      .from(vehicles)
      .groupBy(sql`LOWER(COALESCE(${vehicles.vertical}, 'rv'))`);

    const verticalBreakdown: Record<string, any> = {};
    for (const stat of verticalStats) {
      const vertical = stat.vertical || 'rv';
      // Count stale/missing photos using case-insensitive match
      verticalBreakdown[vertical] = {
        total: stat.count,
        stale: staleListings.filter(v => (v.vertical || 'rv').toLowerCase() === vertical).length,
        missingPhotos: missingImages.filter(v => (v.vertical || 'rv').toLowerCase() === vertical).length,
        avgPrice: stat.avgPrice || 0
      };
    }

    return {
      staleListings,
      missingImages,
      priceAnomalies,
      inventoryTurnover,
      qualityScores,
      verticalBreakdown
    };
  } catch (error) {
    console.error('[INVENTORY HEALTH] Error fetching metrics:', error);
    return {
      staleListings: [],
      missingImages: [],
      priceAnomalies: [],
      inventoryTurnover: { total: 0, lastWeek: 0, lastMonth: 0, avgDaysListed: 0 },
      qualityScores: { avgPhotosPerListing: 0, percentWithDescription: 0, percentWithSpecs: 0, percentWithPricing: 0 },
      verticalBreakdown: {}
    };
  }
}
