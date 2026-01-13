import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { sql, eq, and, desc, asc, isNull, isNotNull } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const verticalFilter = url.searchParams.get("vertical") || "all";
  const sourceFilter = url.searchParams.get("source") || "all";

  try {
    // Build source condition
    let sourceCondition = sql`1=1`;
    if (sourceFilter === "scraper") {
      sourceCondition = sql`${vehicles.feedConfigId} IS NULL`;
    } else if (sourceFilter === "feed") {
      sourceCondition = sql`${vehicles.feedConfigId} IS NOT NULL`;
    }

    // Build vertical condition
    let verticalCondition = sql`1=1`;
    if (verticalFilter !== "all") {
      verticalCondition = sql`LOWER(${vehicles.vertical}) = LOWER(${verticalFilter})`;
    }

    // Get reconciliation-style breakdown by source and status
    const statsResult = await db.execute(sql`
      SELECT 
        -- Source breakdown
        COUNT(*) FILTER (WHERE feed_config_id IS NULL) as scraper_total,
        COUNT(*) FILTER (WHERE feed_config_id IS NOT NULL) as feeds_total,
        
        -- In Stock (Live): is_active = true (all active vehicles)
        COUNT(*) FILTER (WHERE feed_config_id IS NULL AND is_active = true) as scraper_in_stock_live,
        COUNT(*) FILTER (WHERE feed_config_id IS NOT NULL AND is_active = true) as feeds_in_stock_live,
        
        -- Sold (Live): is_active = false, has 2+ images, updated within 10 days
        COUNT(*) FILTER (WHERE 
          feed_config_id IS NULL AND
          is_active = false AND 
          array_length(image_urls, 1) >= 2 AND
          updated_at >= NOW() - INTERVAL '10 days'
        ) as scraper_sold_live,
        COUNT(*) FILTER (WHERE 
          feed_config_id IS NOT NULL AND
          is_active = false AND 
          array_length(image_urls, 1) >= 2 AND
          updated_at >= NOW() - INTERVAL '10 days'
        ) as feeds_sold_live,
        
        -- Sold (Not Live): is_active = false, has 2+ images, updated > 10 days ago
        COUNT(*) FILTER (WHERE 
          feed_config_id IS NULL AND
          is_active = false AND 
          array_length(image_urls, 1) >= 2 AND
          updated_at < NOW() - INTERVAL '10 days'
        ) as scraper_sold_not_live,
        COUNT(*) FILTER (WHERE 
          feed_config_id IS NOT NULL AND
          is_active = false AND 
          array_length(image_urls, 1) >= 2 AND
          updated_at < NOW() - INTERVAL '10 days'
        ) as feeds_sold_not_live,
        
        -- Pending (Missing Info): is_active = false AND missing images
        COUNT(*) FILTER (WHERE 
          feed_config_id IS NULL AND
          is_active = false AND
          (image_urls IS NULL OR array_length(image_urls, 1) IS NULL OR array_length(image_urls, 1) < 2 OR image_urls[1] IS NULL OR image_urls[1] = '')
        ) as scraper_pending_missing_info,
        COUNT(*) FILTER (WHERE 
          feed_config_id IS NOT NULL AND
          is_active = false AND
          (image_urls IS NULL OR array_length(image_urls, 1) IS NULL OR array_length(image_urls, 1) < 2 OR image_urls[1] IS NULL OR image_urls[1] = '')
        ) as feeds_pending_missing_info,
        
        -- All statuses count
        COUNT(*) as total_vehicles
      FROM vehicles
      WHERE ${verticalCondition}
    `);

    const row = (statsResult.rows?.[0] || (statsResult as any)?.[0] || {}) as any;
    
    const scraperTotal = Number(row.scraper_total) || 0;
    const feedsTotal = Number(row.feeds_total) || 0;
    const scraperInStockLive = Number(row.scraper_in_stock_live) || 0;
    const feedsInStockLive = Number(row.feeds_in_stock_live) || 0;
    const scraperSoldLive = Number(row.scraper_sold_live) || 0;
    const feedsSoldLive = Number(row.feeds_sold_live) || 0;
    const scraperSoldNotLive = Number(row.scraper_sold_not_live) || 0;
    const feedsSoldNotLive = Number(row.feeds_sold_not_live) || 0;
    const scraperPendingMissingInfo = Number(row.scraper_pending_missing_info) || 0;
    const feedsPendingMissingInfo = Number(row.feeds_pending_missing_info) || 0;

    // Get dealer counts
    const dealerStatsResult = await db.execute(sql`
      SELECT 
        COUNT(DISTINCT dealer_id) FILTER (WHERE dealer_id IS NOT NULL) as total_dealers,
        COUNT(DISTINCT dealer_id) FILTER (WHERE dealer_id IS NOT NULL AND feed_config_id IS NULL) as scraper_dealers,
        COUNT(DISTINCT dealer_id) FILTER (WHERE dealer_id IS NOT NULL AND feed_config_id IS NOT NULL) as feed_dealers
      FROM vehicles
      WHERE ${verticalCondition}
    `);

    const dealerRow = (dealerStatsResult.rows?.[0] || (dealerStatsResult as any)?.[0] || {}) as any;
    const totalDealers = Number(dealerRow.total_dealers) || 0;
    const scraperDealers = Number(dealerRow.scraper_dealers) || 0;
    const feedDealers = Number(dealerRow.feed_dealers) || 0;

    // Get top dealers by vehicle count with source/status breakdown matching reconciliation table
    const topDealersQuery = await db.execute(sql`
      SELECT 
        d.id,
        d.name,
        v.vertical,
        CASE WHEN v.feed_config_id IS NULL THEN 'scraper' ELSE 'feed' END as source,
        COUNT(*) as total_count,
        -- In Stock (Live): is_active = true
        COUNT(*) FILTER (WHERE v.is_active = true) as in_stock_live,
        -- Sold (Live): is_active = false, has 2+ images, updated within 10 days
        COUNT(*) FILTER (WHERE 
          v.is_active = false AND 
          array_length(v.image_urls, 1) >= 2 AND
          v.updated_at >= NOW() - INTERVAL '10 days'
        ) as sold_live,
        -- Sold (Not Live): is_active = false, has 2+ images, updated > 10 days ago
        COUNT(*) FILTER (WHERE 
          v.is_active = false AND 
          array_length(v.image_urls, 1) >= 2 AND
          v.updated_at < NOW() - INTERVAL '10 days'
        ) as sold_not_live,
        -- Pending (Missing Info): is_active = false AND missing images
        COUNT(*) FILTER (WHERE 
          v.is_active = false AND
          (v.image_urls IS NULL OR array_length(v.image_urls, 1) IS NULL OR array_length(v.image_urls, 1) < 2 OR v.image_urls[1] IS NULL OR v.image_urls[1] = '')
        ) as pending_missing_info
      FROM vehicles v
      JOIN dealers d ON v.dealer_id = d.id
      WHERE ${verticalCondition} AND ${sourceCondition}
      GROUP BY d.id, d.name, v.vertical, source
      ORDER BY total_count DESC
      LIMIT 100
    `);

    const dealers = (topDealersQuery.rows || topDealersQuery || []).map((d: any) => ({
      id: d.id,
      name: d.name || 'Unknown Dealer',
      vertical: d.vertical || 'unknown',
      source: d.source,
      totalCount: Number(d.total_count) || 0,
      inStockLive: Number(d.in_stock_live) || 0,
      soldLive: Number(d.sold_live) || 0,
      soldNotLive: Number(d.sold_not_live) || 0,
      pendingMissingInfo: Number(d.pending_missing_info) || 0,
    }));

    // Calculate totals based on filters
    let totalActive = scraperInStockLive + feedsInStockLive;
    let totalSold = scraperSoldLive + feedsSoldLive + scraperSoldNotLive + feedsSoldNotLive;
    let totalExcluded = scraperPendingMissingInfo + feedsPendingMissingInfo;
    let totalVehicles = scraperTotal + feedsTotal;

    if (sourceFilter === "scraper") {
      totalActive = scraperInStockLive;
      totalSold = scraperSoldLive + scraperSoldNotLive;
      totalExcluded = scraperPendingMissingInfo;
      totalVehicles = scraperTotal;
    } else if (sourceFilter === "feed") {
      totalActive = feedsInStockLive;
      totalSold = feedsSoldLive + feedsSoldNotLive;
      totalExcluded = feedsPendingMissingInfo;
      totalVehicles = feedsTotal;
    }

    return NextResponse.json({
      dealers,
      totals: {
        totalDealers,
        totalActive,
        totalSold,
        totalExcluded,
        totalVehicles,
      },
      reconciliation: {
        scraper: {
          total: scraperTotal,
          dealers: scraperDealers,
          inStockLive: scraperInStockLive,
          soldLive: scraperSoldLive,
          soldNotLive: scraperSoldNotLive,
          pendingMissingInfo: scraperPendingMissingInfo,
        },
        feeds: {
          total: feedsTotal,
          dealers: feedDealers,
          inStockLive: feedsInStockLive,
          soldLive: feedsSoldLive,
          soldNotLive: feedsSoldNotLive,
          pendingMissingInfo: feedsPendingMissingInfo,
        },
        totals: {
          total: scraperTotal + feedsTotal,
          dealers: totalDealers,
          inStockLive: scraperInStockLive + feedsInStockLive,
          soldLive: scraperSoldLive + feedsSoldLive,
          soldNotLive: scraperSoldNotLive + feedsSoldNotLive,
          pendingMissingInfo: scraperPendingMissingInfo + feedsPendingMissingInfo,
        }
      }
    });
  } catch (error) {
    console.error("Get dealer summary error:", error);
    return NextResponse.json({ 
      dealers: [], 
      totals: { totalDealers: 0, totalActive: 0, totalSold: 0, totalExcluded: 0, totalVehicles: 0 },
      reconciliation: {
        scraper: { total: 0, dealers: 0, inStockLive: 0, soldLive: 0, soldNotLive: 0, pendingMissingInfo: 0 },
        feeds: { total: 0, dealers: 0, inStockLive: 0, soldLive: 0, soldNotLive: 0, pendingMissingInfo: 0 },
        totals: { total: 0, dealers: 0, inStockLive: 0, soldLive: 0, soldNotLive: 0, pendingMissingInfo: 0 }
      }
    });
  }
}
