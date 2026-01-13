'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { getIkUrl, prefetchIkUrl } from '@/lib/getIkUrlClient';
import type { ImagePreset } from '@/lib/imagekitPresets';
import { PRESET_CONFIGS, getTransformString } from '@/lib/imagekitPresets';

const IMAGEKIT_BASE = 'https://ik.imagekit.io/searchshop';

// Synchronously compute ImageKit URL without API call
function computeIkUrlSync(originalUrl: string, preset: ImagePreset): string | null {
  if (!originalUrl) return null;
  
  // Skip for local/data URLs
  if (originalUrl.startsWith('/') || originalUrl.startsWith('data:')) {
    return originalUrl;
  }
  
  // Already an ImageKit URL - just add transformations if needed
  if (originalUrl.includes('ik.imagekit.io')) {
    if (originalUrl.includes('/tr:')) {
      return originalUrl; // Already has transformations
    }
    const transform = getTransformString(preset);
    const parts = originalUrl.split('/');
    const insertIndex = parts.findIndex(p => p === 'searchshop') + 1;
    if (insertIndex > 0) {
      parts.splice(insertIndex, 0, `tr:${transform}`);
      return parts.join('/');
    }
    return originalUrl;
  }
  
  // External URL - proxy through ImageKit
  try {
    const transform = getTransformString(preset);
    const encodedUrl = encodeURIComponent(originalUrl);
    return `${IMAGEKIT_BASE}/tr:${transform}/${encodedUrl}`;
  } catch {
    return null;
  }
}

interface SmartImageProps {
  originalUrl: string;
  preset: ImagePreset;
  version?: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  onLoad?: () => void;
  onError?: (shouldHide?: boolean) => void;
  priority?: boolean;
  showLqip?: boolean;
  hideOnFail?: boolean;
  vehicleId?: string;
}

const failedDomainsCache = new Set<string>();
const reportedFailures = new Set<string>();
const reportedSuccesses = new Set<string>();

function extractDomain(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

function isImageKitUrl(url: string): boolean {
  try {
    return new URL(url).hostname.includes('imagekit.io');
  } catch {
    return false;
  }
}

interface ImageFailureReport {
  imageUrl: string;
  vehicleId?: string;
  errorType: string;
  httpStatus?: number;
}

interface ImageSuccessReport {
  imageUrl: string;
  vehicleId?: string;
}

const pendingFailures: ImageFailureReport[] = [];
const pendingSuccesses: ImageSuccessReport[] = [];
let reportDebounceTimer: ReturnType<typeof setTimeout> | null = null;

async function flushImageReports() {
  if (pendingFailures.length === 0 && pendingSuccesses.length === 0) return;
  
  const failures = [...pendingFailures];
  const successes = [...pendingSuccesses];
  pendingFailures.length = 0;
  pendingSuccesses.length = 0;
  
  try {
    await fetch("/api/images/report-failure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ failures, successes }),
    });
  } catch {}
}

function scheduleReportFlush() {
  if (reportDebounceTimer) return;
  reportDebounceTimer = setTimeout(() => {
    reportDebounceTimer = null;
    flushImageReports();
  }, 2000);
}

function reportImageFailure(report: ImageFailureReport) {
  const cacheKey = `${report.vehicleId || ''}-${report.imageUrl}`;
  if (reportedFailures.has(cacheKey)) return;
  reportedFailures.add(cacheKey);
  pendingFailures.push(report);
  scheduleReportFlush();
}

function reportImageSuccess(report: ImageSuccessReport) {
  const cacheKey = `${report.vehicleId || ''}-${report.imageUrl}`;
  if (reportedSuccesses.has(cacheKey)) return;
  reportedSuccesses.add(cacheKey);
  pendingSuccesses.push(report);
  scheduleReportFlush();
}

async function reportImageKitFailure(originalUrl: string, domain: string, errorType: string) {
  const cacheKey = `${domain}-${Date.now() - (Date.now() % 60000)}`;
  if (reportedFailures.has(cacheKey)) return;
  reportedFailures.add(cacheKey);
  
  try {
    await fetch("/api/admin/imagekit-failures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ originalUrl, domain, errorType, timestamp: new Date().toISOString() }),
    });
  } catch {}
}

async function reportAutoWhitelist(domain: string) {
  try {
    await fetch("/api/admin/imagekit-failures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "whitelist", domain }),
    });
  } catch {}
}

const autoWhitelistedDomains = new Set<string>();

export function isFailedDomain(url: string): boolean {
  const domain = extractDomain(url);
  return domain ? failedDomainsCache.has(domain) : false;
}

export function markDomainAsFailed(domain: string): void {
  failedDomainsCache.add(domain);
}

const PLACEHOLDER_IMAGE = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"%3E%3Crect fill="%23e5e7eb" width="100%25" height="100%25"/%3E%3Ctext fill="%239ca3af" font-family="system-ui" font-size="18" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3ENo Image%3C/text%3E%3C/svg%3E';

export function SmartImage({
  originalUrl,
  preset,
  version,
  alt,
  className = '',
  fallbackSrc,
  onLoad,
  onError,
  priority = false,
  showLqip = false,
  hideOnFail = false,
  vehicleId,
}: SmartImageProps) {
  const attemptRef = useRef(0);
  
  // Compute initial URL synchronously for immediate display (no placeholder flash)
  const initialUrl = useMemo(() => {
    const syncUrl = computeIkUrlSync(originalUrl, preset);
    return syncUrl || PLACEHOLDER_IMAGE;
  }, [originalUrl, preset]);
  
  const [displayUrl, setDisplayUrl] = useState<string>(initialUrl);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isFailed, setIsFailed] = useState(false);
  const [isHidden, setIsHidden] = useState(false);

  const urlsRef = useRef<string[]>([]);
  const originalUrlIndexRef = useRef<number>(-1);

  const presetConfig = PRESET_CONFIGS[preset];

  // Build fallback chain for error handling
  useEffect(() => {
    // Reset on URL change
    attemptRef.current = 0;
    setIsLoaded(false);
    setIsFailed(false);

    if (!originalUrl) {
      setDisplayUrl(PLACEHOLDER_IMAGE);
      setIsFailed(true);
      urlsRef.current = [PLACEHOLDER_IMAGE];
      return;
    }

    // Build fallback chain synchronously
    const fallbackUrls: string[] = [];
    
    // Start with synchronously computed ImageKit URL
    const syncUrl = computeIkUrlSync(originalUrl, preset);
    if (syncUrl && syncUrl !== PLACEHOLDER_IMAGE) {
      fallbackUrls.push(syncUrl);
    }

    // Add fallbackSrc if provided
    if (fallbackSrc && !fallbackUrls.includes(fallbackSrc)) {
      fallbackUrls.push(fallbackSrc);
    }

    // Add original URL to fallback chain
    if (!fallbackUrls.includes(originalUrl)) {
      if (isImageKitUrl(originalUrl)) {
        if (fallbackUrls.length === 0 || fallbackUrls[0] !== originalUrl) {
          fallbackUrls.unshift(originalUrl);
        }
      } else {
        originalUrlIndexRef.current = fallbackUrls.length;
        fallbackUrls.push(originalUrl);
      }
    }

    // Always end with placeholder
    fallbackUrls.push(PLACEHOLDER_IMAGE);

    urlsRef.current = fallbackUrls;
    attemptRef.current = 0;
    setIsHidden(false);
    setDisplayUrl(fallbackUrls[0]);
  }, [originalUrl, preset, version, fallbackSrc]);

  const handleImageLoad = useCallback(() => {
    setIsLoaded(true);
    setIsFailed(false);
    
    const currentAttempt = attemptRef.current;
    if (currentAttempt === originalUrlIndexRef.current && originalUrl) {
      const domain = extractDomain(originalUrl);
      if (domain && !autoWhitelistedDomains.has(domain)) {
        autoWhitelistedDomains.add(domain);
        reportAutoWhitelist(domain);
      }
    }
    
    if (originalUrl && vehicleId) {
      reportImageSuccess({ imageUrl: originalUrl, vehicleId });
    }
    
    onLoad?.();
  }, [onLoad, originalUrl, vehicleId]);

  const handleImageError = useCallback(() => {
    const urls = urlsRef.current;
    const currentAttempt = attemptRef.current;
    
    if (currentAttempt === 0 && originalUrl) {
      const domain = extractDomain(originalUrl);
      if (domain) {
        failedDomainsCache.add(domain);
        reportImageKitFailure(originalUrl, domain, 'image_load_failed');
      }
      
      if (vehicleId) {
        reportImageFailure({ 
          imageUrl: originalUrl, 
          vehicleId, 
          errorType: 'image_load_failed' 
        });
      }
    }

    const nextAttempt = currentAttempt + 1;
    
    if (nextAttempt < urls.length) {
      attemptRef.current = nextAttempt;
      setDisplayUrl(urls[nextAttempt]);
    } else {
      setIsFailed(true);
      if (hideOnFail) {
        setIsHidden(true);
        onError?.(true);
      } else {
        setDisplayUrl(PLACEHOLDER_IMAGE);
        onError?.(false);
      }
    }
  }, [originalUrl, onError, hideOnFail, vehicleId]);

  if (isHidden) {
    return null;
  }

  return (
    <div 
      className={`relative overflow-hidden bg-muted ${className}`}
      style={{ aspectRatio: `${presetConfig.width} / ${presetConfig.height}` }}
    >
      <img
        key={displayUrl}
        src={displayUrl}
        alt={alt}
        className={`w-full h-full object-cover transition-opacity duration-200 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${isFailed ? 'opacity-70' : ''}`}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={handleImageLoad}
        onError={handleImageError}
        width={presetConfig.width}
        height={presetConfig.height}
      />

      {!isLoaded && !isFailed && (
        <div className="absolute inset-0 bg-muted animate-pulse" />
      )}
    </div>
  );
}

export function prefetchSmartImage(
  originalUrl: string,
  preset: ImagePreset,
  version?: string
): void {
  prefetchIkUrl(originalUrl, preset, version);
}

export default SmartImage;
