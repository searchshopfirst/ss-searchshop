import NodeCache from "node-cache";

// Shared cache instances with different TTLs for different use cases
// TTL in seconds, checkperiod is how often to check for expired keys

// Short-lived cache for frequently changing data (60 seconds)
export const shortCache = new NodeCache({ stdTTL: 60, checkperiod: 120, useClones: false });

// Medium cache for semi-static data (2 minutes)
export const mediumCache = new NodeCache({ stdTTL: 120, checkperiod: 240, useClones: false });

// Long cache for mostly static data (5 minutes)
export const longCache = new NodeCache({ stdTTL: 300, checkperiod: 600, useClones: false });

// Extra long cache for very static data like types/makes (10 minutes)
export const staticCache = new NodeCache({ stdTTL: 600, checkperiod: 1200, useClones: false });

// Helper to generate consistent cache keys
export function getCacheKey(prefix: string, params: Record<string, any>): string {
  const sortedParams = Object.entries(params)
    .filter(([_, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return `${prefix}:${sortedParams}`;
}

// Helper to get from URL search params
export function getCacheKeyFromParams(prefix: string, searchParams: URLSearchParams): string {
  const sortedParams = Array.from(searchParams.entries())
    .filter(([key]) => !['_', 'timestamp'].includes(key))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return `${prefix}:${sortedParams}`;
}
