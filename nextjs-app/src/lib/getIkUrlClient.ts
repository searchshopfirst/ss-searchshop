import type { ImagePreset } from './imagekitPresets';

interface IkUrlResponse {
  url: string;
  imageKey: string;
  normalizedUrl: string;
  version: string;
  preset: ImagePreset;
}

interface CacheEntry {
  response: IkUrlResponse;
  timestamp: number;
}

const urlCache = new Map<string, CacheEntry>();
const CACHE_TTL = 50 * 60 * 1000;
const pendingRequests = new Map<string, Promise<IkUrlResponse>>();

function getCacheKey(originalUrl: string, preset: ImagePreset, version?: string): string {
  return `${originalUrl}|${preset}|${version || ''}`;
}

function cleanupCache(): void {
  const now = Date.now();
  for (const [key, entry] of urlCache.entries()) {
    if (now - entry.timestamp > CACHE_TTL) {
      urlCache.delete(key);
    }
  }
}

setInterval(cleanupCache, 5 * 60 * 1000);

export async function getIkUrl(
  originalUrl: string,
  preset: ImagePreset,
  version?: string
): Promise<IkUrlResponse> {
  const cacheKey = getCacheKey(originalUrl, preset, version);
  
  const cached = urlCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.response;
  }

  const pending = pendingRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const requestPromise = fetchIkUrl(originalUrl, preset, version);
  pendingRequests.set(cacheKey, requestPromise);

  try {
    const response = await requestPromise;
    urlCache.set(cacheKey, { response, timestamp: Date.now() });
    return response;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}

async function fetchIkUrl(
  originalUrl: string,
  preset: ImagePreset,
  version?: string
): Promise<IkUrlResponse> {
  const response = await fetch('/api/images/ik-url', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      originalUrl,
      preset,
      version,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export function prefetchIkUrl(
  originalUrl: string,
  preset: ImagePreset,
  version?: string
): void {
  getIkUrl(originalUrl, preset, version).catch(() => {
    // Intentionally ignoring prefetch errors - they're non-critical
  });
}

export function prefetchMultiple(
  urls: Array<{ url: string; preset: ImagePreset; version?: string }>
): void {
  urls.forEach(({ url, preset, version }) => {
    prefetchIkUrl(url, preset, version);
  });
}

export function clearIkUrlCache(): void {
  urlCache.clear();
  pendingRequests.clear();
}

export function getIkUrlCacheStats(): { size: number; pendingRequests: number } {
  return {
    size: urlCache.size,
    pendingRequests: pendingRequests.size,
  };
}
