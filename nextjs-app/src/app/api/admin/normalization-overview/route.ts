import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { sql, eq, and, count } from "drizzle-orm";
import { 
  unmatchedValues,
  rvTypeAliases, rvMakeAliases, rvModelAliases, rvFloorplanAliases,
  boatTypeAliases, boatMakeAliases, boatModelAliases,
  cycleTypeAliases, cycleMakeAliases, cycleModelAliases,
  atvTypeAliases, atvMakeAliases, atvModelAliases,
  snowmobileTypeAliases, snowmobileMakeAliases, snowmobileModelAliases,
  autoTypeAliases, autoMakeAliases, autoModelAliases
} from "@/lib/db/schema";

const cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_TTL = 300000; // 5 minute cache - these stats don't change frequently

// Export function to invalidate cache from other routes (e.g., flush, import)
export function invalidateNormalizationOverviewCache() {
  cache.data = null;
  cache.timestamp = 0;
  console.log('[normalization-overview] Cache invalidated');
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check for force refresh query parameter
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get('forceRefresh') === 'true';

  const headers = {
    'Cache-Control': 'private, max-age=60',
  };

  try {
    // Return cached data if fresh (unless forceRefresh is requested)
    if (!forceRefresh && cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
      return NextResponse.json(cache.data, { headers });
    }
    
    // Clear cache if force refresh
    if (forceRefresh) {
      console.log('[normalization-overview] Force refresh requested');
      cache.data = null;
      cache.timestamp = 0;
    }

    const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];

    // Run all vertical queries in parallel
    const results = await Promise.all(
      verticals.map(async (vertical) => {
        const typeColumn = `${vertical}_type_id`;
        const makeColumn = `${vertical}_make_id`;
        const modelColumn = `${vertical}_model_id`;

        // Single aggregated query per vertical - much more efficient
        // Source detection: feed_config_id IS NOT NULL = Feeds, feed_config_id IS NULL = Scraper
        const statsResult = await db.execute(sql`
          SELECT 
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE feed_config_id IS NOT NULL) as feed_vehicles,
            COUNT(*) FILTER (WHERE feed_config_id IS NULL) as scraper_vehicles,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL) as mapped_vehicles,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND feed_config_id IS NOT NULL) as mapped_feeds,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND feed_config_id IS NULL) as mapped_scraper,
            COUNT(*) FILTER (WHERE 
              (status = 'In Stock' OR status IS NULL) AND 
              is_active = true AND 
              array_length(image_urls, 1) >= 2 AND
              image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0)
              ${vertical === 'rv' ? sql`AND rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL` : 
                vertical === 'boat' ? sql`AND boat_type_id IS NOT NULL` :
                vertical === 'auto' ? sql`AND auto_type_id IS NOT NULL` :
                vertical === 'cycle' ? sql`AND cycle_type_id IS NOT NULL` :
                vertical === 'atv' ? sql`AND atv_type_id IS NOT NULL` :
                vertical === 'snowmobile' ? sql`AND snowmobile_type_id IS NOT NULL` : sql``}
            ) as marketplace_ready,
            COUNT(*) FILTER (WHERE 
              (status = 'In Stock' OR status IS NULL) AND 
              is_active = true AND 
              array_length(image_urls, 1) >= 2 AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              dealer_id IS NOT NULL AND feed_config_id IS NOT NULL
              ${vertical === 'rv' ? sql`AND rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL` : 
                vertical === 'boat' ? sql`AND boat_type_id IS NOT NULL` :
                vertical === 'auto' ? sql`AND auto_type_id IS NOT NULL` :
                vertical === 'cycle' ? sql`AND cycle_type_id IS NOT NULL` :
                vertical === 'atv' ? sql`AND atv_type_id IS NOT NULL` :
                vertical === 'snowmobile' ? sql`AND snowmobile_type_id IS NOT NULL` : sql``}
            ) as marketplace_ready_feeds,
            COUNT(*) FILTER (WHERE 
              (status = 'In Stock' OR status IS NULL) AND 
              is_active = true AND 
              array_length(image_urls, 1) >= 2 AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              feed_config_id IS NULL
              ${vertical === 'rv' ? sql`AND rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL` : 
                vertical === 'boat' ? sql`AND boat_type_id IS NOT NULL` :
                vertical === 'auto' ? sql`AND auto_type_id IS NOT NULL` :
                vertical === 'cycle' ? sql`AND cycle_type_id IS NOT NULL` :
                vertical === 'atv' ? sql`AND atv_type_id IS NOT NULL` :
                vertical === 'snowmobile' ? sql`AND snowmobile_type_id IS NOT NULL` : sql``}
            ) as marketplace_ready_scraper,
            COUNT(*) FILTER (WHERE status = 'Sold') as sold,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND
              image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              year IS NOT NULL AND year > 0 AND
              make IS NOT NULL AND make != '' AND
              model IS NOT NULL AND model != ''
              ${vertical === 'rv' ? sql`AND rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL` : 
                vertical === 'boat' ? sql`AND boat_type_id IS NOT NULL` :
                vertical === 'auto' ? sql`AND auto_type_id IS NOT NULL` :
                vertical === 'cycle' ? sql`AND cycle_type_id IS NOT NULL` :
                vertical === 'atv' ? sql`AND atv_type_id IS NOT NULL` :
                vertical === 'snowmobile' ? sql`AND snowmobile_type_id IS NOT NULL` : sql``}
            ) as inactive_eligible,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              NOT (
                array_length(image_urls, 1) >= 2 AND
                image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
                (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
                year IS NOT NULL AND year > 0 AND
                make IS NOT NULL AND make != '' AND
                model IS NOT NULL AND model != ''
                ${vertical === 'rv' ? sql`AND rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL` : 
                  vertical === 'boat' ? sql`AND boat_type_id IS NOT NULL` :
                  vertical === 'auto' ? sql`AND auto_type_id IS NOT NULL` :
                  vertical === 'cycle' ? sql`AND cycle_type_id IS NOT NULL` :
                  vertical === 'atv' ? sql`AND atv_type_id IS NOT NULL` :
                  vertical === 'snowmobile' ? sql`AND snowmobile_type_id IS NOT NULL` : sql``}
              )
            ) as inactive_ineligible,
            COUNT(*) FILTER (WHERE status = 'pending') as pending,
            COUNT(*) FILTER (WHERE 
              is_active = true AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              NOT (
                array_length(image_urls, 1) >= 2 AND
                image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
                (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0)
                ${vertical === 'rv' ? sql`AND rv_type_id IS NOT NULL AND rv_floorplan_id IS NOT NULL` : 
                  vertical === 'boat' ? sql`AND boat_type_id IS NOT NULL` :
                  vertical === 'auto' ? sql`AND auto_type_id IS NOT NULL` :
                  vertical === 'cycle' ? sql`AND cycle_type_id IS NOT NULL` :
                  vertical === 'atv' ? sql`AND atv_type_id IS NOT NULL` :
                  vertical === 'snowmobile' ? sql`AND snowmobile_type_id IS NOT NULL` : sql``}
              )
            ) as active_not_ready,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              (image_urls IS NULL OR array_length(image_urls, 1) < 2 OR image_urls[1] IS NULL OR image_urls[1] = '')
            ) as inactive_missing_images,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) <= 0 AND COALESCE(retail_price::numeric, 0) <= 0)
            ) as inactive_missing_pricing,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              (year IS NULL OR year <= 0)
            ) as inactive_missing_year,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              year IS NOT NULL AND year > 0 AND
              (make IS NULL OR make = '')
            ) as inactive_missing_make,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              year IS NOT NULL AND year > 0 AND
              make IS NOT NULL AND make != '' AND
              (model IS NULL OR model = '')
            ) as inactive_missing_model,
            COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              year IS NOT NULL AND year > 0 AND
              make IS NOT NULL AND make != '' AND
              model IS NOT NULL AND model != '' AND
              ${sql.raw(typeColumn)} IS NULL
            ) as inactive_missing_type,
            ${vertical === 'rv' ? sql`COUNT(*) FILTER (WHERE 
              is_active = false AND 
              (status IS NULL OR (status != 'Sold' AND status != 'pending')) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              year IS NOT NULL AND year > 0 AND
              make IS NOT NULL AND make != '' AND
              model IS NOT NULL AND model != '' AND
              rv_type_id IS NOT NULL AND
              rv_floorplan_id IS NULL
            ) as inactive_missing_floorplan,` : sql``}
            COUNT(DISTINCT type) FILTER (WHERE type IS NOT NULL AND type != '') as total_types,
            COUNT(DISTINCT type) FILTER (WHERE type IS NOT NULL AND type != '' AND ${sql.raw(typeColumn)} IS NOT NULL) as normalized_types,
            COUNT(DISTINCT make) FILTER (WHERE make IS NOT NULL AND make != '') as total_makes,
            COUNT(DISTINCT make) FILTER (WHERE make IS NOT NULL AND make != '' AND ${sql.raw(makeColumn)} IS NOT NULL) as normalized_makes,
            COUNT(DISTINCT model) FILTER (WHERE model IS NOT NULL AND model != '') as total_models,
            COUNT(DISTINCT model) FILTER (WHERE model IS NOT NULL AND model != '' AND ${sql.raw(modelColumn)} IS NOT NULL) as normalized_models
            ${vertical === 'rv' ? sql`, COUNT(*) FILTER (WHERE rv_floorplan_id IS NOT NULL) as normalized_floorplans` : sql``},
            -- Mutually exclusive not-live breakdown (for mapped vehicles only)
            -- Priority: sold > inactive > no_images > only_one_image > missing_price > bad_status > missing_type_id
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND status = 'Sold') as nl_sold,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND is_active = false AND status != 'Sold') as nl_inactive,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND is_active = true AND (status IS NULL OR status != 'Sold') AND (image_urls IS NULL OR array_length(image_urls, 1) IS NULL OR array_length(image_urls, 1) = 0)) as nl_no_images,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND is_active = true AND (status IS NULL OR status != 'Sold') AND array_length(image_urls, 1) = 1) as nl_only_one_image,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND is_active = true AND (status IS NULL OR status != 'Sold') AND array_length(image_urls, 1) >= 2 AND (COALESCE(advertised_price::numeric, 0) <= 0 AND COALESCE(retail_price::numeric, 0) <= 0)) as nl_missing_price,
            COUNT(*) FILTER (WHERE dealer_id IS NOT NULL AND is_active = true AND status IS NOT NULL AND status != 'In Stock' AND status != 'Sold' AND array_length(image_urls, 1) >= 2 AND (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0)) as nl_bad_status,
            -- Missing type: has everything but missing type_id
            COUNT(*) FILTER (WHERE 
              dealer_id IS NOT NULL AND is_active = true AND (status = 'In Stock' OR status IS NULL) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              ${vertical === 'rv' ? sql`rv_type_id IS NULL` :
                vertical === 'boat' ? sql`boat_type_id IS NULL` :
                vertical === 'auto' ? sql`auto_type_id IS NULL` :
                vertical === 'cycle' ? sql`cycle_type_id IS NULL` :
                vertical === 'atv' ? sql`atv_type_id IS NULL` :
                vertical === 'snowmobile' ? sql`snowmobile_type_id IS NULL` : sql`false`}
            ) as nl_missing_type,
            -- Missing floorplan: RV only - has type but missing floorplan
            ${vertical === 'rv' ? sql`COUNT(*) FILTER (WHERE 
              dealer_id IS NOT NULL AND is_active = true AND (status = 'In Stock' OR status IS NULL) AND
              array_length(image_urls, 1) >= 2 AND image_urls[1] IS NOT NULL AND image_urls[1] != '' AND
              (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0) AND
              rv_type_id IS NOT NULL AND rv_floorplan_id IS NULL
            ) as nl_missing_floorplan` : sql`0 as nl_missing_floorplan`}
          FROM vehicles
          WHERE LOWER(vertical) = LOWER(${vertical})
        `);

        // Get alias counts and unmatched counts for consistent percentage calculation
        let typeAliasCount = 0;
        let makeAliasCount = 0;
        let modelAliasCount = 0;
        let floorplanAliasCount = 0;

        if (vertical === 'rv') {
          const [typeResult, makeResult, modelResult, floorplanResult] = await Promise.all([
            db.select({ count: count() }).from(rvTypeAliases),
            db.select({ count: count() }).from(rvMakeAliases),
            db.select({ count: count() }).from(rvModelAliases),
            db.select({ count: count() }).from(rvFloorplanAliases),
          ]);
          typeAliasCount = typeResult[0]?.count || 0;
          makeAliasCount = makeResult[0]?.count || 0;
          modelAliasCount = modelResult[0]?.count || 0;
          floorplanAliasCount = floorplanResult[0]?.count || 0;
        } else if (vertical === 'boat') {
          const [typeResult, makeResult, modelResult] = await Promise.all([
            db.select({ count: count() }).from(boatTypeAliases),
            db.select({ count: count() }).from(boatMakeAliases),
            db.select({ count: count() }).from(boatModelAliases),
          ]);
          typeAliasCount = typeResult[0]?.count || 0;
          makeAliasCount = makeResult[0]?.count || 0;
          modelAliasCount = modelResult[0]?.count || 0;
        } else if (vertical === 'cycle') {
          const [typeResult, makeResult, modelResult] = await Promise.all([
            db.select({ count: count() }).from(cycleTypeAliases),
            db.select({ count: count() }).from(cycleMakeAliases),
            db.select({ count: count() }).from(cycleModelAliases),
          ]);
          typeAliasCount = typeResult[0]?.count || 0;
          makeAliasCount = makeResult[0]?.count || 0;
          modelAliasCount = modelResult[0]?.count || 0;
        } else if (vertical === 'atv') {
          const [typeResult, makeResult, modelResult] = await Promise.all([
            db.select({ count: count() }).from(atvTypeAliases),
            db.select({ count: count() }).from(atvMakeAliases),
            db.select({ count: count() }).from(atvModelAliases),
          ]);
          typeAliasCount = typeResult[0]?.count || 0;
          makeAliasCount = makeResult[0]?.count || 0;
          modelAliasCount = modelResult[0]?.count || 0;
        } else if (vertical === 'snowmobile') {
          const [typeResult, makeResult, modelResult] = await Promise.all([
            db.select({ count: count() }).from(snowmobileTypeAliases),
            db.select({ count: count() }).from(snowmobileMakeAliases),
            db.select({ count: count() }).from(snowmobileModelAliases),
          ]);
          typeAliasCount = typeResult[0]?.count || 0;
          makeAliasCount = makeResult[0]?.count || 0;
          modelAliasCount = modelResult[0]?.count || 0;
        } else if (vertical === 'auto') {
          const [typeResult, makeResult, modelResult] = await Promise.all([
            db.select({ count: count() }).from(autoTypeAliases),
            db.select({ count: count() }).from(autoMakeAliases),
            db.select({ count: count() }).from(autoModelAliases),
          ]);
          typeAliasCount = typeResult[0]?.count || 0;
          makeAliasCount = makeResult[0]?.count || 0;
          modelAliasCount = modelResult[0]?.count || 0;
        }

        // Get unmatched counts (excluding excluded items - handle NULL as not excluded)
        const [unmatchedTypeResult, unmatchedMakeResult, unmatchedModelResult, unmatchedFloorplanResult] = await Promise.all([
          db.select({ count: count() }).from(unmatchedValues).where(and(
            eq(unmatchedValues.vertical, vertical),
            eq(unmatchedValues.entityType, 'type'),
            eq(unmatchedValues.resolved, false),
            sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
          )),
          db.select({ count: count() }).from(unmatchedValues).where(and(
            eq(unmatchedValues.vertical, vertical),
            eq(unmatchedValues.entityType, 'make'),
            eq(unmatchedValues.resolved, false),
            sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
          )),
          db.select({ count: count() }).from(unmatchedValues).where(and(
            eq(unmatchedValues.vertical, vertical),
            eq(unmatchedValues.entityType, 'model'),
            eq(unmatchedValues.resolved, false),
            sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
          )),
          db.select({ count: count() }).from(unmatchedValues).where(and(
            eq(unmatchedValues.vertical, vertical),
            eq(unmatchedValues.entityType, 'floorplan'),
            eq(unmatchedValues.resolved, false),
            sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
          )),
        ]);

        const unmatchedTypeCount = unmatchedTypeResult[0]?.count || 0;
        const unmatchedMakeCount = unmatchedMakeResult[0]?.count || 0;
        const unmatchedModelCount = unmatchedModelResult[0]?.count || 0;
        const unmatchedFloorplanCount = unmatchedFloorplanResult[0]?.count || 0;

        const row = (statsResult.rows?.[0] || (statsResult as any)[0] || {}) as any;
        const total = Number(row.total) || 0;
        const feedVehicles = Number(row.feed_vehicles) || 0;
        const scraperVehicles = Number(row.scraper_vehicles) || 0;
        const mappedVehicles = Number(row.mapped_vehicles) || 0;
        const mappedFeeds = Number(row.mapped_feeds) || 0;
        const mappedScraper = Number(row.mapped_scraper) || 0;
        const marketplaceReady = Number(row.marketplace_ready) || 0;
        const marketplaceReadyFeeds = Number(row.marketplace_ready_feeds) || 0;
        const marketplaceReadyScraper = Number(row.marketplace_ready_scraper) || 0;
        const sold = Number(row.sold) || 0;
        const inactiveEligible = Number(row.inactive_eligible) || 0;
        const inactiveIneligible = Number(row.inactive_ineligible) || 0;
        const pending = Number(row.pending) || 0;
        const activeNotReady = Number(row.active_not_ready) || 0;
        const inactiveMissingImages = Number(row.inactive_missing_images) || 0;
        const inactiveMissingPricing = Number(row.inactive_missing_pricing) || 0;
        const inactiveMissingYear = Number(row.inactive_missing_year) || 0;
        const inactiveMissingMake = Number(row.inactive_missing_make) || 0;
        const inactiveMissingModel = Number(row.inactive_missing_model) || 0;
        const inactiveMissingType = Number(row.inactive_missing_type) || 0;
        const inactiveMissingFloorplan = vertical === 'rv' ? Number(row.inactive_missing_floorplan) || 0 : 0;
        const normalizedFloorplans = vertical === 'rv' ? Number(row.normalized_floorplans) || 0 : 0;
        
        // Mutually exclusive not-live breakdown
        const nlSold = Number(row.nl_sold) || 0;
        const nlInactive = Number(row.nl_inactive) || 0;
        const nlNoImages = Number(row.nl_no_images) || 0;
        const nlOnlyOneImage = Number(row.nl_only_one_image) || 0;
        const nlMissingPrice = Number(row.nl_missing_price) || 0;
        const nlBadStatus = Number(row.nl_bad_status) || 0;
        const nlMissingType = Number(row.nl_missing_type) || 0;
        const nlMissingFloorplan = Number(row.nl_missing_floorplan) || 0;

        // Calculate percentages using alias counts / (alias counts + unmatched counts)
        // This matches the stat cards calculation for consistency
        const totalTypeValues = typeAliasCount + unmatchedTypeCount;
        const totalMakeValues = makeAliasCount + unmatchedMakeCount;
        const totalModelValues = modelAliasCount + unmatchedModelCount;
        const totalFloorplanValues = floorplanAliasCount + unmatchedFloorplanCount;

        const typePct = totalTypeValues > 0 ? (typeAliasCount / totalTypeValues) * 100 : 100;
        const makePct = totalMakeValues > 0 ? (makeAliasCount / totalMakeValues) * 100 : 100;
        const modelPct = totalModelValues > 0 ? (modelAliasCount / totalModelValues) * 100 : 100;
        const floorplanPct = totalFloorplanValues > 0 && vertical === 'rv' ? (floorplanAliasCount / totalFloorplanValues) * 100 : 100;

        const fieldsToAverage = vertical === 'rv' 
          ? [typePct, makePct, modelPct, floorplanPct] 
          : [typePct, makePct, modelPct];
        const overallPercentage = fieldsToAverage.length > 0
          ? Math.round(fieldsToAverage.reduce((a, b) => a + b, 0) / fieldsToAverage.length)
          : 0;

        const normalized = Math.round((overallPercentage / 100) * total);
        const hidden = total - marketplaceReady;

        return {
          vertical,
          data: {
            total,
            feedVehicles,
            scraperVehicles,
            mappedVehicles,
            mappedFeeds,
            mappedScraper,
            normalized,
            percentage: overallPercentage,
            breakdown: {
              type: { 
                count: typeAliasCount, 
                total: totalTypeValues,
                percentage: Math.round(typePct) 
              },
              make: { 
                count: makeAliasCount, 
                total: totalMakeValues,
                percentage: Math.round(makePct) 
              },
              model: { 
                count: modelAliasCount, 
                total: totalModelValues,
                percentage: Math.round(modelPct) 
              },
              ...(vertical === 'rv' ? { 
                floorplan: { 
                  count: floorplanAliasCount, 
                  total: totalFloorplanValues,
                  percentage: Math.round(floorplanPct) 
                } 
              } : {})
            },
            aliasCounts: {
              type: typeAliasCount,
              make: makeAliasCount,
              model: modelAliasCount,
              floorplan: floorplanAliasCount,
            },
            unmatchedCounts: {
              type: unmatchedTypeCount,
              make: unmatchedMakeCount,
              model: unmatchedModelCount,
              floorplan: unmatchedFloorplanCount,
            },
            marketplace: {
              total,
              marketplaceReady,
              marketplaceReadyFeeds,
              marketplaceReadyScraper,
              hidden,
              // Mutually exclusive not-live breakdown (mapped vehicles only)
              notLiveBreakdown: {
                sold: nlSold,
                inactive: nlInactive,
                no_images: nlNoImages,
                only_one_image: nlOnlyOneImage,
                missing_price: nlMissingPrice,
                bad_status: nlBadStatus,
                missing_type: nlMissingType,
                missing_floorplan: nlMissingFloorplan,
              },
              hiddenReasons: {
                sold,
                inactiveEligible,
                inactiveIneligible,
                pending,
                activeNotReady,
                inactiveIneligibleBreakdown: {
                  missingImages: inactiveMissingImages,
                  missingPricing: inactiveMissingPricing,
                  missingYear: inactiveMissingYear,
                  missingMake: inactiveMissingMake,
                  missingModel: inactiveMissingModel,
                  missingType: inactiveMissingType,
                  missingFloorplan: inactiveMissingFloorplan
                }
              }
            }
          }
        };
      })
    );

    // Convert array to object
    const overview: Record<string, any> = {};
    for (const result of results) {
      overview[result.vertical] = result.data;
    }

    // Update cache
    cache.data = overview;
    cache.timestamp = Date.now();

    return NextResponse.json(overview, { headers });
  } catch (error) {
    console.error("Get normalization overview error:", error);
    return NextResponse.json({}, { status: 500 });
  }
}
