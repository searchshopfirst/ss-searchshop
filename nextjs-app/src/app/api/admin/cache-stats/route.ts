import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { cacheService } from "@/lib/services/cache-service";

interface CacheStats {
  keys: number;
  hits: number;
  misses: number;
  ksize: number;
  vsize?: number;
}

const cacheHitCounters: Record<string, { hits: number; misses: number }> = {
  vehicleSearch: { hits: 0, misses: 0 },
  vehicleDetail: { hits: 0, misses: 0 },
  filterOptions: { hits: 0, misses: 0 },
  dealer: { hits: 0, misses: 0 },
  ipGeolocation: { hits: 0, misses: 0 },
  autocomplete: { hits: 0, misses: 0 },
  stats: { hits: 0, misses: 0 },
  reviewAggregation: { hits: 0, misses: 0 },
};

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stats = cacheService.getStats();
    
    const cacheStats: Record<string, CacheStats> = {
      vehicleSearch: {
        keys: stats.vehicleSearch?.size || 0,
        hits: cacheHitCounters.vehicleSearch.hits,
        misses: cacheHitCounters.vehicleSearch.misses,
        ksize: (stats.vehicleSearch?.size || 0) * 100,
      },
      vehicleDetail: {
        keys: stats.vehicleDetail?.size || 0,
        hits: cacheHitCounters.vehicleDetail.hits,
        misses: cacheHitCounters.vehicleDetail.misses,
        ksize: (stats.vehicleDetail?.size || 0) * 500,
      },
      filterOptions: {
        keys: stats.filterOptions?.size || 0,
        hits: cacheHitCounters.filterOptions.hits,
        misses: cacheHitCounters.filterOptions.misses,
        ksize: (stats.filterOptions?.size || 0) * 50,
      },
      dealer: {
        keys: 0,
        hits: cacheHitCounters.dealer.hits,
        misses: cacheHitCounters.dealer.misses,
        ksize: 0,
      },
      ipGeolocation: {
        keys: 0,
        hits: cacheHitCounters.ipGeolocation.hits,
        misses: cacheHitCounters.ipGeolocation.misses,
        ksize: 0,
      },
      autocomplete: {
        keys: 0,
        hits: cacheHitCounters.autocomplete.hits,
        misses: cacheHitCounters.autocomplete.misses,
        ksize: 0,
      },
      stats: {
        keys: 0,
        hits: cacheHitCounters.stats.hits,
        misses: cacheHitCounters.stats.misses,
        ksize: 0,
      },
      reviewAggregation: {
        keys: 0,
        hits: cacheHitCounters.reviewAggregation.hits,
        misses: cacheHitCounters.reviewAggregation.misses,
        ksize: 0,
      },
    };

    return NextResponse.json({ stats: cacheStats });
  } catch (error) {
    console.error("Get cache stats error:", error);
    return NextResponse.json({ 
      stats: {
        vehicleSearch: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        vehicleDetail: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        filterOptions: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        dealer: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        ipGeolocation: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        autocomplete: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        stats: { keys: 0, hits: 0, misses: 0, ksize: 0 },
        reviewAggregation: { keys: 0, hits: 0, misses: 0, ksize: 0 },
      }
    });
  }
}
