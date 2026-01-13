import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/lib/db/schema";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

export interface SyncResult {
  success: boolean;
  tablesSync: { table: string; rowsProcessed: number }[];
  errors: string[];
  startedAt: Date;
  completedAt: Date;
}

export async function getProductionDb() {
  const prodUrl = process.env.PROD_DATABASE_URL;
  if (!prodUrl) {
    throw new Error("PROD_DATABASE_URL is not configured. Please add the production database URL to your secrets.");
  }
  const prodSql = neon(prodUrl);
  return drizzle(prodSql, { schema });
}

async function syncTableGeneric<T extends { id: string }>(
  tableName: string,
  devData: T[],
  prodDb: ReturnType<typeof drizzle>,
  tableRef: any
): Promise<{ table: string; rowsProcessed: number }> {
  let count = 0;
  for (const row of devData) {
    try {
      await prodDb.insert(tableRef).values(row).onConflictDoNothing();
      count++;
    } catch (e) {
      // Row may already exist
    }
  }
  return { table: tableName, rowsProcessed: count };
}

export async function syncDevelopmentToProduction(): Promise<SyncResult> {
  const startedAt = new Date();
  const result: SyncResult = {
    success: false,
    tablesSync: [],
    errors: [],
    startedAt,
    completedAt: new Date(),
  };

  try {
    const prodDb = await getProductionDb();
    console.log("[Data Sync] Connected to production database");

    // Core tables - sync in order of dependencies
    const tablesToSync = [
      { name: "roles", table: schema.roles },
      { name: "permissions", table: schema.permissions },
      { name: "rolePermissions", table: schema.rolePermissions },
      { name: "dealers", table: schema.dealers },
      { name: "manufacturers", table: schema.manufacturers },
      
      // RV vertical
      { name: "rvTypes", table: schema.rvTypes },
      { name: "rvTypeAliases", table: schema.rvTypeAliases },
      { name: "rvMakes", table: schema.rvMakes },
      { name: "rvMakeAliases", table: schema.rvMakeAliases },
      { name: "rvModels", table: schema.rvModels },
      { name: "rvModelAliases", table: schema.rvModelAliases },
      { name: "rvFloorplans", table: schema.rvFloorplans },
      { name: "rvFloorplanAliases", table: schema.rvFloorplanAliases },
      
      // Boat vertical
      { name: "boatTypes", table: schema.boatTypes },
      { name: "boatTypeAliases", table: schema.boatTypeAliases },
      { name: "boatMakes", table: schema.boatMakes },
      { name: "boatMakeAliases", table: schema.boatMakeAliases },
      { name: "boatModels", table: schema.boatModels },
      { name: "boatModelAliases", table: schema.boatModelAliases },
      
      // Cycle vertical
      { name: "cycleTypes", table: schema.cycleTypes },
      { name: "cycleTypeAliases", table: schema.cycleTypeAliases },
      { name: "cycleMakes", table: schema.cycleMakes },
      { name: "cycleMakeAliases", table: schema.cycleMakeAliases },
      { name: "cycleModels", table: schema.cycleModels },
      { name: "cycleModelAliases", table: schema.cycleModelAliases },
      
      // ATV vertical
      { name: "atvTypes", table: schema.atvTypes },
      { name: "atvTypeAliases", table: schema.atvTypeAliases },
      { name: "atvMakes", table: schema.atvMakes },
      { name: "atvMakeAliases", table: schema.atvMakeAliases },
      { name: "atvModels", table: schema.atvModels },
      { name: "atvModelAliases", table: schema.atvModelAliases },
      
      // Auto vertical
      { name: "autoTypes", table: schema.autoTypes },
      { name: "autoTypeAliases", table: schema.autoTypeAliases },
      { name: "autoMakes", table: schema.autoMakes },
      { name: "autoMakeAliases", table: schema.autoMakeAliases },
      { name: "autoModels", table: schema.autoModels },
      { name: "autoModelAliases", table: schema.autoModelAliases },
      
      // Snowmobile vertical
      { name: "snowmobileTypes", table: schema.snowmobileTypes },
      { name: "snowmobileTypeAliases", table: schema.snowmobileTypeAliases },
      { name: "snowmobileMakes", table: schema.snowmobileMakes },
      { name: "snowmobileMakeAliases", table: schema.snowmobileMakeAliases },
      { name: "snowmobileModels", table: schema.snowmobileModels },
      { name: "snowmobileModelAliases", table: schema.snowmobileModelAliases },
      
      // Common reference tables
      { name: "vehicleConditions", table: schema.vehicleConditions },
      { name: "vehicleConditionAliases", table: schema.vehicleConditionAliases },
      { name: "fuelTypes", table: schema.fuelTypes },
      { name: "fuelTypeAliases", table: schema.fuelTypeAliases },
      { name: "exteriorColors", table: schema.exteriorColors },
      { name: "exteriorColorAliases", table: schema.exteriorColorAliases },
      { name: "interiorColors", table: schema.interiorColors },
      { name: "interiorColorAliases", table: schema.interiorColorAliases },
      
      // Feed & scraper config
      { name: "feedConfigs", table: schema.feedConfigs },
      { name: "scraperDealerMappings", table: schema.scraperDealerMappings },
      { name: "scraperDealerMappingRules", table: schema.scraperDealerMappingRules },
      { name: "scraperFieldMappings", table: schema.scraperFieldMappings },
      
      // Ads & content
      { name: "adZones", table: schema.adZones },
      { name: "lineItems", table: schema.lineItems },
      { name: "creatives", table: schema.creatives },
      { name: "bannerTemplates", table: schema.bannerTemplates },
      { name: "popularSearches", table: schema.popularSearches },
      { name: "collectionBoxes", table: schema.collectionBoxes },
      
      // SEO
      { name: "seoMetaTags", table: schema.seoMetaTags },
      { name: "seoRedirects", table: schema.seoRedirects },
      { name: "seoSettings", table: schema.seoSettings },
      
      // Settings
      { name: "siteSettings", table: schema.siteSettings },
      { name: "fieldVisibility", table: schema.fieldVisibility },
      { name: "similaritySettings", table: schema.similaritySettings },
      { name: "vehiscoreAdminSettings", table: schema.vehiscoreAdminSettings },
      { name: "privateSellerPackages", table: schema.privateSellerPackages },
      
      // Users & auth (admin users needed for production)
      { name: "users", table: schema.users },
      
      // Articles & content
      { name: "articles", table: schema.articles },
      
      // Import jobs & logs
      { name: "importJobs", table: schema.importJobs },
      
      // Vehiscore
      { name: "vehiscoreVehicles", table: schema.vehiscoreVehicles },
      
      // Model reviews
      { name: "modelReviews", table: schema.modelReviews },
    ];

    // Sync all reference/config tables first
    for (const { name, table } of tablesToSync) {
      try {
        console.log(`[Data Sync] Syncing ${name}...`);
        const devData = await db.select().from(table);
        const syncResult = await syncTableGeneric(name, devData, prodDb, table);
        result.tablesSync.push(syncResult);
        console.log(`[Data Sync] ${name}: ${syncResult.rowsProcessed} rows`);
      } catch (error) {
        const errMsg = `${name}: ${error instanceof Error ? error.message : String(error)}`;
        result.errors.push(errMsg);
        console.error(`[Data Sync] Error syncing ${name}:`, error);
      }
    }

    // Sync vehicles last (largest table, depends on dealers)
    try {
      console.log("[Data Sync] Syncing vehicles (this may take a while)...");
      const devVehicles = await db.select().from(schema.vehicles);
      let vehicleCount = 0;
      const batchSize = 100;
      
      for (let i = 0; i < devVehicles.length; i += batchSize) {
        const batch = devVehicles.slice(i, i + batchSize);
        for (const row of batch) {
          try {
            await prodDb.insert(schema.vehicles).values(row).onConflictDoNothing();
            vehicleCount++;
          } catch (e) {
            // Skip failed inserts
          }
        }
        if (i % 1000 === 0) {
          console.log(`[Data Sync] Vehicles progress: ${i}/${devVehicles.length}`);
        }
      }
      result.tablesSync.push({ table: "vehicles", rowsProcessed: vehicleCount });
      console.log(`[Data Sync] vehicles: ${vehicleCount} rows`);
    } catch (error) {
      result.errors.push(`vehicles: ${error instanceof Error ? error.message : String(error)}`);
      console.error("[Data Sync] Error syncing vehicles:", error);
    }

    result.success = result.errors.length === 0;
    result.completedAt = new Date();
    console.log("[Data Sync] Sync completed", result.success ? "successfully" : "with errors");
    return result;
  } catch (error) {
    result.errors.push(`Sync failed: ${error instanceof Error ? error.message : String(error)}`);
    result.completedAt = new Date();
    console.error("[Data Sync] Critical error:", error);
    return result;
  }
}

const TOTAL_TABLES_TO_SYNC = 65;

export async function getProductionStats(): Promise<{
  dealers: number;
  vehicles: number;
  users: number;
  articles: number;
  totalTables: number;
  connected: boolean;
}> {
  const prodDb = await getProductionDb();
  const [dealerCount] = await prodDb.select({ count: sql<number>`count(*)` }).from(schema.dealers);
  const [vehicleCount] = await prodDb.select({ count: sql<number>`count(*)` }).from(schema.vehicles);
  const [userCount] = await prodDb.select({ count: sql<number>`count(*)` }).from(schema.users);
  const [articleCount] = await prodDb.select({ count: sql<number>`count(*)` }).from(schema.articles);
  return {
    dealers: Number(dealerCount?.count || 0),
    vehicles: Number(vehicleCount?.count || 0),
    users: Number(userCount?.count || 0),
    articles: Number(articleCount?.count || 0),
    totalTables: TOTAL_TABLES_TO_SYNC,
    connected: true,
  };
}

export async function getDevelopmentStats(): Promise<{
  dealers: number;
  vehicles: number;
  users: number;
  articles: number;
  totalTables: number;
}> {
  const [dealerCount] = await db.select({ count: sql<number>`count(*)` }).from(schema.dealers);
  const [vehicleCount] = await db.select({ count: sql<number>`count(*)` }).from(schema.vehicles);
  const [userCount] = await db.select({ count: sql<number>`count(*)` }).from(schema.users);
  const [articleCount] = await db.select({ count: sql<number>`count(*)` }).from(schema.articles);
  return {
    dealers: Number(dealerCount?.count || 0),
    vehicles: Number(vehicleCount?.count || 0),
    users: Number(userCount?.count || 0),
    articles: Number(articleCount?.count || 0),
    totalTables: TOTAL_TABLES_TO_SYNC,
  };
}

export async function shouldAutoSync(): Promise<boolean> {
  try {
    const prodStats = await getProductionStats();
    return prodStats.connected && prodStats.vehicles === 0;
  } catch {
    return false;
  }
}
