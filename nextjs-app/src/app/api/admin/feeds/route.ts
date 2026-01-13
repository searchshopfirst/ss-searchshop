import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { feedConfigs, dealers, importJobs, vehicles, columnMappings } from "@/lib/db/schema";
import { eq, desc, sql, and, isNotNull } from "drizzle-orm";

let feedsCache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_TTL = 60000; // 1 minute cache for feeds

// Export function to invalidate cache from other routes
export function invalidateFeedsCache() {
  feedsCache = { data: null, timestamp: 0 };
}

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    // Check cache first (only for requests without status filter or common filters)
    const cacheKey = statusFilter || 'all';
    if (feedsCache.data && Date.now() - feedsCache.timestamp < CACHE_TTL) {
      const cached = feedsCache.data;
      let filtered = cached.allFeeds;
      if (statusFilter === "active") {
        filtered = cached.allFeeds.filter((f: any) => f.enabled);
      } else if (statusFilter === "inactive") {
        filtered = cached.allFeeds.filter((f: any) => !f.enabled);
      } else if (statusFilter === "error") {
        filtered = cached.allFeeds.filter((f: any) => f.lastStatus === "error");
      }
      return NextResponse.json({
        feeds: filtered,
        total: filtered.length,
        stats: cached.stats,
      }, { headers: { 'Cache-Control': 'private, max-age=60' } });
    }

    const feeds = await db
      .select({
        id: feedConfigs.id,
        dealerId: feedConfigs.dealerId,
        dealerName: dealers.name,
        feedType: feedConfigs.feedType,
        vertical: feedConfigs.vertical,
        scheduleFrequency: feedConfigs.scheduleFrequency,
        status: feedConfigs.status,
        lastRunAt: feedConfigs.lastRunAt,
        lastSuccessAt: feedConfigs.lastSuccessAt,
        errorMessage: feedConfigs.errorMessage,
        createdAt: feedConfigs.createdAt,
        connectionConfig: feedConfigs.connectionConfig,
      })
      .from(feedConfigs)
      .leftJoin(dealers, eq(feedConfigs.dealerId, dealers.id))
      .orderBy(desc(feedConfigs.lastRunAt));

    // Get vehicle counts per dealer (active, in-stock vehicles)
    const vehicleCounts = await db
      .select({
        dealerId: vehicles.dealerId,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        sql`LOWER(${vehicles.status}) = 'in stock' OR LOWER(${vehicles.status}) = 'in-stock'`
      ))
      .groupBy(vehicles.dealerId);

    const vehicleCountMap = new Map(vehicleCounts.map(vc => [vc.dealerId, vc.count]));
    
    // Get vehicle counts per feed config (all vehicles linked to each feed, regardless of active status)
    // This shows the actual import count, not just active/in-stock vehicles
    const feedVehicleCounts = await db
      .select({
        feedConfigId: vehicles.feedConfigId,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        isNotNull(vehicles.feedConfigId),
        sql`LOWER(REPLACE(${vehicles.status}, ' ', '-')) = 'in-stock'`
      ))
      .groupBy(vehicles.feedConfigId);

    const feedVehicleCountMap = new Map(feedVehicleCounts.map(fvc => [fvc.feedConfigId, fvc.count]));

    // Get last completed import stats for each feed
    const lastImports = await db
      .select({
        feedConfigId: importJobs.feedConfigId,
        totalRecords: importJobs.totalRecords,
        successfulRecords: importJobs.successfulRecords,
        failedRecords: importJobs.failedRecords,
        completedAt: importJobs.completedAt,
      })
      .from(importJobs)
      .where(eq(importJobs.status, 'completed'))
      .orderBy(desc(importJobs.completedAt));

    // Create map with most recent import per feed
    const lastImportMap = new Map<string, typeof lastImports[0]>();
    for (const imp of lastImports) {
      if (imp.feedConfigId && !lastImportMap.has(imp.feedConfigId)) {
        lastImportMap.set(imp.feedConfigId, imp);
      }
    }

    // Get mapping stats per feed (total columns and mapped columns)
    const mappingStats = await db
      .select({
        feedConfigId: columnMappings.feedConfigId,
        totalColumns: sql<number>`count(*)::int`,
        mappedColumns: sql<number>`count(${columnMappings.targetField}) FILTER (WHERE ${columnMappings.targetField} IS NOT NULL AND ${columnMappings.targetField} != '' AND ${columnMappings.targetField} != 'ignore')::int`,
      })
      .from(columnMappings)
      .groupBy(columnMappings.feedConfigId);

    const mappingStatsMap = new Map(mappingStats.map(ms => [ms.feedConfigId, {
      totalColumns: ms.totalColumns,
      mappedColumns: ms.mappedColumns,
      mappingPercentage: ms.totalColumns > 0 ? Math.round((ms.mappedColumns / ms.totalColumns) * 100) : 0,
    }]));

    const mappedFeeds = feeds.map(f => {
      const lastImport = lastImportMap.get(f.id);
      const stats = mappingStatsMap.get(f.id);
      return {
        ...f,
        name: f.dealerName ? `${f.dealerName} - ${f.feedType}` : `Feed ${f.id}`,
        enabled: f.status === "active",
        lastStatus: f.errorMessage ? "error" : (f.lastSuccessAt ? "success" : "pending"),
        vehicleCount: vehicleCountMap.get(f.dealerId) || 0,
        feedVehicleCount: feedVehicleCountMap.get(f.id) || 0,
        lastImportStats: lastImport ? {
          totalRecords: lastImport.totalRecords,
          successfulRecords: lastImport.successfulRecords,
          failedRecords: lastImport.failedRecords,
          completedAt: lastImport.completedAt,
        } : null,
        mappingStats: stats || { totalColumns: 0, mappedColumns: 0, mappingPercentage: 0 },
      };
    });

    let filtered = mappedFeeds;

    if (statusFilter === "active") {
      filtered = mappedFeeds.filter((f) => f.enabled);
    } else if (statusFilter === "inactive") {
      filtered = mappedFeeds.filter((f) => !f.enabled);
    } else if (statusFilter === "error") {
      filtered = mappedFeeds.filter((f) => f.lastStatus === "error");
    }

    const responseStats = {
      total: mappedFeeds.length,
      active: mappedFeeds.filter((f) => f.enabled).length,
      errors: mappedFeeds.filter((f) => f.lastStatus === "error").length,
    };

    // Update cache with all feeds for future requests
    feedsCache = {
      data: { allFeeds: mappedFeeds, stats: responseStats },
      timestamp: Date.now()
    };

    return NextResponse.json({
      feeds: filtered,
      total: filtered.length,
      stats: responseStats,
    }, { headers: { 'Cache-Control': 'private, max-age=60' } });
  } catch (error) {
    console.error("Feeds fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch feeds" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, feedId } = body;

    if (action === "run") {
      const job = await db
        .insert(importJobs)
        .values({
          feedConfigId: feedId,
          status: "pending",
          startedAt: new Date(),
        })
        .returning();

      return NextResponse.json({ job: job[0] });
    }

    if (action === "run-all") {
      const activeFeeds = await db
        .select({ id: feedConfigs.id })
        .from(feedConfigs)
        .where(eq(feedConfigs.status, "active"));

      const jobs = await Promise.all(
        activeFeeds.map(feed => 
          db.insert(importJobs).values({
            feedConfigId: feed.id,
            status: "pending",
            startedAt: new Date(),
          }).returning()
        )
      );

      return NextResponse.json({ jobs: jobs.flat() });
    }

    // If no action specified, this is a request to create a new feed
    if (!action) {
      // Extract feed config fields from body
      const {
        dealerId,
        feedType,
        status,
        scheduleFrequency,
        vertical,
        connectionConfig,
        locationFilterEnabled,
        locationFilterField,
        locationFilterOperator,
        locationFilterValue,
        notes,
      } = body;

      // Validate required fields
      if (!dealerId) {
        return NextResponse.json({ error: "Dealer ID is required" }, { status: 400 });
      }
      if (!feedType) {
        return NextResponse.json({ error: "Feed type is required" }, { status: 400 });
      }

      // Create the new feed config
      const result = await db
        .insert(feedConfigs)
        .values({
          dealerId,
          feedType,
          status: status || "paused",
          scheduleFrequency: scheduleFrequency || "manual",
          vertical: vertical || null,
          connectionConfig: connectionConfig || "{}",
          locationFilterEnabled: locationFilterEnabled || false,
          locationFilterField: locationFilterField || null,
          locationFilterOperator: locationFilterOperator || null,
          locationFilterValue: locationFilterValue || null,
          notes: notes || null,
        })
        .returning();

      // Invalidate cache since we added a new feed
      feedsCache = { data: null, timestamp: 0 };

      return NextResponse.json({ feed: result[0] });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Feed action error:", error);
    return NextResponse.json({ error: "Failed to process feed action" }, { status: 500 });
  }
}
