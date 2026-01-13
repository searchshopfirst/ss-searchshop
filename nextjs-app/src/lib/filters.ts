import { sql, and, or, eq, gte, lte, inArray, ilike } from "drizzle-orm";
import { vehicles } from "@/lib/db/schema";

export function parseArray(param: string | string[] | undefined): string[] {
  if (!param) return [];
  if (Array.isArray(param)) return param;
  return param.split(",").filter((v: string) => v.trim());
}

export function hasValidImages() {
  return and(
    sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
    sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%placeholder%'`,
    sql`LOWER(${vehicles.imageUrls}[1]) NOT LIKE '%via.placeholder.com%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming-soon%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming_soon%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%comingsoon%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no-image%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no_image%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%noimage%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%order-yours%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%order_yours%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%on-the-way%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%on_the_way%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%ontheway%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%available-to-order%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%available_to_order%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%will-happily%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%stock-photo%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%stock_photo%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%unavailable%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%missing%'`
  )!;
}

export interface VehicleSearchParams {
  vertical?: string;
  rvTypes?: string[];
  makes?: string[];
  models?: string[];
  condition?: string[];
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minMileage?: number;
  maxMileage?: number;
  fuelType?: string[];
  transmission?: string;
  zipcode?: string;
  distance?: number;
  q?: string;
  sortBy?: string;
  limit?: number;
  offset?: number;
}

export function buildVehicleConditions(params: VehicleSearchParams) {
  const conditions: ReturnType<typeof sql>[] = [];

  // Vertical filter
  if (params.vertical && params.vertical !== "all") {
    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${params.vertical})`);
  } else if (!params.vertical) {
    conditions.push(sql`LOWER(${vehicles.vertical}) = 'rv'`);
  }

  // Valid images filter
  conditions.push(hasValidImages());

  // Active vehicles only
  conditions.push(eq(vehicles.isActive, true));

  // Must have pricing
  conditions.push(
    or(
      sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
      sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
    )!
  );

  // RV types filter (uses rvTypeId reference)
  if (params.rvTypes && params.rvTypes.length > 0) {
    conditions.push(inArray(vehicles.rvTypeId, params.rvTypes));
  }

  // Makes
  if (params.makes && params.makes.length > 0) {
    conditions.push(inArray(vehicles.make, params.makes));
  }

  // Models
  if (params.models && params.models.length > 0) {
    conditions.push(inArray(vehicles.model, params.models));
  }

  // Condition
  if (params.condition && params.condition.length > 0) {
    conditions.push(inArray(vehicles.condition, params.condition));
  }

  // Price range
  if (params.minPrice !== undefined) {
    conditions.push(
      sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0) >= ${params.minPrice}`
    );
  }
  if (params.maxPrice !== undefined) {
    conditions.push(
      sql`COALESCE(${vehicles.advertisedPrice}::numeric, ${vehicles.retailPrice}::numeric, 0) <= ${params.maxPrice}`
    );
  }

  // Year range
  if (params.minYear !== undefined) {
    conditions.push(gte(vehicles.year, params.minYear));
  }
  if (params.maxYear !== undefined) {
    conditions.push(lte(vehicles.year, params.maxYear));
  }

  // Mileage range
  if (params.minMileage !== undefined) {
    conditions.push(gte(vehicles.mileage, params.minMileage));
  }
  if (params.maxMileage !== undefined) {
    conditions.push(lte(vehicles.mileage, params.maxMileage));
  }

  // Keyword search
  if (params.q) {
    const searchTerm = `%${params.q}%`;
    conditions.push(
      or(
        ilike(vehicles.make, searchTerm),
        ilike(vehicles.model, searchTerm),
        ilike(vehicles.floorplan, searchTerm),
        ilike(vehicles.description, searchTerm)
      )!
    );
  }

  return conditions;
}
