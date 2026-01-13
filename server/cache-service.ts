import NodeCache from 'node-cache';

// Cache configuration
const CACHE_TTL = {
  VEHICLE_SEARCH: 300, // 5 minutes for search results
  VEHICLE_DETAIL: 3600, // 1 hour for individual vehicles (vehicle data rarely changes)
  VEHICLE_FULL: 3600, // 1 hour for full vehicle detail pages
  VEHICLE_COUNT: 300, // 5 minutes for counts
  FILTER_OPTIONS: 1800, // 30 minutes for filter dropdowns (types, makes, models)
  DEALER_LIST: 600, // 10 minutes for dealer listings
  MANUFACTURER_LIST: 1800, // 30 minutes for manufacturers
  IP_GEOLOCATION: 86400, // 24 hours for IP geolocation (external API)
  AUTOCOMPLETE: 600, // 10 minutes for autocomplete results
  STATS: 300, // 5 minutes for platform stats
  REVIEW_AGGREGATION: 21600, // 6 hours for review aggregation (expensive AI calls)
  NL_SEARCH: 86400, // 24 hours for NL search parsing (queries rarely change, AI calls are expensive)
};

// Initialize caches with different TTL settings
const vehicleSearchCache = new NodeCache({ 
  stdTTL: CACHE_TTL.VEHICLE_SEARCH, 
  checkperiod: 60,
  useClones: false // Don't clone objects for better performance
});

const vehicleDetailCache = new NodeCache({ 
  stdTTL: CACHE_TTL.VEHICLE_DETAIL, 
  checkperiod: 120,
  useClones: false
});

const filterOptionsCache = new NodeCache({ 
  stdTTL: CACHE_TTL.FILTER_OPTIONS, 
  checkperiod: 300,
  useClones: false
});

const dealerCache = new NodeCache({ 
  stdTTL: CACHE_TTL.DEALER_LIST, 
  checkperiod: 120,
  useClones: false
});

const ipGeolocationCache = new NodeCache({ 
  stdTTL: CACHE_TTL.IP_GEOLOCATION, 
  checkperiod: 3600, // Check every hour
  useClones: false
});

const autocompleteCache = new NodeCache({ 
  stdTTL: CACHE_TTL.AUTOCOMPLETE, 
  checkperiod: 120,
  useClones: false
});

const statsCache = new NodeCache({ 
  stdTTL: CACHE_TTL.STATS, 
  checkperiod: 60,
  useClones: false
});

const reviewAggregationCache = new NodeCache({ 
  stdTTL: CACHE_TTL.REVIEW_AGGREGATION, 
  checkperiod: 1800, // Check every 30 min
  useClones: false
});

const nlSearchCache = new NodeCache({ 
  stdTTL: CACHE_TTL.NL_SEARCH, 
  checkperiod: 3600, // Check every hour
  useClones: false
});

// Helper to generate consistent cache keys
function generateSearchKey(params: Record<string, any>): string {
  const sortedParams = Object.keys(params)
    .sort()
    .reduce((acc, key) => {
      acc[key] = params[key];
      return acc;
    }, {} as Record<string, any>);
  return JSON.stringify(sortedParams);
}

// Cache service interface
export const cacheService = {
  // Vehicle search caching
  getVehicleSearch(params: Record<string, any>) {
    const key = generateSearchKey(params);
    return vehicleSearchCache.get(key);
  },
  
  setVehicleSearch(params: Record<string, any>, data: any) {
    const key = generateSearchKey(params);
    vehicleSearchCache.set(key, data);
  },
  
  // Vehicle detail caching
  getVehicleDetail(vehicleId: string) {
    return vehicleDetailCache.get(vehicleId);
  },
  
  setVehicleDetail(vehicleId: string, data: any) {
    vehicleDetailCache.set(vehicleId, data);
  },
  
  invalidateVehicle(vehicleId: string) {
    vehicleDetailCache.del(vehicleId);
    // Also clear all search caches since they might contain this vehicle
    vehicleSearchCache.flushAll();
  },
  
  // Filter options caching (types, makes, models, etc.)
  getFilterOptions(key: string) {
    return filterOptionsCache.get(key);
  },
  
  setFilterOptions(key: string, data: any) {
    filterOptionsCache.set(key, data);
  },
  
  invalidateFilterOptions() {
    filterOptionsCache.flushAll();
  },
  
  // Dealer caching
  getDealerList(key: string) {
    return dealerCache.get(key);
  },
  
  setDealerList(key: string, data: any) {
    dealerCache.set(key, data);
  },
  
  invalidateDealer(dealerId?: string) {
    if (dealerId) {
      dealerCache.del(dealerId);
    } else {
      dealerCache.flushAll();
    }
  },
  
  // IP Geolocation caching
  getIpGeolocation(ipAddress: string) {
    return ipGeolocationCache.get(`ip:${ipAddress}`);
  },
  
  setIpGeolocation(ipAddress: string, data: any) {
    ipGeolocationCache.set(`ip:${ipAddress}`, data);
  },
  
  // Autocomplete caching
  getAutocomplete(query: string) {
    return autocompleteCache.get(`autocomplete:${query.toLowerCase()}`);
  },
  
  setAutocomplete(query: string, data: any) {
    autocompleteCache.set(`autocomplete:${query.toLowerCase()}`, data);
  },
  
  // Stats caching
  getStats(key: string) {
    return statsCache.get(key);
  },
  
  setStats(key: string, data: any) {
    statsCache.set(key, data);
  },
  
  // Review aggregation caching
  getReviewAggregation(dealerId: string) {
    return reviewAggregationCache.get(`reviews:${dealerId}`);
  },
  
  setReviewAggregation(dealerId: string, data: any) {
    reviewAggregationCache.set(`reviews:${dealerId}`, data);
  },
  
  invalidateReviewAggregation(dealerId?: string) {
    if (dealerId) {
      reviewAggregationCache.del(`reviews:${dealerId}`);
    } else {
      reviewAggregationCache.flushAll();
    }
  },
  
  // Natural language search caching
  getNaturalLanguageSearch(query: string) {
    return nlSearchCache.get(`nl:${query.toLowerCase()}`);
  },
  
  setNaturalLanguageSearch(query: string, data: any) {
    nlSearchCache.set(`nl:${query.toLowerCase()}`, data);
  },
  
  // Global invalidation (use when importing new vehicles or bulk updates)
  invalidateAll() {
    vehicleSearchCache.flushAll();
    vehicleDetailCache.flushAll();
    filterOptionsCache.flushAll();
    dealerCache.flushAll();
    autocompleteCache.flushAll();
    statsCache.flushAll();
    // Don't flush IP geolocation or review aggregation on bulk updates
  },
  
  // Get cache statistics
  getCacheStats() {
    return {
      vehicleSearch: vehicleSearchCache.getStats(),
      vehicleDetail: vehicleDetailCache.getStats(),
      filterOptions: filterOptionsCache.getStats(),
      dealer: dealerCache.getStats(),
      ipGeolocation: ipGeolocationCache.getStats(),
      autocomplete: autocompleteCache.getStats(),
      stats: statsCache.getStats(),
      reviewAggregation: reviewAggregationCache.getStats(),
      nlSearch: nlSearchCache.getStats(),
    };
  },
  
  // Generic cache methods (auto-routes to appropriate cache based on key prefix)
  get(key: string) {
    if (key.startsWith('vehicle:detail:')) {
      return vehicleDetailCache.get(key);
    } else if (key.startsWith('vehicles:')) {
      return vehicleSearchCache.get(key);
    } else if (key.startsWith('filters:')) {
      return filterOptionsCache.get(key);
    } else if (key.startsWith('dealer:')) {
      return dealerCache.get(key);
    } else if (key.startsWith('ip:')) {
      return ipGeolocationCache.get(key);
    } else if (key.startsWith('autocomplete:')) {
      return autocompleteCache.get(key);
    } else if (key.startsWith('stats:')) {
      return statsCache.get(key);
    } else if (key.startsWith('reviews:')) {
      return reviewAggregationCache.get(key);
    }
    // Default to vehicle search cache
    return vehicleSearchCache.get(key);
  },
  
  set(key: string, data: any, ttl?: number) {
    if (key.startsWith('vehicle:detail:')) {
      if (ttl) vehicleDetailCache.set(key, data, ttl);
      else vehicleDetailCache.set(key, data);
    } else if (key.startsWith('vehicles:')) {
      if (ttl) vehicleSearchCache.set(key, data, ttl);
      else vehicleSearchCache.set(key, data);
    } else if (key.startsWith('filters:')) {
      if (ttl) filterOptionsCache.set(key, data, ttl);
      else filterOptionsCache.set(key, data);
    } else if (key.startsWith('dealer:')) {
      if (ttl) dealerCache.set(key, data, ttl);
      else dealerCache.set(key, data);
    } else if (key.startsWith('ip:')) {
      if (ttl) ipGeolocationCache.set(key, data, ttl);
      else ipGeolocationCache.set(key, data);
    } else if (key.startsWith('autocomplete:')) {
      if (ttl) autocompleteCache.set(key, data, ttl);
      else autocompleteCache.set(key, data);
    } else if (key.startsWith('stats:')) {
      if (ttl) statsCache.set(key, data, ttl);
      else statsCache.set(key, data);
    } else if (key.startsWith('reviews:')) {
      if (ttl) reviewAggregationCache.set(key, data, ttl);
      else reviewAggregationCache.set(key, data);
    } else {
      // Default to vehicle search cache
      if (ttl) vehicleSearchCache.set(key, data, ttl);
      else vehicleSearchCache.set(key, data);
    }
  }
};
