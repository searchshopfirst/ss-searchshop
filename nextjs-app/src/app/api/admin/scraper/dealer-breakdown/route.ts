import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

// Simple in-memory cache with 5 minute TTL
let breakdownCache: { data: any; timestamp: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface DealerBreakdown {
  apiDealerName: string;
  totalVehicles: number;
  mappedVehicles: number;
  unmappedVehicles: number;
  activeVehicles: number;
  pendingVehicles: number;
  liveVehicles: number; // Marketplace ready vehicles
  sampleSourceUrl: string | null;
  websiteDomain: string | null;
  mappedToDealerId: string | null;
  mappedToDealerName: string | null;
  mappingRuleName: string | null;
  hasMappingRule: boolean;
  suggestedDealerId: string | null;
  suggestedDealerName: string | null;
  matchConfidence: 'high' | 'medium' | 'low' | null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "true";
  
  console.log("[dealer-breakdown] GET request received, forceRefresh:", forceRefresh);
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    if (forceRefresh) {
      console.log("[dealer-breakdown] Clearing cache due to forceRefresh");
      breakdownCache = null;
    }

    const now = Date.now();
    if (!forceRefresh && breakdownCache && (now - breakdownCache.timestamp) < CACHE_TTL_MS) {
      console.log("[dealer-breakdown] Returning cached data");
      return NextResponse.json(breakdownCache.data);
    }

    console.log("[dealer-breakdown] Cache miss, running optimized queries...");
    
    const dealerMap = new Map<string, DealerBreakdown>();

    // Pre-fetch all dealers with websites for domain matching
    const dealersByDomain = new Map<string, { id: string; name: string }>();
    const dealersById = new Map<string, string>();
    try {
      const dealersResult = await db.execute(sql`
        SELECT id, name, website FROM dealers WHERE website IS NOT NULL AND website != ''
      `);
      for (const row of dealersResult.rows || []) {
        const r = row as any;
        dealersById.set(r.id, r.name);
        if (r.website) {
          try {
            const url = new URL(r.website.startsWith('http') ? r.website : `https://${r.website}`);
            const domain = url.hostname.replace(/^www\./, '').toLowerCase();
            dealersByDomain.set(domain, { id: r.id, name: r.name });
          } catch {
            // Invalid URL, skip
          }
        }
      }
      console.log(`[dealer-breakdown] Loaded ${dealersByDomain.size} dealers with websites`);
    } catch (err) {
      console.error("[dealer-breakdown] Error loading dealers:", err);
    }

    // Step 1: Get mapping rules (fast - small table)
    const mappingRules = new Map<string, { dealerId: string; dealerName: string; ruleName: string }>();
    try {
      const rulesResult = await db.execute(sql`
        SELECT 
          r.match_value as api_dealer_name,
          r.rule_name,
          r.dealer_id,
          d.name as dealer_name
        FROM scraper_dealer_mapping_rules r
        LEFT JOIN dealers d ON r.dealer_id = d.id
        WHERE r.source_field = 'Dealer_Name'
          AND r.is_active = true
          AND r.match_value IS NOT NULL
      `);
      
      console.log(`[dealer-breakdown] Found ${rulesResult.rows?.length || 0} mapping rules`);
      for (const row of rulesResult.rows || []) {
        const r = row as any;
        mappingRules.set(r.api_dealer_name, {
          dealerId: r.dealer_id,
          dealerName: r.dealer_name,
          ruleName: r.rule_name
        });
      }
    } catch (err) {
      console.error("[dealer-breakdown] Error fetching mapping rules:", err);
    }

    // Step 2: Get counts by dealer_id for MAPPED vehicles (fast - indexed)
    try {
      const mappedCounts = await db.execute(sql`
        SELECT 
          dealer_id,
          COUNT(*) as total_vehicles,
          SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_vehicles,
          SUM(CASE WHEN 
            (status = 'In Stock' OR status IS NULL) AND 
            is_active = true AND 
            array_length(image_urls, 1) >= 2 AND
            image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
            (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
            CASE 
              WHEN LOWER(vertical) = 'rv' THEN rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL
              WHEN LOWER(vertical) = 'boat' THEN boat_type_id IS NOT NULL
              WHEN LOWER(vertical) = 'auto' THEN auto_type_id IS NOT NULL
              WHEN LOWER(vertical) = 'cycle' THEN cycle_type_id IS NOT NULL
              WHEN LOWER(vertical) = 'atv' THEN atv_type_id IS NOT NULL
              WHEN LOWER(vertical) = 'snowmobile' THEN snowmobile_type_id IS NOT NULL
              ELSE false
            END
          THEN 1 ELSE 0 END) as live_vehicles
        FROM vehicles
        WHERE dealer_id IS NOT NULL
          AND scraper_name = 'Scraper API'
        GROUP BY dealer_id
      `);
      console.log(`[dealer-breakdown] Found ${mappedCounts.rows?.length || 0} mapped dealer groups`);

      // For each dealer_id, get ONE sample vehicle to extract the API dealer name (fast with LIMIT 1)
      for (const row of mappedCounts.rows || []) {
        const r = row as any;
        const dealerId = r.dealer_id;
        const dealerName = dealersById.get(dealerId);
        const totalVehicles = parseInt(r.total_vehicles) || 0;
        const activeVehicles = parseInt(r.active_vehicles) || 0;
        const liveVehicles = parseInt(r.live_vehicles) || 0;
        
        // Get one sample to extract the API dealer name
        const sampleResult = await db.execute(sql`
          SELECT raw_api_data->>'Dealer_Name' as api_dealer_name,
                 raw_api_data->>'Source_URL' as source_url
          FROM vehicles
          WHERE dealer_id = ${dealerId}
            AND scraper_name = 'Scraper API'
          LIMIT 1
        `);
        
        const sample = sampleResult.rows?.[0] as any;
        const apiDealerName = sample?.api_dealer_name || dealerName || 'Unknown';
        
        let websiteDomain: string | null = null;
        if (sample?.source_url) {
          try {
            websiteDomain = new URL(sample.source_url).hostname;
          } catch {}
        }
        
        const rule = mappingRules.get(apiDealerName);
        
        const existing = dealerMap.get(apiDealerName);
        // Active = mapped to a dealer. Pending = not yet mapped.
        // For mapped vehicles, all are "active" (have dealer), none are "pending"
        if (existing) {
          existing.totalVehicles += totalVehicles;
          existing.mappedVehicles += totalVehicles;
          existing.activeVehicles += totalVehicles; // All mapped = active
          existing.liveVehicles += liveVehicles;
        } else {
          dealerMap.set(apiDealerName, {
            apiDealerName,
            totalVehicles,
            mappedVehicles: totalVehicles,
            unmappedVehicles: 0,
            activeVehicles: totalVehicles, // All mapped = active
            pendingVehicles: 0, // None pending since all mapped
            liveVehicles, // Marketplace ready
            sampleSourceUrl: sample?.source_url,
            websiteDomain,
            mappedToDealerId: dealerId,
            mappedToDealerName: dealerName || null,
            mappingRuleName: rule?.ruleName || null,
            hasMappingRule: !!rule,
            suggestedDealerId: null,
            suggestedDealerName: null,
            matchConfidence: null,
          });
        }
      }
    } catch (err) {
      console.error("[dealer-breakdown] Error fetching mapped counts:", err);
    }

    // Step 3: Get ALL unique dealer names using recursive CTE (index-skip-scan pattern)
    // This efficiently finds all unique dealer names without scanning all rows
    let totalUnmappedVehicles = 0;
    try {
      // First, get total count of unmapped vehicles (fast query)
      const unmappedCountResult = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM vehicles
        WHERE dealer_id IS NULL
          AND scraper_name = 'Scraper API'
      `);
      totalUnmappedVehicles = parseInt((unmappedCountResult.rows?.[0] as any)?.count) || 0;
      console.log(`[dealer-breakdown] Total unmapped vehicles: ${totalUnmappedVehicles}`);

      // Single aggregate query for all unmapped dealers - much faster than N queries
      const unmappedDealersResult = await db.execute(sql`
        SELECT 
          raw_api_data->>'Dealer_Name' as api_dealer_name,
          COUNT(*) as total_vehicles,
          SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_vehicles,
          (array_agg(raw_api_data->>'Source_URL'))[1] as sample_source_url
        FROM vehicles
        WHERE dealer_id IS NULL
          AND scraper_name = 'Scraper API'
          AND raw_api_data->>'Dealer_Name' IS NOT NULL
          AND raw_api_data->>'Dealer_Name' != ''
        GROUP BY raw_api_data->>'Dealer_Name'
        ORDER BY COUNT(*) DESC
      `);
      
      console.log(`[dealer-breakdown] Found ${unmappedDealersResult.rows?.length || 0} unmapped dealer groups in single query`);
      
      // Process all unmapped dealers at once
      for (const row of unmappedDealersResult.rows || []) {
        const r = row as any;
        const apiDealerName = r.api_dealer_name;
        const sourceUrl = r.sample_source_url;
        const unmappedCount = parseInt(r.total_vehicles) || 0;
        const unmappedActive = parseInt(r.active_vehicles) || 0;
        
        // If already in map (has mapped vehicles), add the unmapped count to it
        if (dealerMap.has(apiDealerName)) {
          const existing = dealerMap.get(apiDealerName)!;
          existing.totalVehicles += unmappedCount;
          existing.unmappedVehicles = unmappedCount;
          existing.pendingVehicles += unmappedCount;
          continue;
        }
        
        let websiteDomain: string | null = null;
        if (sourceUrl) {
          try {
            websiteDomain = new URL(sourceUrl).hostname;
          } catch {}
        }
        
        // Check if this dealer has a mapping rule (even if vehicles aren't mapped yet)
        const existingRule = mappingRules.get(apiDealerName);
        
        // Try domain matching for suggestions
        let suggestedDealerId: string | null = null;
        let suggestedDealerName: string | null = null;
        let matchConfidence: 'high' | 'medium' | 'low' | null = null;
        
        if (websiteDomain) {
          const cleanDomain = websiteDomain.replace(/^www\./, '').toLowerCase();
          const matchedDealer = dealersByDomain.get(cleanDomain);
          if (matchedDealer) {
            suggestedDealerId = matchedDealer.id;
            suggestedDealerName = matchedDealer.name;
            matchConfidence = 'high';
          }
        }
        
        // Unmapped vehicles: active = 0 (no dealer), pending = all unmapped, live = 0
        dealerMap.set(apiDealerName, {
          apiDealerName,
          totalVehicles: unmappedCount,
          mappedVehicles: 0,
          unmappedVehicles: unmappedCount,
          activeVehicles: 0, // No dealer = not active
          pendingVehicles: unmappedCount, // All unmapped are pending
          liveVehicles: 0, // Can't be live without a dealer
          sampleSourceUrl: sourceUrl,
          websiteDomain,
          mappedToDealerId: existingRule?.dealerId || null,
          mappedToDealerName: existingRule?.dealerName || null,
          mappingRuleName: existingRule?.ruleName || null,
          hasMappingRule: !!existingRule,
          suggestedDealerId,
          suggestedDealerName,
          matchConfidence,
        });
      }
      
      // Also check for vehicles with NULL Dealer_Name (missing dealer info)
      const nullDealerResult = await db.execute(sql`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active
        FROM vehicles
        WHERE scraper_name = 'Scraper API'
          AND (raw_api_data->>'Dealer_Name' IS NULL OR raw_api_data->>'Dealer_Name' = '')
      `);
      
      const nullDealerCount = parseInt((nullDealerResult.rows?.[0] as any)?.total) || 0;
      const nullDealerActive = parseInt((nullDealerResult.rows?.[0] as any)?.active) || 0;
      
      if (nullDealerCount > 0) {
        console.log(`[dealer-breakdown] Found ${nullDealerCount} vehicles with NULL/empty Dealer_Name`);
        dealerMap.set("(No Dealer Name)", {
          apiDealerName: "(No Dealer Name)",
          totalVehicles: nullDealerCount,
          mappedVehicles: 0,
          unmappedVehicles: nullDealerCount,
          activeVehicles: nullDealerActive,
          pendingVehicles: nullDealerCount,
          liveVehicles: 0, // Can't be live without a dealer
          sampleSourceUrl: null,
          websiteDomain: null,
          mappedToDealerId: null,
          mappedToDealerName: null,
          mappingRuleName: null,
          hasMappingRule: false,
          suggestedDealerId: null,
          suggestedDealerName: null,
          matchConfidence: null,
        });
      }
    } catch (err) {
      console.error("[dealer-breakdown] Error fetching unique dealers:", err);
    }

    // Convert map to array and sort by total vehicles
    const dealers = Array.from(dealerMap.values())
      .sort((a, b) => b.totalVehicles - a.totalVehicles);
    
    // Calculate summary - count dealers with mapping rules OR mapped vehicles as "mapped"
    const totalMapped = dealers.filter(d => d.mappedToDealerId || d.hasMappingRule).length;
    const totalUnmapped = dealers.filter(d => !d.mappedToDealerId && !d.hasMappingRule).length;
    const totalWithSuggestions = dealers.filter(d => d.suggestedDealerId).length;
    
    const mappedVehiclesCount = dealers.reduce((sum, d) => sum + d.mappedVehicles, 0);
    const unmappedVehiclesCount = dealers.reduce((sum, d) => sum + d.unmappedVehicles, 0);
    
    console.log(`[dealer-breakdown] Summary: ${dealers.length} dealers, ${totalMapped} mapped, ${totalUnmapped} unmapped`);
    
    const result = {
      dealers,
      mappedDealers: dealers.filter(d => d.mappedToDealerId || d.hasMappingRule),
      unmappedDealers: dealers.filter(d => !d.mappedToDealerId && !d.hasMappingRule),
      suggestedDealers: dealers.filter(d => d.suggestedDealerId && !d.mappedToDealerId && !d.hasMappingRule),
      summary: {
        totalApiDealers: dealers.length,
        mappedDealers: totalMapped,
        unmappedDealers: totalUnmapped,
        dealersWithSuggestions: totalWithSuggestions,
        mappedVehicles: mappedVehiclesCount,
        unmappedVehicles: unmappedVehiclesCount,
        totalUnmappedInDb: totalUnmappedVehicles, // Total unmapped, not just what we sampled
      },
    };
    
    // Cache the result
    breakdownCache = { data: result, timestamp: now };
    console.log("[dealer-breakdown] Cached data");
    
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[dealer-breakdown] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer breakdown", details: error.message },
      { status: 500 }
    );
  }
}
