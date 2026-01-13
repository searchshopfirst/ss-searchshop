import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { sql, and, or, eq, isNull, inArray, gte, lte } from "drizzle-orm";
import { mediumCache, getCacheKeyFromParams } from "@/lib/api-cache";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    
    const parseArray = (param: string | null): string[] => {
      if (!param) return [];
      return param.split(',').filter((v: string) => v.trim());
    };
    
    const vehicleTypes = parseArray(searchParams.get('vehicleTypes'));
    const makes = parseArray(searchParams.get('makes'));
    const models = parseArray(searchParams.get('models'));
    const floorplans = parseArray(searchParams.get('floorplans'));
    const condition = parseArray(searchParams.get('condition'));
    const fuelType = parseArray(searchParams.get('fuelType'));
    
    const minPrice = searchParams.get('minPrice') ? parseInt(searchParams.get('minPrice')!) : undefined;
    const maxPrice = searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!) : undefined;
    const minYear = searchParams.get('minYear') ? parseInt(searchParams.get('minYear')!) : undefined;
    const maxYear = searchParams.get('maxYear') ? parseInt(searchParams.get('maxYear')!) : undefined;
    const greatDealsOnly = searchParams.get('greatDealsOnly') === 'true';
    
    const vertical = searchParams.get('vertical') || 'rv';

    // Cache all filter count requests (base and filtered) for 2 minutes
    const cacheKey = getCacheKeyFromParams('filter-counts', searchParams);
    const cached = mediumCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
      return response;
    }
    
    const hasFilters = vehicleTypes.length > 0 || makes.length > 0 || models.length > 0 || 
                       floorplans.length > 0 || condition.length > 0 || fuelType.length > 0 ||
                       minPrice !== undefined || maxPrice !== undefined || 
                       minYear !== undefined || maxYear !== undefined || greatDealsOnly;

    const buildBaseConditions = (excludeFacet?: string) => {
      const conditions: any[] = [];
      
      conditions.push(eq(vehicles.vertical, vertical));
      conditions.push(eq(vehicles.isActive, true));
      conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
      
      conditions.push(
        or(
          sql`${vehicles.advertisedPrice}::numeric > 0`,
          sql`${vehicles.retailPrice}::numeric > 0`
        )
      );
      
      conditions.push(
        or(
          eq(vehicles.status, 'In Stock'),
          isNull(vehicles.status)
        )
      );
      
      const effectiveVertical = vertical.toLowerCase();
      if (effectiveVertical === 'rv') {
        conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'boat') {
        conditions.push(sql`${vehicles.boatTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'auto') {
        conditions.push(sql`${vehicles.autoTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'cycle') {
        conditions.push(sql`${vehicles.cycleTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'atv') {
        conditions.push(sql`${vehicles.atvTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'snowmobile') {
        conditions.push(sql`${vehicles.snowmobileTypeId} IS NOT NULL`);
      }
      
      if (excludeFacet !== 'vehicleTypes' && vehicleTypes.length > 0) {
        if (vertical === 'rv') {
          conditions.push(inArray(vehicles.rvTypeId, vehicleTypes));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatTypeId, vehicleTypes));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoTypeId, vehicleTypes));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleTypeId, vehicleTypes));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvTypeId, vehicleTypes));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileTypeId, vehicleTypes));
        }
      }
      
      if (excludeFacet !== 'makes' && makes.length > 0) {
        if (vertical === 'rv') {
          conditions.push(inArray(vehicles.rvMakeId, makes));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatMakeId, makes));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoMakeId, makes));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleMakeId, makes));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvMakeId, makes));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileMakeId, makes));
        }
      }
      
      if (excludeFacet !== 'models' && models.length > 0) {
        if (vertical === 'rv') {
          conditions.push(inArray(vehicles.rvModelId, models));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatModelId, models));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoModelId, models));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleModelId, models));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvModelId, models));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileModelId, models));
        }
      }
      
      if (excludeFacet !== 'floorplans' && floorplans.length > 0 && vertical === 'rv') {
        conditions.push(inArray(vehicles.rvFloorplanId, floorplans));
      }
      
      if (excludeFacet !== 'condition' && condition.length > 0) {
        conditions.push(inArray(vehicles.condition, condition));
      }
      if (excludeFacet !== 'fuelType' && fuelType.length > 0) {
        conditions.push(inArray(vehicles.fuelType, fuelType));
      }
      if (minPrice !== undefined) {
        // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
        conditions.push(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)) >= ${minPrice}`);
      }
      if (maxPrice !== undefined) {
        // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
        conditions.push(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)) <= ${maxPrice}`);
      }
      if (minYear !== undefined) {
        conditions.push(gte(vehicles.year, minYear));
      }
      if (maxYear !== undefined) {
        conditions.push(lte(vehicles.year, maxYear));
      }
      
      // Great Deals filter - filter by deal_tier being exceptional, great, or good
      if (greatDealsOnly) {
        conditions.push(
          or(
            eq(vehicles.dealTier, 'exceptional'),
            eq(vehicles.dealTier, 'great'),
            eq(vehicles.dealTier, 'good')
          )
        );
      }
      
      return conditions;
    };

    const getTypeColumn = () => {
      if (vertical === 'boat') return vehicles.boatTypeId;
      if (vertical === 'auto') return vehicles.autoTypeId;
      if (vertical === 'cycle') return vehicles.cycleTypeId;
      if (vertical === 'atv') return vehicles.atvTypeId;
      if (vertical === 'snowmobile') return vehicles.snowmobileTypeId;
      return vehicles.rvTypeId;
    };
    
    const getMakeColumn = () => {
      if (vertical === 'boat') return vehicles.boatMakeId;
      if (vertical === 'auto') return vehicles.autoMakeId;
      if (vertical === 'cycle') return vehicles.cycleMakeId;
      if (vertical === 'atv') return vehicles.atvMakeId;
      if (vertical === 'snowmobile') return vehicles.snowmobileMakeId;
      return vehicles.rvMakeId;
    };
    
    const getModelColumn = () => {
      if (vertical === 'boat') return vehicles.boatModelId;
      if (vertical === 'auto') return vehicles.autoModelId;
      if (vertical === 'cycle') return vehicles.cycleModelId;
      if (vertical === 'atv') return vehicles.atvModelId;
      if (vertical === 'snowmobile') return vehicles.snowmobileModelId;
      return vehicles.rvModelId;
    };

    const typeColumn = getTypeColumn();
    const makeColumn = getMakeColumn();
    const modelColumn = getModelColumn();

    // Run all queries in parallel
    const [typeCounts, makeCounts, modelCounts, floorplanCounts, conditionCounts, fuelTypeCounts, stateCounts] = await Promise.all([
      db.select({
        id: typeColumn,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(...buildBaseConditions('vehicleTypes')))
      .groupBy(typeColumn),

      db.select({
        id: makeColumn,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(...buildBaseConditions('makes')))
      .groupBy(makeColumn),

      db.select({
        id: modelColumn,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(...buildBaseConditions('models')))
      .groupBy(modelColumn),

      db.select({
        id: vehicles.rvFloorplanId,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(...buildBaseConditions('floorplans')))
      .groupBy(vehicles.rvFloorplanId),

      db.select({
        condition: vehicles.condition,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(...buildBaseConditions('condition')))
      .groupBy(vehicles.condition),

      db.select({
        fuelType: vehicles.fuelType,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(...buildBaseConditions('fuelType')))
      .groupBy(vehicles.fuelType),

      db.select({
        state: dealers.state,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...buildBaseConditions()))
      .groupBy(dealers.state)
    ]);

    const result = {
      vehicleTypes: typeCounts.reduce((acc: Record<string, number>, item) => {
        if (item.id) acc[item.id] = item.count;
        return acc;
      }, {}),
      makes: makeCounts.reduce((acc: Record<string, number>, item) => {
        if (item.id) acc[item.id] = item.count;
        return acc;
      }, {}),
      models: modelCounts.reduce((acc: Record<string, number>, item) => {
        if (item.id) acc[item.id] = item.count;
        return acc;
      }, {}),
      floorplans: floorplanCounts.reduce((acc: Record<string, number>, item) => {
        if (item.id) acc[item.id] = item.count;
        return acc;
      }, {}),
      condition: conditionCounts.reduce((acc: Record<string, number>, item) => {
        if (item.condition) acc[item.condition] = item.count;
        return acc;
      }, {}),
      fuelType: fuelTypeCounts.reduce((acc: Record<string, number>, item) => {
        if (item.fuelType) acc[item.fuelType] = item.count;
        return acc;
      }, {}),
      states: stateCounts.reduce((acc: Record<string, number>, item) => {
        if (item.state) acc[item.state] = item.count;
        return acc;
      }, {}),
    };

    // Cache the result
    mediumCache.set(cacheKey, result);

    const response = NextResponse.json(result);
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
    response.headers.set('X-Cache', 'MISS');
    
    return response;
  } catch (error) {
    console.error("Get filter counts error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
