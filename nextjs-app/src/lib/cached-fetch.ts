import { unstable_cache } from 'next/cache';
import { cache } from 'react';

export const CACHE_TAGS = {
  vehicles: 'vehicles',
  vehicle: (id: string) => `vehicle-${id}`,
  dealers: 'dealers',
  dealer: (id: string) => `dealer-${id}`,
  filterOptions: 'filter-options',
  popularSearches: 'popular-searches',
  manufacturers: 'manufacturers',
  articles: 'articles',
  featuredVehicles: 'featured-vehicles',
  collectionBoxes: 'collection-boxes',
} as const;

export const REVALIDATE_TIMES = {
  short: 60,
  medium: 300,
  long: 600,
  hour: 3600,
  day: 86400,
} as const;

export async function cachedFetch<T>(
  url: string,
  options: {
    revalidate?: number;
    tags?: string[];
  } = {}
): Promise<T> {
  const { revalidate = REVALIDATE_TIMES.medium, tags = [] } = options;
  
  const res = await fetch(url, {
    next: { 
      revalidate,
      tags,
    },
  });
  
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status}`);
  }
  
  return res.json();
}

export function createCachedQuery<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  keyParts: string[],
  options: {
    revalidate?: number;
    tags?: string[];
  } = {}
) {
  const { revalidate = REVALIDATE_TIMES.medium, tags = [] } = options;
  
  return unstable_cache(
    fn,
    keyParts,
    {
      revalidate,
      tags,
    }
  );
}

export const dedupedFetch = cache(async function dedupedFetch<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`Fetch failed: ${res.status}`);
  }
  return res.json();
});

export function withRequestDedup<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>
): (...args: TArgs) => Promise<TResult> {
  return cache(fn);
}
