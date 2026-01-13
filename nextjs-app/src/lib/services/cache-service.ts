const vehicleSearchCache = new Map<string, { data: any; expiry: number }>();
const vehicleDetailCache = new Map<string, { data: any; expiry: number }>();
const filterOptionsCache = new Map<string, { data: any; expiry: number }>();

const CACHE_TTL = {
  VEHICLE_SEARCH: 300000,
  VEHICLE_DETAIL: 3600000,
  FILTER_OPTIONS: 1800000,
};

function generateSearchKey(params: Record<string, any>): string {
  const sortedParams = Object.keys(params)
    .sort()
    .reduce((acc, key) => {
      acc[key] = params[key];
      return acc;
    }, {} as Record<string, any>);
  return JSON.stringify(sortedParams);
}

function isExpired(expiry: number): boolean {
  return Date.now() > expiry;
}

export const cacheService = {
  getVehicleSearch(params: Record<string, any>) {
    const key = generateSearchKey(params);
    const cached = vehicleSearchCache.get(key);
    if (cached && !isExpired(cached.expiry)) {
      return cached.data;
    }
    return undefined;
  },

  setVehicleSearch(params: Record<string, any>, data: any) {
    const key = generateSearchKey(params);
    vehicleSearchCache.set(key, {
      data,
      expiry: Date.now() + CACHE_TTL.VEHICLE_SEARCH,
    });
  },

  getVehicleDetail(vehicleId: string) {
    const cached = vehicleDetailCache.get(vehicleId);
    if (cached && !isExpired(cached.expiry)) {
      return cached.data;
    }
    return undefined;
  },

  setVehicleDetail(vehicleId: string, data: any) {
    vehicleDetailCache.set(vehicleId, {
      data,
      expiry: Date.now() + CACHE_TTL.VEHICLE_DETAIL,
    });
  },

  invalidateVehicle(vehicleId: string) {
    vehicleDetailCache.delete(vehicleId);
    vehicleSearchCache.clear();
  },

  getFilterOptions(key: string) {
    const cached = filterOptionsCache.get(key);
    if (cached && !isExpired(cached.expiry)) {
      return cached.data;
    }
    return undefined;
  },

  setFilterOptions(key: string, data: any) {
    filterOptionsCache.set(key, {
      data,
      expiry: Date.now() + CACHE_TTL.FILTER_OPTIONS,
    });
  },

  invalidateFilterOptions() {
    filterOptionsCache.clear();
  },

  invalidateAll() {
    vehicleSearchCache.clear();
    vehicleDetailCache.clear();
    filterOptionsCache.clear();
    console.log('[CACHE] All caches invalidated');
  },

  getStats() {
    return {
      vehicleSearch: { size: vehicleSearchCache.size },
      vehicleDetail: { size: vehicleDetailCache.size },
      filterOptions: { size: filterOptionsCache.size },
    };
  },
};
