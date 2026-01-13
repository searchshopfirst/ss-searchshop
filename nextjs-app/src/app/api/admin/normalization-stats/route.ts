import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { 
  vehicles, unmatchedValues,
  rvTypeAliases, rvMakeAliases, rvModelAliases, rvFloorplanAliases,
  boatTypeAliases, boatMakeAliases, boatModelAliases,
  cycleTypeAliases, cycleMakeAliases, cycleModelAliases,
  atvTypeAliases, atvMakeAliases, atvModelAliases,
  snowmobileTypeAliases, snowmobileMakeAliases, snowmobileModelAliases,
  autoTypeAliases, autoMakeAliases, autoModelAliases
} from "@/lib/db/schema";
import { sql, and, eq, or, count } from "drizzle-orm";

// Per-vertical cache with 5 minute TTL
const statsCache: Map<string, { data: any; timestamp: number }> = new Map();
const CACHE_TTL = 300000; // 5 minutes

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const headers = {
    'Cache-Control': 'private, max-age=300',
  };

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get('vertical') || 'rv';
    
    // Check cache first
    const cached = statsCache.get(vertical);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data, { headers });
    }

    // Handle "all" verticals by aggregating
    if (vertical === 'all') {
      const allVerticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      
      // Aggregate total dealer-mapped vehicles across all verticals (matches Vertical Breakdown)
      const totalVehiclesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(sql`${vehicles.dealerId} IS NOT NULL`);
      const totalVehicles = totalVehiclesResult[0]?.count || 0;
      
      // Aggregate feed vehicles (has dealer, no scraper name)
      const feedVehiclesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`${vehicles.dealerId} IS NOT NULL`,
          or(
            sql`${vehicles.scraperName} IS NULL`,
            sql`${vehicles.scraperName} = ''`
          )
        ));
      const feedVehicles = feedVehiclesResult[0]?.count || 0;
      
      // Aggregate scraper vehicles (has dealer, has scraper name)
      const scraperVehiclesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`${vehicles.dealerId} IS NOT NULL`,
          sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.scraperName} != ''`
        ));
      const scraperVehicles = scraperVehiclesResult[0]?.count || 0;
      
      // Aggregate unmatched counts across all verticals
      const unmatchedTypeResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.entityType, "type"),
          eq(unmatchedValues.resolved, false),
          sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
        ));
      
      const unmatchedMakeResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.entityType, "make"),
          eq(unmatchedValues.resolved, false),
          sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
        ));
      
      const unmatchedModelResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.entityType, "model"),
          eq(unmatchedValues.resolved, false),
          sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
        ));
      
      const unmatchedFloorplanResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.entityType, "floorplan"),
          eq(unmatchedValues.resolved, false),
          sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
        ));
      
      // Aggregate alias counts across all verticals
      const [
        rvTypeCount, rvMakeCount, rvModelCount, rvFloorplanCount,
        boatTypeCount, boatMakeCount, boatModelCount,
        cycleTypeCount, cycleMakeCount, cycleModelCount,
        atvTypeCount, atvMakeCount, atvModelCount,
        autoTypeCount, autoMakeCount, autoModelCount,
        snowTypeCount, snowMakeCount, snowModelCount
      ] = await Promise.all([
        db.select({ count: count() }).from(rvTypeAliases),
        db.select({ count: count() }).from(rvMakeAliases),
        db.select({ count: count() }).from(rvModelAliases),
        db.select({ count: count() }).from(rvFloorplanAliases),
        db.select({ count: count() }).from(boatTypeAliases),
        db.select({ count: count() }).from(boatMakeAliases),
        db.select({ count: count() }).from(boatModelAliases),
        db.select({ count: count() }).from(cycleTypeAliases),
        db.select({ count: count() }).from(cycleMakeAliases),
        db.select({ count: count() }).from(cycleModelAliases),
        db.select({ count: count() }).from(atvTypeAliases),
        db.select({ count: count() }).from(atvMakeAliases),
        db.select({ count: count() }).from(atvModelAliases),
        db.select({ count: count() }).from(autoTypeAliases),
        db.select({ count: count() }).from(autoMakeAliases),
        db.select({ count: count() }).from(autoModelAliases),
        db.select({ count: count() }).from(snowmobileTypeAliases),
        db.select({ count: count() }).from(snowmobileMakeAliases),
        db.select({ count: count() }).from(snowmobileModelAliases),
      ]);
      
      const typeAliasCount = (rvTypeCount[0]?.count || 0) + (boatTypeCount[0]?.count || 0) + 
                            (cycleTypeCount[0]?.count || 0) + (atvTypeCount[0]?.count || 0) +
                            (autoTypeCount[0]?.count || 0) + (snowTypeCount[0]?.count || 0);
      const makeAliasCount = (rvMakeCount[0]?.count || 0) + (boatMakeCount[0]?.count || 0) +
                            (cycleMakeCount[0]?.count || 0) + (atvMakeCount[0]?.count || 0) +
                            (autoMakeCount[0]?.count || 0) + (snowMakeCount[0]?.count || 0);
      const modelAliasCount = (rvModelCount[0]?.count || 0) + (boatModelCount[0]?.count || 0) +
                             (cycleModelCount[0]?.count || 0) + (atvModelCount[0]?.count || 0) +
                             (autoModelCount[0]?.count || 0) + (snowModelCount[0]?.count || 0);
      const floorplanAliasCount = rvFloorplanCount[0]?.count || 0;
      
      // Count vehicles with normalized type/make/model across all verticals
      const normalizedTypesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`${vehicles.dealerId} IS NOT NULL`,
          sql`(rv_type_id IS NOT NULL OR boat_type_id IS NOT NULL OR cycle_type_id IS NOT NULL OR atv_type_id IS NOT NULL OR auto_type_id IS NOT NULL OR snowmobile_type_id IS NOT NULL)`
        ));
      const normalizedTypes = normalizedTypesResult[0]?.count || 0;
      
      const normalizedMakesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`${vehicles.dealerId} IS NOT NULL`,
          sql`(rv_make_id IS NOT NULL OR boat_make_id IS NOT NULL OR cycle_make_id IS NOT NULL OR atv_make_id IS NOT NULL OR auto_make_id IS NOT NULL OR snowmobile_make_id IS NOT NULL)`
        ));
      const normalizedMakes = normalizedMakesResult[0]?.count || 0;
      
      const normalizedModelsResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`${vehicles.dealerId} IS NOT NULL`,
          sql`(rv_model_id IS NOT NULL OR boat_model_id IS NOT NULL OR cycle_model_id IS NOT NULL OR atv_model_id IS NOT NULL OR auto_model_id IS NOT NULL OR snowmobile_model_id IS NOT NULL)`
        ));
      const normalizedModels = normalizedModelsResult[0]?.count || 0;
      
      const normalizedFloorplansResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`${vehicles.dealerId} IS NOT NULL`,
          sql`LOWER(vertical) = 'rv'`,
          sql`rv_floorplan_id IS NOT NULL`
        ));
      const normalizedFloorplans = normalizedFloorplansResult[0]?.count || 0;
      
      const responseData = {
        totalVehicles,
        feedVehicles,
        scraperVehicles,
        totalTypes: 0,
        totalMakes: 0,
        totalModels: 0,
        totalFloorplans: 0,
        normalizedTypes,
        normalizedMakes,
        normalizedModels,
        normalizedFloorplans,
        aliasCounts: {
          type: typeAliasCount,
          make: makeAliasCount,
          model: modelAliasCount,
          floorplan: floorplanAliasCount,
        },
        unmatchedCounts: {
          type: unmatchedTypeResult[0]?.count || 0,
          make: unmatchedMakeResult[0]?.count || 0,
          model: unmatchedModelResult[0]?.count || 0,
          floorplan: unmatchedFloorplanResult[0]?.count || 0,
        },
      };
      
      statsCache.set(vertical, { data: responseData, timestamp: Date.now() });
      return NextResponse.json(responseData, { headers });
    }

    // Get total dealer-mapped vehicle count for this vertical (matches Vertical Breakdown)
    const vehiclesResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`${vehicles.dealerId} IS NOT NULL`
      ));
    const totalVehicles = vehiclesResult[0]?.count || 0;

    // Get count of vehicles from feeds (dealer feeds)
    const feedVehiclesResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`${vehicles.dealerId} IS NOT NULL`,
        or(
          sql`${vehicles.scraperName} IS NULL`,
          sql`${vehicles.scraperName} = ''`
        )
      ));
    const feedVehicles = feedVehiclesResult[0]?.count || 0;

    // Get count of vehicles from scraper
    const scraperVehiclesResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`${vehicles.dealerId} IS NOT NULL`,
        sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.scraperName} != ''`
      ));
    const scraperVehicles = scraperVehiclesResult[0]?.count || 0;

    // Determine which columns to check based on vertical
    const typeColumn = vertical === 'rv' ? 'rv_type_id' :
                      vertical === 'boat' ? 'boat_type_id' :
                      vertical === 'cycle' ? 'cycle_type_id' :
                      vertical === 'atv' ? 'atv_type_id' :
                      vertical === 'auto' ? 'auto_type_id' :
                      vertical === 'snowmobile' ? 'snowmobile_type_id' : 'rv_type_id';

    const makeColumn = vertical === 'rv' ? 'rv_make_id' :
                      vertical === 'boat' ? 'boat_make_id' :
                      vertical === 'cycle' ? 'cycle_make_id' :
                      vertical === 'atv' ? 'atv_make_id' :
                      vertical === 'auto' ? 'auto_make_id' :
                      vertical === 'snowmobile' ? 'snowmobile_make_id' : 'rv_make_id';

    const modelColumn = vertical === 'rv' ? 'rv_model_id' :
                       vertical === 'boat' ? 'boat_model_id' :
                       vertical === 'cycle' ? 'cycle_model_id' :
                       vertical === 'atv' ? 'atv_model_id' :
                       vertical === 'auto' ? 'auto_model_id' :
                       vertical === 'snowmobile' ? 'snowmobile_model_id' : 'rv_model_id';

    // Count unique types
    const totalTypesResult = await db
      .select({ count: sql<number>`count(DISTINCT type)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`type IS NOT NULL AND type != ''`
      ));
    const totalTypes = totalTypesResult[0]?.count || 0;

    // Normalized unique types
    const normalizedTypesResult = await db
      .select({ count: sql<number>`count(DISTINCT type)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`type IS NOT NULL AND type != ''`,
        sql.raw(`${typeColumn} IS NOT NULL`)
      ));
    const normalizedTypes = normalizedTypesResult[0]?.count || 0;

    // Total unique makes
    const totalMakesResult = await db
      .select({ count: sql<number>`count(DISTINCT make)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`make IS NOT NULL AND make != ''`
      ));
    const totalMakes = totalMakesResult[0]?.count || 0;

    // Normalized unique makes
    const normalizedMakesResult = await db
      .select({ count: sql<number>`count(DISTINCT make)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`make IS NOT NULL AND make != ''`,
        sql.raw(`${makeColumn} IS NOT NULL`)
      ));
    const normalizedMakes = normalizedMakesResult[0]?.count || 0;

    // Total unique models
    const totalModelsResult = await db
      .select({ count: sql<number>`count(DISTINCT model)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`model IS NOT NULL AND model != ''`
      ));
    const totalModels = totalModelsResult[0]?.count || 0;

    // Normalized unique models
    const normalizedModelsResult = await db
      .select({ count: sql<number>`count(DISTINCT ${sql.raw(modelColumn)})::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`model IS NOT NULL AND model != ''`,
        sql.raw(`${modelColumn} IS NOT NULL`)
      ));
    const normalizedModels = normalizedModelsResult[0]?.count || 0;

    // For RV: count vehicles with floorplan_id (normalized)
    const normalizedFloorplansResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
        sql`${vehicles.rvFloorplanId} IS NOT NULL`
      ));
    const normalizedFloorplans = normalizedFloorplansResult[0]?.count || 0;

    // Total floorplans = total RVs (every RV should have a floorplan)
    const totalFloorplans = vertical === 'rv' ? totalVehicles : 0;

    // Get unmatched counts by entity type for this vertical (exclude excluded values)
    const unmatchedTypeResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(unmatchedValues)
      .where(and(
        eq(unmatchedValues.vertical, vertical),
        eq(unmatchedValues.entityType, "type"),
        eq(unmatchedValues.resolved, false),
        sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
      ));

    const unmatchedMakeResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(unmatchedValues)
      .where(and(
        eq(unmatchedValues.vertical, vertical),
        eq(unmatchedValues.entityType, "make"),
        eq(unmatchedValues.resolved, false),
        sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
      ));

    const unmatchedModelResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(unmatchedValues)
      .where(and(
        eq(unmatchedValues.vertical, vertical),
        eq(unmatchedValues.entityType, "model"),
        eq(unmatchedValues.resolved, false),
        sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
      ));

    const unmatchedFloorplanResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(unmatchedValues)
      .where(and(
        eq(unmatchedValues.vertical, vertical),
        eq(unmatchedValues.entityType, "floorplan"),
        eq(unmatchedValues.resolved, false),
        sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`
      ));

    // Count total aliases per entity type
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

    const responseData = {
      totalVehicles,
      feedVehicles,
      scraperVehicles,
      totalTypes,
      totalMakes,
      totalModels,
      totalFloorplans,
      normalizedTypes,
      normalizedMakes,
      normalizedModels,
      normalizedFloorplans,
      aliasCounts: {
        type: typeAliasCount,
        make: makeAliasCount,
        model: modelAliasCount,
        floorplan: floorplanAliasCount,
      },
      unmatchedCounts: {
        type: unmatchedTypeResult[0]?.count || 0,
        make: unmatchedMakeResult[0]?.count || 0,
        model: unmatchedModelResult[0]?.count || 0,
        floorplan: unmatchedFloorplanResult[0]?.count || 0,
      },
    };
    
    // Update cache
    statsCache.set(vertical, { data: responseData, timestamp: Date.now() });
    
    return NextResponse.json(responseData, { headers });
  } catch (error) {
    console.error("Get normalization stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
