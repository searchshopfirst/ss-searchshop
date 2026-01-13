import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

let statsCache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_TTL = 120000; // 2 minutes - stats don't change frequently

export async function GET() {
  try {
    // Check cache first
    if (statsCache.data && Date.now() - statsCache.timestamp < CACHE_TTL) {
      return NextResponse.json(statsCache.data, {
        headers: { 'Cache-Control': 'private, max-age=120' }
      });
    }

    // Combine multiple queries into a single query for efficiency
    const combinedStats = await db.execute(sql`
      WITH dealer_counts AS (
        SELECT 
          count(*)::int as total_dealers,
          count(*) FILTER (WHERE status = 'active')::int as active_dealers
        FROM dealers
      ),
      vehicle_counts AS (
        SELECT 
          count(*) FILTER (WHERE is_active = true AND LOWER(REPLACE(status, ' ', '-')) = 'in-stock')::int as active_listings
        FROM vehicles
      ),
      inventory_stats AS (
        SELECT 
          COUNT(DISTINCT d.id)::int as total_with_inventory,
          COUNT(DISTINCT d.id) FILTER (WHERE d.status = 'active')::int as active_with_inventory,
          COUNT(DISTINCT d.id) FILTER (WHERE d.status = 'active' AND v.scraper_name IS NOT NULL AND v.scraper_name != '')::int as active_scraper_dealers,
          COUNT(DISTINCT d.id) FILTER (WHERE d.status = 'active' AND v.feed_config_id IS NOT NULL)::int as active_feed_dealers
        FROM dealers d
        INNER JOIN vehicles v ON v.dealer_id = d.id
      )
      SELECT 
        dc.total_dealers,
        dc.active_dealers,
        vc.active_listings,
        ist.total_with_inventory,
        ist.active_with_inventory,
        ist.active_scraper_dealers,
        ist.active_feed_dealers
      FROM dealer_counts dc, vehicle_counts vc, inventory_stats ist
    `);

    const row = combinedStats.rows?.[0] as any;

    // Get by vertical (lighter query)
    const byVertical = await db
      .select({
        vertical: vehicles.vertical,
        listings: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(eq(vehicles.isActive, true))
      .groupBy(vehicles.vertical);

    // Get top states (lighter query with limit)
    const topStates = await db
      .select({
        state: dealers.state,
        dealers: sql<number>`count(distinct ${dealers.id})::int`,
        listings: sql<number>`count(distinct ${vehicles.id})::int`,
      })
      .from(dealers)
      .leftJoin(vehicles, eq(dealers.id, vehicles.dealerId))
      .where(eq(dealers.status, "active"))
      .groupBy(dealers.state)
      .orderBy(sql`count(distinct ${dealers.id}) DESC`)
      .limit(10);

    const totalDealers = row?.total_dealers || 0;
    const activeDealers = row?.active_dealers || 0;
    const activeListings = row?.active_listings || 0;
    
    const stats = {
      total: totalDealers,
      activeCount: activeDealers,
      totalDealers: totalDealers,
      activeDealers: activeDealers,
      activeListings: activeListings,
      dealersWithInventory: row?.total_with_inventory || 0,
      activeDealersWithInventory: row?.active_with_inventory || 0,
      activeScraperDealers: row?.active_scraper_dealers || 0,
      activeFeedDealers: row?.active_feed_dealers || 0,
      averageInventory: activeDealers ? Math.round(activeListings / activeDealers) : 0,
      byVertical: byVertical.map(v => ({
        vertical: v.vertical?.toLowerCase() || 'other',
        listings: v.listings,
      })),
      topStates: topStates.map(s => ({
        state: s.state,
        dealers: s.dealers,
        listings: s.listings,
      })),
    };

    // Cache the result
    statsCache.data = stats;
    statsCache.timestamp = Date.now();

    return NextResponse.json(stats, {
      headers: { 'Cache-Control': 'private, max-age=120' }
    });
  } catch (error) {
    console.error("Dealer stats error:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
