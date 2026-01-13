import { db } from '../index';
import { dealers, vehicles } from '../schema';
import { eq, and, sql, desc, ilike } from 'drizzle-orm';

export interface DealerFilters {
  state?: string;
  city?: string;
  vertical?: string;
  status?: string;
  keyword?: string;
  limit?: number;
  offset?: number;
}

export async function getDealers(filters: DealerFilters = {}) {
  const conditions: any[] = [];

  if (filters.status) {
    conditions.push(eq(dealers.status, filters.status));
  } else {
    conditions.push(eq(dealers.status, 'active'));
  }

  if (filters.state) {
    conditions.push(eq(dealers.state, filters.state));
  }

  if (filters.city) {
    conditions.push(ilike(dealers.city, `%${filters.city}%`));
  }

  if (filters.keyword) {
    conditions.push(ilike(dealers.name, `%${filters.keyword}%`));
  }

  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;

  return db
    .select()
    .from(dealers)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(dealers.name)
    .limit(limit)
    .offset(offset);
}

export async function getDealerById(id: string) {
  const result = await db
    .select()
    .from(dealers)
    .where(eq(dealers.id, id))
    .limit(1);

  return result[0] ?? null;
}

export async function getDealerInventory(dealerId: string, limit = 24, offset = 0) {
  return db
    .select()
    .from(vehicles)
    .where(
      and(
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock')
      )
    )
    .orderBy(desc(vehicles.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function getDealerInventoryCount(dealerId: string): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(vehicles)
    .where(
      and(
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock')
      )
    );

  return Number(result[0]?.count ?? 0);
}

export async function getDealersWithInventoryCounts(filters: DealerFilters = {}) {
  const dealerList = await getDealers(filters);

  const dealerIds = dealerList.map((d) => d.id);
  if (dealerIds.length === 0) return [];

  const counts = await db
    .select({
      dealerId: vehicles.dealerId,
      count: sql<number>`count(*)`,
    })
    .from(vehicles)
    .where(
      and(
        sql`${vehicles.dealerId} = ANY(${dealerIds})`,
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock')
      )
    )
    .groupBy(vehicles.dealerId);

  const countMap = new Map(counts.map((c) => [c.dealerId, Number(c.count)]));

  return dealerList.map((dealer) => ({
    ...dealer,
    inventoryCount: countMap.get(dealer.id) ?? 0,
  }));
}

export async function getDealerStats() {
  const result = await db
    .select({
      total: sql<number>`count(*)`,
      active: sql<number>`count(*) FILTER (WHERE status = 'active')`,
    })
    .from(dealers);

  return {
    total: Number(result[0]?.total ?? 0),
    active: Number(result[0]?.active ?? 0),
  };
}
