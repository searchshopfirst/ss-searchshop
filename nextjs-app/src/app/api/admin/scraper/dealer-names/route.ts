import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

// Simple in-memory cache with 5 minute TTL
let dealerNamesCache: { names: { name: string; count: number }[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Check cache first
    const now = Date.now();
    if (dealerNamesCache && (now - dealerNamesCache.timestamp) < CACHE_TTL_MS) {
      console.log("[dealer-names] Returning cached data");
      return NextResponse.json({ dealerNames: dealerNamesCache.names });
    }

    console.log("[dealer-names] Cache miss, fetching unique dealers from vehicles...");
    
    // Get unique dealer names directly from the vehicles table with counts
    // This reflects the actual current data in the API feed
    const result = await db.execute(sql`
      SELECT 
        raw_api_data->>'Dealer_Name' as name,
        COUNT(*) as count
      FROM vehicles
      WHERE scraper_name = 'Scraper API'
        AND raw_api_data->>'Dealer_Name' IS NOT NULL
        AND raw_api_data->>'Dealer_Name' != ''
      GROUP BY raw_api_data->>'Dealer_Name'
      ORDER BY raw_api_data->>'Dealer_Name' ASC
    `);
    
    const dealerNames = (result.rows || []).map((row: any) => ({
      name: row.name as string,
      count: parseInt(row.count as string, 10)
    }));

    console.log(`[dealer-names] Found ${dealerNames.length} unique dealers from vehicles`);

    // Update cache
    dealerNamesCache = { names: dealerNames, timestamp: now };

    return NextResponse.json({ dealerNames });
  } catch (error) {
    console.error("Get dealer names error:", error);
    // On error, return cached data if available (even if stale)
    if (dealerNamesCache) {
      console.log("[dealer-names] Error occurred, returning stale cache");
      return NextResponse.json({ dealerNames: dealerNamesCache.names });
    }
    return NextResponse.json({ dealerNames: [] });
  }
}
