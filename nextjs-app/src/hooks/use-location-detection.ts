"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

export interface LocationData {
  city: string | null;
  region: string | null;
  state: string | null;
  postal: string | null;
  zip: string | null;
  country: string | null;
  regionCode: string | null;
  lat: number | null;
  lng: number | null;
  detected: boolean;
}

const STORAGE_KEY = 'cached-location-data';
const LOCATION_QUERY_KEY = ["/api/location/detect"];

/**
 * Get cached location from sessionStorage (client-side only)
 */
export function getCachedLocation(): LocationData | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const cached = sessionStorage.getItem(STORAGE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch {
    // Ignore parse errors
  }
  return undefined;
}

/**
 * Centralized location detection hook that prevents duplicate API calls.
 * Uses IP-based geolocation with 24-hour caching to respect rate limits.
 * 
 * All components should use this hook instead of directly calling fetch().
 * This ensures only ONE API call per session, regardless of how many components need location data.
 */
export function useLocationDetection() {
  return useQuery<LocationData>({
    queryKey: LOCATION_QUERY_KEY,
    queryFn: async () => {
      const response = await fetch('/api/location/detect');
      if (!response.ok) {
        throw new Error('Failed to detect location');
      }
      const data = await response.json();
      // Cache the result to sessionStorage for faster subsequent loads
      cacheLocationData(data);
      return data;
    },
    staleTime: 24 * 60 * 60 * 1000, // 24 hours - matches server-side cache
    gcTime: 24 * 60 * 60 * 1000, // Previously cacheTime, keep data in cache for 24 hours
    retry: 1, // Only retry once to avoid hammering rate-limited API
    retryDelay: 5000, // Wait 5 seconds before retry
    placeholderData: getCachedLocation, // Show cached data immediately to prevent flicker
  });
}

/**
 * Save location data to sessionStorage for persistence across navigations
 */
export function cacheLocationData(data: LocationData) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Get the query key for location detection (for external cache updates)
 */
export function getLocationQueryKey() {
  return LOCATION_QUERY_KEY;
}
