import { db } from '../index';
import { vehicles, dealers } from '../schema';
import { eq, and, gte, lte, ilike, sql, desc, asc, or, inArray } from 'drizzle-orm';

export interface VehicleFilters {
  vertical?: string;
  minPrice?: number;
  maxPrice?: number;
  make?: string;
  model?: string;
  type?: string;
  minYear?: number;
  maxYear?: number;
  condition?: string;
  city?: string;
  state?: string;
  zipcode?: string;
  radius?: number;
  lat?: number;
  lng?: number;
  keyword?: string;
  dealerId?: string;
  limit?: number;
  offset?: number;
  sort?: 'newest' | 'oldest' | 'price-low' | 'price-high' | 'mileage-low';
}

function buildWhereConditions(filters: VehicleFilters) {
  const conditions: any[] = [
    eq(vehicles.isActive, true),
    eq(vehicles.status, 'In Stock'),
  ];

  if (filters.vertical) {
    conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${filters.vertical})`);
  }

  if (filters.minPrice) {
    conditions.push(gte(vehicles.advertisedPrice, filters.minPrice));
  }

  if (filters.maxPrice) {
    conditions.push(lte(vehicles.advertisedPrice, filters.maxPrice));
  }

  if (filters.make) {
    conditions.push(ilike(vehicles.make, `%${filters.make}%`));
  }

  if (filters.model) {
    conditions.push(ilike(vehicles.model, `%${filters.model}%`));
  }

  if (filters.type) {
    conditions.push(ilike(vehicles.type, `%${filters.type}%`));
  }

  if (filters.minYear) {
    conditions.push(gte(vehicles.year, filters.minYear));
  }

  if (filters.maxYear) {
    conditions.push(lte(vehicles.year, filters.maxYear));
  }

  if (filters.condition) {
    conditions.push(eq(vehicles.condition, filters.condition));
  }

  if (filters.city) {
    conditions.push(ilike(vehicles.city, `%${filters.city}%`));
  }

  if (filters.state) {
    conditions.push(eq(vehicles.state, filters.state));
  }

  if (filters.dealerId) {
    conditions.push(eq(vehicles.dealerId, filters.dealerId));
  }

  if (filters.keyword) {
    conditions.push(
      or(
        ilike(vehicles.title, `%${filters.keyword}%`),
        ilike(vehicles.make, `%${filters.keyword}%`),
        ilike(vehicles.model, `%${filters.keyword}%`),
        ilike(vehicles.description, `%${filters.keyword}%`)
      )
    );
  }

  conditions.push(
    sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`
  );

  return conditions;
}

function getOrderBy(sort?: string) {
  switch (sort) {
    case 'oldest':
      return asc(vehicles.createdAt);
    case 'price-low':
      return asc(vehicles.advertisedPrice);
    case 'price-high':
      return desc(vehicles.advertisedPrice);
    case 'mileage-low':
      return asc(vehicles.mileage);
    case 'newest':
    default:
      return desc(vehicles.createdAt);
  }
}

export async function getVehicles(filters: VehicleFilters) {
  const conditions = buildWhereConditions(filters);
  const limit = filters.limit ?? 24;
  const offset = filters.offset ?? 0;

  const results = await db
    .select({
      vehicle: vehicles,
      dealer: dealers,
    })
    .from(vehicles)
    .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
    .where(and(...conditions))
    .orderBy(getOrderBy(filters.sort))
    .limit(limit)
    .offset(offset);

  return results.map((r) => ({
    ...r.vehicle,
    dealer: r.dealer,
  }));
}

export async function getVehicleCount(filters: VehicleFilters): Promise<number> {
  const conditions = buildWhereConditions(filters);

  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(vehicles)
    .where(and(...conditions));

  return Number(result[0]?.count ?? 0);
}

export async function getVehicleById(id: string) {
  const result = await db
    .select({
      vehicle: vehicles,
      dealer: dealers,
    })
    .from(vehicles)
    .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
    .where(eq(vehicles.id, id))
    .limit(1);

  if (result.length === 0) return null;

  return {
    ...result[0].vehicle,
    dealer: result[0].dealer,
  };
}

export async function getSimilarVehicles(vehicleId: string, limit = 6) {
  const vehicle = await getVehicleById(vehicleId);
  if (!vehicle) return [];

  const conditions = [
    eq(vehicles.isActive, true),
    eq(vehicles.status, 'In Stock'),
    sql`${vehicles.id} != ${vehicleId}`,
    sql`LOWER(${vehicles.vertical}) = LOWER(${vehicle.vertical})`,
  ];

  if (vehicle.make) {
    conditions.push(ilike(vehicles.make, vehicle.make));
  }

  const priceRange = vehicle.advertisedPrice ? vehicle.advertisedPrice * 0.3 : 10000;
  if (vehicle.advertisedPrice) {
    conditions.push(gte(vehicles.advertisedPrice, vehicle.advertisedPrice - priceRange));
    conditions.push(lte(vehicles.advertisedPrice, vehicle.advertisedPrice + priceRange));
  }

  return db
    .select()
    .from(vehicles)
    .where(and(...conditions))
    .orderBy(sql`RANDOM()`)
    .limit(limit);
}

export async function getFilterOptions(vertical: string) {
  const baseConditions = [
    eq(vehicles.isActive, true),
    eq(vehicles.status, 'In Stock'),
    sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
  ];

  const [makes, types, years, conditions] = await Promise.all([
    db
      .selectDistinct({ make: vehicles.make })
      .from(vehicles)
      .where(and(...baseConditions, sql`${vehicles.make} IS NOT NULL`))
      .orderBy(vehicles.make),
    db
      .selectDistinct({ type: vehicles.type })
      .from(vehicles)
      .where(and(...baseConditions, sql`${vehicles.type} IS NOT NULL`))
      .orderBy(vehicles.type),
    db
      .selectDistinct({ year: vehicles.year })
      .from(vehicles)
      .where(and(...baseConditions, sql`${vehicles.year} IS NOT NULL`))
      .orderBy(desc(vehicles.year)),
    db
      .selectDistinct({ condition: vehicles.condition })
      .from(vehicles)
      .where(and(...baseConditions, sql`${vehicles.condition} IS NOT NULL`))
      .orderBy(vehicles.condition),
  ]);

  return {
    makes: makes.map((m) => m.make).filter(Boolean),
    types: types.map((t) => t.type).filter(Boolean),
    years: years.map((y) => y.year).filter(Boolean),
    conditions: conditions.map((c) => c.condition).filter(Boolean),
  };
}
