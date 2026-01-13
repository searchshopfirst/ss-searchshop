import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { sql, and, eq, or, isNull, inArray, gte, lte } from "drizzle-orm";
import { mediumCache, getCacheKeyFromParams } from "@/lib/api-cache";

const budgetRangesByVertical: Record<string, Array<{ id: string; minPrice: number; maxPrice: number }>> = {
  rv: [
    { id: "under-25k", minPrice: 0, maxPrice: 25000 },
    { id: "25k-50k", minPrice: 25000, maxPrice: 50000 },
    { id: "50k-100k", minPrice: 50000, maxPrice: 100000 },
    { id: "100k-150k", minPrice: 100000, maxPrice: 150000 },
    { id: "150k-250k", minPrice: 150000, maxPrice: 250000 },
    { id: "over-250k", minPrice: 250000, maxPrice: 500000 },
  ],
  boat: [
    { id: "under-15k", minPrice: 0, maxPrice: 15000 },
    { id: "15k-30k", minPrice: 15000, maxPrice: 30000 },
    { id: "30k-50k", minPrice: 30000, maxPrice: 50000 },
    { id: "50k-100k", minPrice: 50000, maxPrice: 100000 },
    { id: "100k-200k", minPrice: 100000, maxPrice: 200000 },
    { id: "over-200k", minPrice: 200000, maxPrice: 500000 },
  ],
  auto: [
    { id: "under-15k", minPrice: 0, maxPrice: 15000 },
    { id: "15k-25k", minPrice: 15000, maxPrice: 25000 },
    { id: "25k-40k", minPrice: 25000, maxPrice: 40000 },
    { id: "40k-60k", minPrice: 40000, maxPrice: 60000 },
    { id: "60k-100k", minPrice: 60000, maxPrice: 100000 },
    { id: "over-100k", minPrice: 100000, maxPrice: 500000 },
  ],
  cycle: [
    { id: "under-5k", minPrice: 0, maxPrice: 5000 },
    { id: "5k-10k", minPrice: 5000, maxPrice: 10000 },
    { id: "10k-15k", minPrice: 10000, maxPrice: 15000 },
    { id: "15k-25k", minPrice: 15000, maxPrice: 25000 },
    { id: "25k-40k", minPrice: 25000, maxPrice: 40000 },
    { id: "over-40k", minPrice: 40000, maxPrice: 500000 },
  ],
  atv: [
    { id: "under-5k", minPrice: 0, maxPrice: 5000 },
    { id: "5k-10k", minPrice: 5000, maxPrice: 10000 },
    { id: "10k-15k", minPrice: 10000, maxPrice: 15000 },
    { id: "15k-25k", minPrice: 15000, maxPrice: 25000 },
    { id: "25k-40k", minPrice: 25000, maxPrice: 40000 },
    { id: "over-40k", minPrice: 40000, maxPrice: 500000 },
  ],
  snowmobile: [
    { id: "under-5k", minPrice: 0, maxPrice: 5000 },
    { id: "5k-10k", minPrice: 5000, maxPrice: 10000 },
    { id: "10k-15k", minPrice: 10000, maxPrice: 15000 },
    { id: "15k-20k", minPrice: 15000, maxPrice: 20000 },
    { id: "over-20k", minPrice: 20000, maxPrice: 500000 },
  ],
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get('vertical') || 'rv';
    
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
    
    const minYear = searchParams.get('minYear') ? parseInt(searchParams.get('minYear')!) : undefined;
    const maxYear = searchParams.get('maxYear') ? parseInt(searchParams.get('maxYear')!) : undefined;
    const greatDealsOnly = searchParams.get('greatDealsOnly') === 'true';
    const dealerId = searchParams.get('dealerId');

    const cacheKey = getCacheKeyFromParams('budget-counts', searchParams);
    const cached = mediumCache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { 'X-Cache': 'HIT', 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=240' }
      });
    }

    const budgetRanges = budgetRangesByVertical[vertical] || budgetRangesByVertical.rv;

    const buildConditions = () => {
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

      if (vehicleTypes.length > 0) {
        if (vertical === 'rv') conditions.push(inArray(vehicles.rvTypeId, vehicleTypes));
        else if (vertical === 'boat') conditions.push(inArray(vehicles.boatTypeId, vehicleTypes));
        else if (vertical === 'auto') conditions.push(inArray(vehicles.autoTypeId, vehicleTypes));
        else if (vertical === 'cycle') conditions.push(inArray(vehicles.cycleTypeId, vehicleTypes));
        else if (vertical === 'atv') conditions.push(inArray(vehicles.atvTypeId, vehicleTypes));
        else if (vertical === 'snowmobile') conditions.push(inArray(vehicles.snowmobileTypeId, vehicleTypes));
      }

      if (makes.length > 0) {
        if (vertical === 'rv') conditions.push(inArray(vehicles.rvMakeId, makes));
        else if (vertical === 'boat') conditions.push(inArray(vehicles.boatMakeId, makes));
        else if (vertical === 'auto') conditions.push(inArray(vehicles.autoMakeId, makes));
        else if (vertical === 'cycle') conditions.push(inArray(vehicles.cycleMakeId, makes));
        else if (vertical === 'atv') conditions.push(inArray(vehicles.atvMakeId, makes));
        else if (vertical === 'snowmobile') conditions.push(inArray(vehicles.snowmobileMakeId, makes));
      }

      if (models.length > 0) {
        if (vertical === 'rv') conditions.push(inArray(vehicles.rvModelId, models));
        else if (vertical === 'boat') conditions.push(inArray(vehicles.boatModelId, models));
        else if (vertical === 'auto') conditions.push(inArray(vehicles.autoModelId, models));
        else if (vertical === 'cycle') conditions.push(inArray(vehicles.cycleModelId, models));
        else if (vertical === 'atv') conditions.push(inArray(vehicles.atvModelId, models));
        else if (vertical === 'snowmobile') conditions.push(inArray(vehicles.snowmobileModelId, models));
      }

      if (floorplans.length > 0 && vertical === 'rv') {
        conditions.push(inArray(vehicles.rvFloorplanId, floorplans));
      }

      if (condition.length > 0) {
        conditions.push(inArray(vehicles.condition, condition));
      }

      if (fuelType.length > 0) {
        conditions.push(inArray(vehicles.fuelType, fuelType));
      }

      if (minYear !== undefined && minYear > 1900) {
        conditions.push(gte(vehicles.year, minYear));
      }
      
      if (maxYear !== undefined && maxYear < 2100) {
        conditions.push(lte(vehicles.year, maxYear));
      }

      if (greatDealsOnly) {
        conditions.push(eq(vehicles.isGreatDeal, true));
      }

      if (dealerId) {
        conditions.push(eq(vehicles.dealerId, dealerId));
      }

      return conditions;
    };

    const baseConditions = buildConditions();

    const countPromises = budgetRanges.map(async (range) => {
      const priceCondition = sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0) >= ${range.minPrice} AND COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0) < ${range.maxPrice}`;
      
      const result = await db.select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(...baseConditions, priceCondition));
      
      return { id: range.id, count: result[0]?.count || 0 };
    });

    const counts = await Promise.all(countPromises);
    
    const result: Record<string, number> = {};
    for (const { id, count } of counts) {
      result[id] = count;
    }

    mediumCache.set(cacheKey, result);

    return NextResponse.json(result, {
      headers: { 'X-Cache': 'MISS', 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=240' }
    });
  } catch (error) {
    console.error("Budget counts error:", error);
    return NextResponse.json({}, { status: 500 });
  }
}
