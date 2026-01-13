"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { usePathname } from "next/navigation";

const VISITOR_ID_KEY = "visitor_id";
const SESSION_ID_KEY = "session_id";
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

interface TrackingEvent {
  eventType: string;
  eventData?: Record<string, unknown>;
  pagePath?: string;
  pageTitle?: string;
  vertical?: string;
  vehicleId?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehiclePrice?: number;
  vehicleYear?: number;
  scrollDepth?: number;
  timeOnPage?: number;
  photoViewCount?: number;
}

interface VisitorSession {
  visitorId: string;
  sessionId: string;
  startedAt: string;
  lastActivityAt: string;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  landingPage: string;
  deviceType: string;
  browser: string;
  operatingSystem: string;
  screenResolution: string;
}

// Generate a unique visitor ID
function generateVisitorId(): string {
  return "v_" + crypto.randomUUID();
}

// Generate a unique session ID
function generateSessionId(): string {
  return "s_" + crypto.randomUUID();
}

// Get or create visitor ID from localStorage
function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return generateVisitorId();
  
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = generateVisitorId();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
}

// Manage session with timeout
function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return generateSessionId();
  
  const storedData = sessionStorage.getItem(SESSION_ID_KEY);
  if (storedData) {
    try {
      const { sessionId, lastActivity } = JSON.parse(storedData);
      const elapsed = Date.now() - lastActivity;
      if (elapsed < SESSION_TIMEOUT_MS) {
        // Update last activity
        sessionStorage.setItem(
          SESSION_ID_KEY,
          JSON.stringify({ sessionId, lastActivity: Date.now() })
        );
        return sessionId;
      }
    } catch {
      // Invalid data, create new session
    }
  }
  
  const newSessionId = generateSessionId();
  sessionStorage.setItem(
    SESSION_ID_KEY,
    JSON.stringify({ sessionId: newSessionId, lastActivity: Date.now() })
  );
  return newSessionId;
}

// Detect device type
function getDeviceType(): string {
  if (typeof window === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (/tablet|ipad|playbook|silk/i.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

// Detect browser
function getBrowser(): string {
  if (typeof window === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (ua.includes("Firefox")) return "Firefox";
  if (ua.includes("Chrome") && !ua.includes("Edg")) return "Chrome";
  if (ua.includes("Safari") && !ua.includes("Chrome")) return "Safari";
  if (ua.includes("Edg")) return "Edge";
  if (ua.includes("Opera") || ua.includes("OPR")) return "Opera";
  return "Other";
}

// Detect OS
function getOperatingSystem(): string {
  if (typeof window === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (ua.includes("Win")) return "Windows";
  if (ua.includes("Mac")) return "macOS";
  if (ua.includes("Linux")) return "Linux";
  if (ua.includes("Android")) return "Android";
  if (ua.includes("iOS") || ua.includes("iPhone") || ua.includes("iPad")) return "iOS";
  return "Other";
}

// Get UTM parameters from URL
function getUtmParams(): Record<string, string | null> {
  if (typeof window === "undefined") {
    return { utmSource: null, utmMedium: null, utmCampaign: null, utmContent: null, utmTerm: null };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    utmSource: params.get("utm_source"),
    utmMedium: params.get("utm_medium"),
    utmCampaign: params.get("utm_campaign"),
    utmContent: params.get("utm_content"),
    utmTerm: params.get("utm_term"),
  };
}

// Main hook for visitor tracking
export function useVisitorTracking() {
  const pathname = usePathname();
  const [isInitialized, setIsInitialized] = useState(false);
  const [sessionData, setSessionData] = useState<VisitorSession | null>(null);
  const pageStartTime = useRef<number>(Date.now());
  const maxScrollDepth = useRef<number>(0);
  const photoViewCount = useRef<number>(0);
  const lastPathname = useRef<string>("");

  // Initialize session on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    const visitorId = getOrCreateVisitorId();
    const sessionId = getOrCreateSessionId();
    const utmParams = getUtmParams();

    const session: VisitorSession = {
      visitorId,
      sessionId,
      startedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      referrer: document.referrer || null,
      utmSource: utmParams.utmSource,
      utmMedium: utmParams.utmMedium,
      utmCampaign: utmParams.utmCampaign,
      utmContent: utmParams.utmContent,
      utmTerm: utmParams.utmTerm,
      landingPage: window.location.pathname,
      deviceType: getDeviceType(),
      browser: getBrowser(),
      operatingSystem: getOperatingSystem(),
      screenResolution: `${window.screen.width}x${window.screen.height}`,
    };

    setSessionData(session);
    setIsInitialized(true);

    // Initialize session in backend
    initializeSession(session);
  }, []);

  // Track page views when pathname changes
  useEffect(() => {
    if (!isInitialized || !sessionData) return;
    if (pathname === lastPathname.current) return;

    // Track time on previous page
    if (lastPathname.current) {
      const timeOnPage = Math.round((Date.now() - pageStartTime.current) / 1000);
      trackEvent({
        eventType: "page_exit",
        pagePath: lastPathname.current,
        timeOnPage,
        scrollDepth: maxScrollDepth.current,
      });
    }

    // Reset for new page
    pageStartTime.current = Date.now();
    maxScrollDepth.current = 0;
    photoViewCount.current = 0;
    lastPathname.current = pathname;

    // Track new page view
    trackEvent({
      eventType: "page_view",
      pagePath: pathname,
      pageTitle: document.title,
    });
  }, [pathname, isInitialized, sessionData]);

  // Track scroll depth
  useEffect(() => {
    if (!isInitialized || typeof window === "undefined") return;

    const handleScroll = () => {
      const scrolled = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const depth = docHeight > 0 ? Math.round((scrolled / docHeight) * 100) : 0;
      maxScrollDepth.current = Math.max(maxScrollDepth.current, depth);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isInitialized]);

  // Track session end on page unload
  useEffect(() => {
    if (!isInitialized || typeof window === "undefined") return;

    const handleUnload = () => {
      const timeOnPage = Math.round((Date.now() - pageStartTime.current) / 1000);
      
      // Use sendBeacon for reliable tracking on page unload
      if (navigator.sendBeacon && sessionData) {
        const data = JSON.stringify({
          visitorId: sessionData.visitorId,
          sessionId: sessionData.sessionId,
          eventType: "session_end",
          pagePath: pathname,
          timeOnPage,
          scrollDepth: maxScrollDepth.current,
        });
        navigator.sendBeacon("/api/visitor/activity", data);
      }
    };

    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [isInitialized, sessionData, pathname]);

  // Initialize session in backend
  const initializeSession = useCallback(async (session: VisitorSession) => {
    try {
      await fetch("/api/visitor/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(session),
      });
    } catch (error) {
      console.error("Failed to initialize visitor session:", error);
    }
  }, []);

  // Track event
  const trackEvent = useCallback(
    async (event: TrackingEvent) => {
      if (!sessionData) return;

      try {
        await fetch("/api/visitor/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitorId: sessionData.visitorId,
            sessionId: sessionData.sessionId,
            ...event,
          }),
        });
      } catch (error) {
        console.error("Failed to track event:", error);
      }
    },
    [sessionData]
  );

  // Track vehicle view
  const trackVehicleView = useCallback(
    (vehicle: {
      id: string;
      make?: string;
      model?: string;
      price?: number;
      year?: number;
      vertical?: string;
    }) => {
      trackEvent({
        eventType: "vehicle_view",
        pagePath: pathname,
        vehicleId: vehicle.id,
        vehicleMake: vehicle.make,
        vehicleModel: vehicle.model,
        vehiclePrice: vehicle.price,
        vehicleYear: vehicle.year,
        vertical: vehicle.vertical,
      });
    },
    [trackEvent, pathname]
  );

  // Track photo view
  const trackPhotoView = useCallback(
    (vehicleId: string) => {
      photoViewCount.current += 1;
      trackEvent({
        eventType: "photo_view",
        pagePath: pathname,
        vehicleId,
        photoViewCount: photoViewCount.current,
      });
    },
    [trackEvent, pathname]
  );

  // Track search
  const trackSearch = useCallback(
    (query: string, filters: Record<string, unknown>, resultCount: number) => {
      trackEvent({
        eventType: "search",
        pagePath: pathname,
        eventData: { query, filters, resultCount },
      });
    },
    [trackEvent, pathname]
  );

  // Track filter use
  const trackFilterUse = useCallback(
    (filterName: string, filterValue: unknown) => {
      trackEvent({
        eventType: "filter_use",
        pagePath: pathname,
        eventData: { filterName, filterValue },
      });
    },
    [trackEvent, pathname]
  );

  // Track saved vehicle
  const trackSavedVehicle = useCallback(
    (vehicleId: string, action: "save" | "unsave") => {
      trackEvent({
        eventType: action === "save" ? "vehicle_saved" : "vehicle_unsaved",
        pagePath: pathname,
        vehicleId,
      });
    },
    [trackEvent, pathname]
  );

  // Track contact dealer click
  const trackContactDealerClick = useCallback(
    (vehicleId: string, dealerId: string) => {
      trackEvent({
        eventType: "contact_dealer_click",
        pagePath: pathname,
        vehicleId,
        eventData: { dealerId },
      });
    },
    [trackEvent, pathname]
  );

  // Track form submission (for lead scoring)
  const trackFormSubmission = useCallback(
    (formType: string, formData: Record<string, unknown>) => {
      trackEvent({
        eventType: "form_submission",
        pagePath: pathname,
        eventData: { formType, formData },
      });
    },
    [trackEvent, pathname]
  );

  // Track financing calculator use
  const trackFinancingCalculator = useCallback(
    (vehicleId: string, calculatedPayment: number) => {
      trackEvent({
        eventType: "financing_calculator",
        pagePath: pathname,
        vehicleId,
        eventData: { calculatedPayment },
      });
    },
    [trackEvent, pathname]
  );

  // Track compare vehicles
  const trackCompareVehicles = useCallback(
    (vehicleIds: string[]) => {
      trackEvent({
        eventType: "compare_vehicles",
        pagePath: pathname,
        eventData: { vehicleIds },
      });
    },
    [trackEvent, pathname]
  );

  // Get current visitor and session data
  const getTrackingData = useCallback(() => {
    return {
      visitorId: sessionData?.visitorId || null,
      sessionId: sessionData?.sessionId || null,
      currentPageTimeSeconds: Math.round((Date.now() - pageStartTime.current) / 1000),
      maxScrollDepth: maxScrollDepth.current,
      photoViewCount: photoViewCount.current,
    };
  }, [sessionData]);

  return {
    isInitialized,
    visitorId: sessionData?.visitorId || null,
    sessionId: sessionData?.sessionId || null,
    trackEvent,
    trackVehicleView,
    trackPhotoView,
    trackSearch,
    trackFilterUse,
    trackSavedVehicle,
    trackContactDealerClick,
    trackFormSubmission,
    trackFinancingCalculator,
    trackCompareVehicles,
    getTrackingData,
  };
}

// Export type for form submissions enrichment
export interface LeadEnrichmentData {
  visitorId: string | null;
  sessionId: string | null;
  pageTimeSeconds: number;
  scrollDepth: number;
  photoViewCount: number;
  pagePath: string;
  referrer: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  deviceType: string;
  browser: string;
}
