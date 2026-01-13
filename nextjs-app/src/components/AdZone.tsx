"use client";

import { useState, useEffect, useRef } from "react";
import { apiRequest } from "@/lib/queryClient";
import { sanitizeAdHtml } from "@/lib/sanitize";

interface AdCreative {
  type: "image" | "html" | "thirdparty";
  width?: number | null;
  height?: number | null;
  src?: string | null;
  thirdPartyTag?: string | null;
  clickUrl?: string | null;
  backupImage?: string | null;
}

interface AdResponse {
  zoneKey: string;
  lineItemId: string;
  advertiserId: string | null;
  creativeId: string;
  creative: AdCreative;
  // Showcase zone fields
  dealerId?: string | null;
  dealerName?: string | null;
  dealerLogoUrl?: string | null;
  showcaseDescription?: string | null;
  impressionUrl: string;
  viewableUrl: string;
  clickTrackUrl: string;
  refreshAfterSeconds: number | null;
}

export interface ShowcaseAdData {
  dealerId: string | null;
  dealerName: string | null;
  dealerLogoUrl: string | null;
  showcaseDescription: string | null;
  clickUrl: string | null;
}

interface AdZoneProps {
  zoneKey: string;
  className?: string;
  placeholder?: string;
  scale?: number;
  onShowcaseData?: (data: ShowcaseAdData | null) => void;
}

// Page-level registry to track shown line items and advertisers
const pageShownLineItems = new Set<string>();
const pageShownAdvertisers = new Set<string>();
let currentPagePath = '';

// Zone-level cache to prevent refetching on re-renders
const zoneAdCache = new Map<string, { ad: AdResponse | null; fetched: boolean }>();

// Request queue to serialize ad requests and prevent race conditions
type QueuedRequest = {
  zoneKey: string;
  resolve: (result: { ad: AdResponse | null }) => void;
  reject: (error: Error) => void;
};
const requestQueue: QueuedRequest[] = [];
let isProcessingQueue = false;

async function processQueue() {
  if (isProcessingQueue || requestQueue.length === 0) return;
  
  isProcessingQueue = true;
  
  while (requestQueue.length > 0) {
    const request = requestQueue.shift()!;
    
    try {
      // Check cache first - if this zone already fetched an ad, return it
      const cached = zoneAdCache.get(request.zoneKey);
      if (cached?.fetched) {
        request.resolve({ ad: cached.ad });
        continue;
      }
      
      // Get current exclusion list (updated after each request)
      const excluded = {
        lineItemIds: Array.from(pageShownLineItems),
        advertiserIds: Array.from(pageShownAdvertisers)
      };
      
      const res = await apiRequest("POST", "/api/ads/decision", { 
        zoneKey: request.zoneKey,
        context: {
          excludeLineItemIds: excluded.lineItemIds,
          excludeAdvertiserIds: excluded.advertiserIds
        }
      });
      const response = await res.json() as { ad: AdResponse | null };
      
      // Cache the result for this zone
      zoneAdCache.set(request.zoneKey, { ad: response.ad, fetched: true });
      
      // Register the ad BEFORE resolving so subsequent queue items see it
      if (response.ad) {
        pageShownLineItems.add(response.ad.lineItemId);
        if (response.ad.advertiserId) {
          pageShownAdvertisers.add(response.ad.advertiserId);
        }
      }
      
      request.resolve(response);
    } catch (error) {
      request.reject(error as Error);
    }
  }
  
  isProcessingQueue = false;
}

// Helper to get the "page type" from a path - treats VDP pagination as same page
function getPageType(path: string): string {
  // For VDP pages, treat all vehicles in same vertical as same page type
  // Pattern: /{vertical}/vehicle/{id} -> /{vertical}/vehicle
  const vdpMatch = path.match(/^\/([^\/]+)\/vehicle\/[^\/]+$/);
  if (vdpMatch) {
    return `/${vdpMatch[1]}/vehicle`;
  }
  return path;
}

// Queue an ad request - returns a promise that resolves when the request completes
function queueAdRequest(zoneKey: string): Promise<{ ad: AdResponse | null }> {
  // Check for page navigation and reset if needed
  // For VDP pages, treat navigation between vehicles as "same page" to preserve ads
  const newPath = typeof window !== 'undefined' ? window.location.pathname : '';
  const newPageType = getPageType(newPath);
  const currentPageType = getPageType(currentPagePath);
  
  if (newPageType !== currentPageType) {
    pageShownLineItems.clear();
    pageShownAdvertisers.clear();
    zoneAdCache.clear();
    currentPagePath = newPath;
  } else if (newPath !== currentPagePath) {
    // Same page type but different path (e.g., navigating between vehicles)
    // Keep the cache but update the tracked path
    currentPagePath = newPath;
  }
  
  // Check cache immediately - if already fetched, return cached result
  const cached = zoneAdCache.get(zoneKey);
  if (cached?.fetched) {
    return Promise.resolve({ ad: cached.ad });
  }
  
  return new Promise((resolve, reject) => {
    requestQueue.push({ zoneKey, resolve, reject });
    processQueue();
  });
}

// Export reset function for use when navigating programmatically
export function resetAdDeduplication() {
  pageShownLineItems.clear();
  pageShownAdvertisers.clear();
  zoneAdCache.clear();
  currentPagePath = '';
}

export function AdZone({ zoneKey, className = "", placeholder, scale, onShowcaseData }: AdZoneProps) {
  // Check cache for initial state to prevent flash during VDP navigation
  const cachedAd = zoneAdCache.get(zoneKey);
  const [ad, setAd] = useState<AdResponse | null>(cachedAd?.ad || null);
  const [loading, setLoading] = useState(!cachedAd?.fetched);
  const [error, setError] = useState<string | null>(null);
  const [noFill, setNoFill] = useState(cachedAd?.fetched && !cachedAd.ad);
  const containerRef = useRef<HTMLDivElement>(null);
  const impressionTracked = useRef(false);
  const viewableTracked = useRef(false);
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasFetched = useRef(cachedAd?.fetched || false);

  // Fetch ad from decision API using the serialized queue
  const fetchAd = async () => {
    // Prevent double-fetching in Strict Mode or on re-renders
    if (hasFetched.current) {
      return;
    }
    hasFetched.current = true;
    
    try {
      setLoading(true);
      setError(null);
      setNoFill(false);
      
      // Reset tracking flags for new ad
      impressionTracked.current = false;
      viewableTracked.current = false;
      
      // Use the queue to ensure requests are serialized (prevents race conditions)
      const response = await queueAdRequest(zoneKey);

      if (response.ad) {
        setAd(response.ad);
        setNoFill(false);
      } else {
        setAd(null);
        setNoFill(true);
        console.warn(`[AdZone] No fill for zone: ${zoneKey}`);
      }
    } catch (err) {
      console.error(`[AdZone] Failed to fetch ad for zone ${zoneKey}:`, err);
      setError("Failed to load ad");
      setAd(null);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchAd();
    
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, [zoneKey]);

  // Set up refresh timer when ad changes
  useEffect(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }

    if (ad?.refreshAfterSeconds) {
      const refreshMs = ad.refreshAfterSeconds * 1000;
      refreshTimerRef.current = setTimeout(() => {
        // Allow re-fetch for refresh
        hasFetched.current = false;
        fetchAd();
      }, refreshMs);
    }

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, [ad]);

  // Notify parent component of showcase data when ad loads
  useEffect(() => {
    if (onShowcaseData) {
      if (ad) {
        onShowcaseData({
          dealerId: ad.dealerId || null,
          dealerName: ad.dealerName || null,
          dealerLogoUrl: ad.dealerLogoUrl || null,
          showcaseDescription: ad.showcaseDescription || null,
          clickUrl: ad.creative?.clickUrl || null,
        });
      } else {
        onShowcaseData(null);
      }
    }
  }, [ad, onShowcaseData]);

  // Track impression on mount
  useEffect(() => {
    if (ad && !impressionTracked.current) {
      const img = new Image();
      img.src = ad.impressionUrl;
      impressionTracked.current = true;
    }
  }, [ad]);

  // Track viewability with Intersection Observer
  useEffect(() => {
    if (!ad || !containerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && !viewableTracked.current) {
            const img = new Image();
            img.src = ad.viewableUrl;
            viewableTracked.current = true;
          }
        });
      },
      {
        threshold: [0.5],
      }
    );

    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
    };
  }, [ad]);

  // Handle click tracking
  const handleClick = () => {
    if (ad && ad.creative) {
      const img = new Image();
      img.src = ad.clickTrackUrl;
      
      if (ad.creative.clickUrl) {
        window.open(ad.creative.clickUrl, "_blank", "noopener,noreferrer");
      }
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center md:min-h-[90px] ${className}`} data-testid={`ad-zone-${zoneKey}-loading`}>
        <div className="w-full max-w-[728px] h-[60px] md:h-[90px] bg-white/20 rounded-md animate-pulse" />
      </div>
    );
  }

  if (error) {
    if (process.env.NODE_ENV === "development") {
      return (
        <div className={`flex items-center justify-center bg-muted/20 rounded-md p-4 ${className}`} data-testid={`ad-zone-${zoneKey}-error`}>
          <div className="text-sm text-muted-foreground">Ad error: {error}</div>
        </div>
      );
    }
    return null;
  }

  if (noFill || !ad || !ad.creative) {
    if (process.env.NODE_ENV === "development") {
      return (
        <div className={`flex items-center justify-center bg-muted/20 rounded-md py-2 px-4 ${className}`} data-testid={`ad-zone-${zoneKey}-no-fill`}>
          <div className="text-sm text-muted-foreground">No fill for zone: {zoneKey}</div>
        </div>
      );
    }
    return null;
  }

  // When scale is provided, we wrap the ad in a white container and scale the image down
  const scaledWidth = scale ? Math.round(728 * scale) : 728;
  const containerClasses = scale 
    ? `ad-zone w-full bg-gray-50 rounded-lg shadow-md border border-gray-200 py-12 px-4 flex items-center justify-center ${className}`
    : `ad-zone ${className}`;

  return (
    <div 
      ref={containerRef} 
      className={`${containerClasses} w-full flex flex-col items-center justify-start`}
      data-testid={`ad-zone-${zoneKey}`}
      data-zone-key={zoneKey}
    >
      {ad.creative.type === "image" && ad.creative.src && (
        <div 
          onClick={handleClick}
          className="cursor-pointer inline-flex items-center justify-center"
          role="button"
          tabIndex={0}
          style={scale ? { width: '60%' } : {}}
          data-testid={`ad-creative-${ad.creativeId}`}
        >
          <img
            src={ad.creative.src}
            alt="Advertisement"
            className="block rounded-md"
            style={{ 
              maxWidth: '80%', 
              height: 'auto',
              objectFit: 'contain'
            }}
          />
        </div>
      )}

      {ad.creative.type === "html" && ad.creative.src && (
        <div 
          onClick={handleClick}
          className="cursor-pointer flex items-center justify-center"
          role="button"
          tabIndex={0}
          style={scale ? { width: '70%' } : {}}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              handleClick();
            }
          }}
          data-testid={`ad-creative-${ad.creativeId}`}
          dangerouslySetInnerHTML={{ __html: sanitizeAdHtml(ad.creative.src) }}
        />
      )}

      {ad.creative.type === "thirdparty" && ad.creative.thirdPartyTag && (
        <div 
          onClick={handleClick}
          className="cursor-pointer flex items-center justify-center"
          role="button"
          tabIndex={0}
          style={scale ? { width: '70%' } : {}}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              handleClick();
            }
          }}
          data-testid={`ad-creative-${ad.creativeId}`}
          dangerouslySetInnerHTML={{ __html: sanitizeAdHtml(ad.creative.thirdPartyTag) }}
        />
      )}
    </div>
  );
}
