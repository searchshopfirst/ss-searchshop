import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, users } from "@/lib/db/schema";
import { sql } from "drizzle-orm";
import { staticCache } from "@/lib/api-cache";

export async function GET() {
  try {
    const cacheKey = 'platform-stats';
    const cached = staticCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      return response;
    }
    
    const [[vehicleTotal], [dealerTotal], [userTotal]] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(vehicles),
      db.select({ count: sql<number>`count(*)::int` }).from(dealers),
      db.select({ count: sql<number>`count(*)::int` }).from(users)
    ]);
    const leadTotal = { count: 0 };

    const stats = {
      vehicles: {
        total: vehicleTotal?.count || 0,
        new: 0,
        used: 0
      },
      dealers: {
        total: dealerTotal?.count || 0,
        active: dealerTotal?.count || 0,
        premium: 0
      },
      users: {
        total: userTotal?.count || 0,
        active: userTotal?.count || 0,
        newThisMonth: 0
      },
      leads: {
        total: leadTotal?.count || 0,
        thisMonth: 0,
        conversionRate: 0
      },
      searches: {
        total: 0,
        today: 0,
        averagePerDay: 0
      }
    };

    staticCache.set(cacheKey, stats);
    
    const response = NextResponse.json(stats);
    response.headers.set('X-Cache', 'MISS');
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    return response;
  } catch (error) {
    console.error("Platform stats error:", error);
    return NextResponse.json({
      vehicles: { total: 0 },
      dealers: { total: 0 },
      users: { total: 0 },
      leads: { total: 0 },
      searches: { total: 0 }
    });
  }
}
