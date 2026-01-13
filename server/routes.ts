import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcrypt";
import { insertUserSchema, insertLeadSchema, insertDealerSchema, insertFeedConfigSchema, insertColumnMappingSchema, insertImportJobSchema, insertArticleSchema, insertAdZoneSchema, insertLineItemSchema, insertCreativeSchema, insertContactUnlockSchema, insertAttributeDefinitionSchema, insertVehicleExtendedAttributeSchema, insertSavedVehicleSchema, insertSavedSearchSchema, insertViewingHistorySchema, insertContactSubmissionSchema, updateSimilaritySettingsSchema, insertManufacturerSchema, insertDealerRegistrationRequestSchema, type SelectUser, type ColumnMapping, insertSeo404ErrorSchema, type InsertDealer, insertPopularSearchSchema } from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import sharp from "sharp";
import Stripe from "stripe";
import path from "path";
import { fileURLToPath } from "url";
import { ImportProcessor } from "./import-processor";
import { normalizationService } from "./normalization-service";
import { cacheService } from "./cache-service";
import { processVehicleImage } from "./image-optimizer";
import { db } from "./db";
import { rvTypes, rvMakes, rvModels, unmatchedValues, attributeDefinitions, vehicleExtendedAttributes, vehicles, rvTypeAliases, rvMakeAliases, rvModelAliases, rvFloorplanAliases, rvFloorplans, boatTypes, boatMakes, boatModels, boatTypeAliases, boatMakeAliases, boatModelAliases, cycleTypes, cycleMakes, cycleModels, cycleTypeAliases, cycleMakeAliases, cycleModelAliases, atvTypes, atvMakes, atvModels, atvTypeAliases, atvMakeAliases, atvModelAliases, autoTypes, autoMakes, autoModels, autoTypeAliases, autoMakeAliases, autoModelAliases, snowmobileTypes, snowmobileMakes, snowmobileModels, snowmobileTypeAliases, snowmobileMakeAliases, snowmobileModelAliases, dealers, contactSubmissions, similaritySettings, siteSettings, updateSiteSettingsSchema, importJobs, manufacturers, users, dealerRegistrationRequests, privateSellerListings, privateSellerPackages, listingPhotos, listingInquiries, fieldVisibility, fieldVisibilitySyncMetadata, statsCache, feedConfigs, leads, roles, permissions, rolePermissions, seoMetaTags, seoSettings, seoRedirects, seo404Errors, customScripts, insertSeoMetaTagSchema, insertSeoSettingSchema, insertSeoRedirectSchema, insertCustomScriptSchema, inventoryFieldMetadata, mappingDictionary, adMetricsDaily, creatives, columnMappings } from "@shared/schema";
import { eq, and, or, gt, gte, lte, ne, inArray, like, sql, isNull, isNotNull, desc, asc, getTableColumns, type SQL } from "drizzle-orm";
import { registerSavedSearchRoutes } from "./routes/savedSearches";
import { registerVehiscoreRoutes } from "./routes/vehiscore";
import { registerDealRoutes } from "./routes/deals";
import { registerAppointmentRoutes } from "./routes/appointments";
import { registerChatRoutes } from "./routes/chat";
import userActivityRouter from "./routes/userActivity";
import aiPopularSearchesRouter from "./routes/aiPopularSearches";
import collectionBoxesRouter from "./routes/collectionBoxes";
import { discoverDealerReviews, applyDiscoveredReviews } from "./reviewDiscoveryService";
import { aggregateDealerReviews } from "./reviewAggregationService";
import { initializeOAuth, registerOAuthRoutes } from "./auth/oauth";
import { fetchScraperInventory, fetchScraperFieldMappings, getScraperDealerNames } from "./scraper-api-service";
import { scraperDealerMappings, scraperDealerMappingRules, scraperFieldMappings, scraperImportLogs, insertScraperDealerMappingSchema, insertScraperDealerMappingRuleSchema, insertScraperFieldMappingSchema, insertScraperImportLogSchema, imageAnalysisCache } from "@shared/schema";
import { importScraperInventory, invalidateWebsiteDomainCache } from "./scraper-import-processor";
import { proxyImage, getCacheStats, cleanupOldCache } from "./image-proxy";
import marketingRoutes from "./marketing/routes";
import facebookRoutes from "./routes/facebook";
import { vehicleViewerTracker } from "./vehicle-viewer-tracker";
import { lookupDealerInfo } from "./ai-dealer-lookup";
import { enrichDealerWithSerpApi, isSerpApiConfigured } from "./serpapi-enrichment";
import { generateAdImages, generateSingleAdImage, AD_SIZES } from "./ai-ad-generator";
import { insertAdGenerationSchema } from "@shared/schema";
import ImageKit from "imagekit";
import { sortVehicleImagesSync, sortVehicleImagesBatch, sortVehicleImagesWithAIFailsafe, sortVehicleImagesBatchWithCache } from "./image-ordering";

// Initialize ImageKit
let imagekit: ImageKit | null = null;
if (process.env.IMAGEKIT_PUBLIC_KEY && process.env.IMAGEKIT_PRIVATE_KEY && process.env.IMAGEKIT_URL_ENDPOINT) {
  imagekit = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT
  });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Stripe
let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2025-10-29.clover",
  });
}

// Cache for attribute definitions to avoid repeated queries
const attributeDefinitionCache = new Map<string, string>();

// Cache for site settings to avoid repeated queries on every search request
let siteSettingsCache: { showSoldVehicles: boolean } | null = null;
let siteSettingsCacheTime: number = 0;
const SITE_SETTINGS_CACHE_TTL = 60000; // 1 minute

// Cache for geocoding results (zipcode -> {lat, lng}) to avoid external API calls
const geocodeCache = new Map<string, { lat: number; lng: number; timestamp: number }>();
const GEOCODE_CACHE_TTL = 86400000; // 24 hours

// Re-normalization progress tracking
interface ReNormalizationProgress {
  isRunning: boolean;
  vertical: string | null;
  entityType: string | null;
  currentBatch: number;
  totalBatches: number;
  vehiclesProcessed: number;
  vehiclesUpdated: number;
  startTime: number | null;
}

let reNormalizationProgress: ReNormalizationProgress = {
  isRunning: false,
  vertical: null,
  entityType: null,
  currentBatch: 0,
  totalBatches: 0,
  vehiclesProcessed: 0,
  vehiclesUpdated: 0,
  startTime: null,
};

// Cleanup orphaned "running" scraper imports on server startup
// These can happen if the server restarts while an import is in progress
// Mark them as "partial" so they can be resumed
async function cleanupOrphanedImports() {
  try {
    const updated = await db
      .update(scraperImportLogs)
      .set({
        status: "partial",
        errorMessage: "Import interrupted - can be resumed",
      })
      .where(eq(scraperImportLogs.status, "running"))
      .returning({ id: scraperImportLogs.id, vehiclesProcessed: scraperImportLogs.vehiclesProcessed });
    
    if (updated.length > 0) {
      console.log(`[STARTUP] Marked ${updated.length} interrupted imports as resumable (partial)`);
      for (const imp of updated) {
        console.log(`[STARTUP]   - Import ${imp.id}: ${imp.vehiclesProcessed} vehicles processed`);
      }
    } else {
      console.log("[STARTUP] No orphaned scraper imports to clean up");
    }
  } catch (error) {
    console.error("[STARTUP] Failed to cleanup orphaned imports:", error);
  }
}

// Cleanup old import logs (older than 7 days) on server startup
async function cleanupOldImportLogs() {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const deleted = await db
      .delete(scraperImportLogs)
      .where(sql`${scraperImportLogs.startedAt} < ${sevenDaysAgo}`)
      .returning({ id: scraperImportLogs.id });
    
    if (deleted.length > 0) {
      console.log(`[STARTUP] Cleaned up ${deleted.length} import logs older than 7 days`);
    }
  } catch (error) {
    console.error("[STARTUP] Failed to cleanup old import logs:", error);
  }
}

// Run cleanup on module load
cleanupOrphanedImports();
cleanupOldImportLogs();

// Seed banner templates on startup if needed
async function seedBannerTemplatesOnStartup() {
  try {
    await storage.seedBannerTemplates();
  } catch (error) {
    console.error("[STARTUP] Failed to seed banner templates:", error);
  }
}
seedBannerTemplatesOnStartup();

// GLOBAL IMAGE VALIDATION FILTER
// This ensures we NEVER display vehicles without sufficient images
// Filters out vehicles with:
// - Less than 2 images (must have at least 2)
// - Placeholder images
// - "Coming soon" or similar text in image URL
// - Broken/invalid image URLs
export function hasValidImages() {
  return and(
    // Must have at least 2 images
    sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
    // First image must not be null or empty
    sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`,
    // Exclude placeholder/coming-soon/broken images (case-insensitive)
    // Use SPLIT_PART to check only the path before query params (avoids false positives on CDN params like ?tr=di-default)
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%placeholder%'`,
    sql`LOWER(${vehicles.imageUrls}[1]) NOT LIKE '%via.placeholder.com%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming-soon%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming_soon%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no-image%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no_image%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%noimage%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%comingsoon%'`,
    sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%comingsoonicon%'`
  )!;
}

// Configure multer for dealer logo uploads
const logoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../attached_assets/dealer_logos"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
    cb(null, "logo-" + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadLogo = multer({
  storage: logoStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|svg|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only image files are allowed (jpeg, jpg, png, gif, svg, webp)"));
    }
  }
});

// Configure multer for CSV feed uploads
const csvFeedStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../attached_assets/feed_uploads"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
    cb(null, "feed-" + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadCSVFeed = multer({
  storage: csvFeedStorage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for CSV files
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /csv|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = file.mimetype === "text/csv" || file.mimetype === "text/plain" || file.mimetype === "application/csv";
    
    if (mimetype || extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed"));
    }
  }
});

// Configure multer for private seller listing photos (memory storage for Sharp processing)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per photo
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only image files are allowed (jpeg, jpg, png, webp)"));
    }
  }
});

// Extend Express Session to include user data
declare module "express-session" {
  interface SessionData {
    userId?: string;
    role?: string;
  }
}

const SALT_ROUNDS = 10;

// Middleware to check authentication
function requireAuth(req: Request, res: Response, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  next();
}

// Middleware to check admin authentication
function requireAdmin(req: Request, res: Response, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  if (req.session.role !== "admin") {
    return res.status(403).json({ error: "Forbidden - Admin access required" });
  }

  next();
}

// Utility function to calculate distance between two points using Haversine formula
// Returns distance in miles
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Cleanup orphaned import jobs on server start
  // Mark any jobs stuck in "running" status as failed (from previous crashes/restarts)
  try {
    const allJobs = await storage.getAllImportJobs();
    const runningJobs = allJobs.filter(job => job.status === 'running');
    
    if (runningJobs.length > 0) {
      
      for (const job of runningJobs) {
        await storage.updateImportJob(job.id, {
          status: 'failed',
          completedAt: new Date(),
          errorLog: 'Job marked as failed during server startup (was orphaned from previous server instance)'
        });
      }
      
    }
  } catch (error) {
    console.error('[Startup Cleanup] Failed to cleanup orphaned jobs:', error);
  }
  
  // Health and Version endpoints
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.get("/api/version", (_req: Request, res: Response) => {
    res.json({ 
      version: "1.0.0", 
      name: "Searchshop RV API",
      environment: process.env.NODE_ENV || "development"
    });
  });

  // API Request Batching - Carvana-style optimization
  // Allows combining multiple GET requests into a single HTTP call
  app.post("/api/batch", async (req: Request, res: Response) => {
    try {
      const { requests } = req.body;
      
      if (!requests || !Array.isArray(requests) || requests.length === 0) {
        return res.status(400).json({ error: "requests array required" });
      }
      
      if (requests.length > 10) {
        return res.status(400).json({ error: "Maximum 10 requests per batch" });
      }
      
      // Only allow GET requests for safety
      const validRequests = requests.filter((r: any) => 
        r.path && typeof r.path === 'string' && r.path.startsWith('/api/')
      );
      
      // Execute all requests in parallel
      const results = await Promise.all(
        validRequests.map(async (request: { path: string; id?: string }) => {
          try {
            // Build the full URL for internal fetch
            const url = `http://localhost:5000${request.path}`;
            
            // Forward session cookie for authenticated requests
            const fetchRes = await fetch(url, {
              method: 'GET',
              headers: {
                'Cookie': req.headers.cookie || '',
                'Content-Type': 'application/json',
              },
            });
            
            const data = await fetchRes.json();
            return {
              id: request.id || request.path,
              status: fetchRes.status,
              data,
            };
          } catch (error) {
            return {
              id: request.id || request.path,
              status: 500,
              error: 'Request failed',
            };
          }
        })
      );
      
      res.json({ results });
    } catch (error) {
      console.error('[API Batch] Error:', error);
      res.status(500).json({ error: 'Batch request failed' });
    }
  });

  // Vehicle Viewer Tracking Endpoints
  app.post("/api/vehicles/:vehicleId/viewers/register", async (req: Request, res: Response) => {
    try {
      const { vehicleId } = req.params;
      const sessionId = req.session.id || req.headers['x-session-id'] as string || `anon-${Date.now()}-${Math.random().toString(36).substring(7)}`;
      
      const count = vehicleViewerTracker.registerViewer(vehicleId, sessionId);
      res.json({ count, sessionId });
    } catch (error) {
      console.error('[Viewer Tracker] Register error:', error);
      res.status(500).json({ error: 'Failed to register viewer' });
    }
  });

  app.post("/api/vehicles/:vehicleId/viewers/unregister", async (req: Request, res: Response) => {
    try {
      const { vehicleId } = req.params;
      const { sessionId } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID required' });
      }
      
      const count = vehicleViewerTracker.unregisterViewer(vehicleId, sessionId);
      res.json({ count });
    } catch (error) {
      console.error('[Viewer Tracker] Unregister error:', error);
      res.status(500).json({ error: 'Failed to unregister viewer' });
    }
  });

  app.post("/api/vehicles/:vehicleId/viewers/heartbeat", async (req: Request, res: Response) => {
    try {
      const { vehicleId } = req.params;
      const { sessionId } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID required' });
      }
      
      vehicleViewerTracker.heartbeat(vehicleId, sessionId);
      const count = vehicleViewerTracker.getViewerCount(vehicleId);
      res.json({ count });
    } catch (error) {
      console.error('[Viewer Tracker] Heartbeat error:', error);
      res.status(500).json({ error: 'Failed to process heartbeat' });
    }
  });

  app.get("/api/vehicles/:vehicleId/viewers", async (req: Request, res: Response) => {
    try {
      const { vehicleId } = req.params;
      const count = vehicleViewerTracker.getViewerCount(vehicleId);
      res.json({ count });
    } catch (error) {
      console.error('[Viewer Tracker] Get count error:', error);
      res.status(500).json({ error: 'Failed to get viewer count' });
    }
  });

  app.get("/api/admin/viewers/stats", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const stats = vehicleViewerTracker.getStats();
      res.json(stats);
    } catch (error) {
      console.error('[Viewer Tracker] Stats error:', error);
      res.status(500).json({ error: 'Failed to get viewer stats' });
    }
  });

  app.post("/api/admin/viewers/seed", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vehicleIds, minViewers = 2, maxViewers = 15 } = req.body;
      
      if (!vehicleIds || !Array.isArray(vehicleIds)) {
        return res.status(400).json({ error: 'vehicleIds array required' });
      }
      
      vehicleViewerTracker.seedMultipleVehicles(vehicleIds, minViewers, maxViewers);
      res.json({ success: true, seededCount: vehicleIds.length });
    } catch (error) {
      console.error('[Viewer Tracker] Seed error:', error);
      res.status(500).json({ error: 'Failed to seed viewers' });
    }
  });

  // Image proxy endpoint - caches and optimizes external images
  app.get("/api/img", async (req: Request, res: Response) => {
    try {
      const { url, size } = req.query;
      
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: "Missing url parameter" });
      }
      
      const imageSize = size === 'thumb' ? 'thumb' : 'full';
      const ifNoneMatch = req.headers['if-none-match'] as string | undefined;
      
      const result = await proxyImage(url, imageSize, ifNoneMatch);
      
      if (result.notModified) {
        return res.status(304).end();
      }
      
      res.set({
        'Content-Type': result.contentType,
        'Cache-Control': 'public, max-age=604800, immutable',
        'ETag': result.etag,
        'Vary': 'Accept',
      });
      
      res.send(result.buffer);
    } catch (error) {
      console.error('[Image Proxy] Error:', error);
      res.status(502).json({ error: "Failed to fetch image" });
    }
  });

  // Image cache stats endpoint (admin)
  app.get("/api/admin/image-cache/stats", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const stats = await getCacheStats();
      res.json({
        cachedImages: stats.count,
        totalSizeMB: (stats.sizeBytes / (1024 * 1024)).toFixed(2),
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get cache stats" });
    }
  });

  // Cleanup old cached images (admin)
  app.post("/api/admin/image-cache/cleanup", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const cleaned = await cleanupOldCache();
      res.json({ cleaned });
    } catch (error) {
      res.status(500).json({ error: "Failed to cleanup cache" });
    }
  });

  // SEO Redirect cache to avoid database hits
  const redirectCache = new Map<string, { targetUrl: string; redirectType: number; id: string; lastRefresh: number }>();
  const REDIRECT_CACHE_TTL = 300000; // 5 minutes

  async function refreshRedirectCache() {
    try {
      const allRedirects = await db.query.seoRedirects.findMany({
        where: eq(seoRedirects.isActive, true),
      });
      
      redirectCache.clear();
      allRedirects.forEach((redirect) => {
        redirectCache.set(redirect.sourceUrl, {
          targetUrl: redirect.targetUrl,
          redirectType: redirect.redirectType,
          id: redirect.id,
          lastRefresh: Date.now(),
        });
      });
      console.log(`[SEO Redirects] Cache refreshed with ${allRedirects.length} redirects`);
    } catch (error) {
      console.error("[SEO Redirects] Failed to refresh cache:", error);
    }
  }

  // Initialize redirect cache on startup
  await refreshRedirectCache();

  // SEO Redirect Middleware - handles 301/302 redirects
  app.use(async (req: Request, res: Response, next) => {
    // Skip API routes and static assets
    if (req.path.startsWith('/api/') || req.path.startsWith('/assets/') || req.path === '/health') {
      return next();
    }

    const cachedRedirect = redirectCache.get(req.path);
    
    if (cachedRedirect) {
      console.log(`[SEO Redirect] ${req.path} -> ${cachedRedirect.targetUrl} (${cachedRedirect.redirectType})`);
      
      // Update hit tracking asynchronously (don't wait for it)
      db.update(seoRedirects)
        .set({
          hitCount: sql`${seoRedirects.hitCount} + 1`,
          // @ts-expect-error - lastAccessedAt exists in database but not in type
          lastAccessedAt: new Date(),
        })
        .where(eq(seoRedirects.id, cachedRedirect.id))
        .catch(err => console.error("[SEO Redirect] Hit tracking error:", err));

      // Perform the redirect
      return res.redirect(cachedRedirect.redirectType, cachedRedirect.targetUrl);
    }

    next();
  });

  // Geocoding endpoint - convert ZIP code to coordinates
  app.get("/api/geocode/zip/:zipCode", async (req: Request, res: Response) => {
    try {
      const { zipCode } = req.params;
      
      // Validate ZIP code format (5 digits)
      if (!/^\d{5}$/.test(zipCode)) {
        return res.status(400).json({ error: "Invalid ZIP code format. Must be 5 digits." });
      }

      // Use zippopotam.us free geocoding service
      const response = await fetch(`https://api.zippopotam.us/us/${zipCode}`);
      
      if (!response.ok) {
        return res.status(404).json({ error: "ZIP code not found" });
      }

      const data = await response.json();
      
      // Extract coordinates from the first place
      if (data.places && data.places.length > 0) {
        const place = data.places[0];
        res.json({
          zipCode: data['post code'],
          city: place['place name'],
          state: place['state abbreviation'],
          latitude: parseFloat(place.latitude),
          longitude: parseFloat(place.longitude)
        });
      } else {
        res.status(404).json({ error: "Location data not available for this ZIP code" });
      }
    } catch (error) {
      console.error("Geocoding error:", error);
      res.status(500).json({ error: "Failed to geocode ZIP code" });
    }
  });

  // Reverse geocoding endpoint - convert coordinates to ZIP code
  app.get("/api/geocode/reverse", async (req: Request, res: Response) => {
    try {
      const { lat, lng } = req.query;
      
      if (!lat || !lng) {
        return res.status(400).json({ error: "Missing latitude or longitude" });
      }

      const latitude = parseFloat(lat as string);
      const longitude = parseFloat(lng as string);

      if (isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({ error: "Invalid latitude or longitude" });
      }

      // Use OpenStreetMap Nominatim API for reverse geocoding (free, no API key required)
      try {
        const nominatimResponse = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1&zoom=18`,
          {
            headers: {
              'User-Agent': 'SearchShop-Vehicle-Marketplace/1.0',
              'Accept': 'application/json'
            }
          }
        );
        
        if (nominatimResponse.ok) {
          const data = await nominatimResponse.json();
          const address = data.address || {};
          const zipCode = address.postcode;
          
          if (zipCode && /^\d{5}(-\d{4})?$/.test(zipCode)) {
            // Extract just the 5-digit part
            const zip5 = zipCode.substring(0, 5);
            return res.json({
              zipCode: zip5,
              city: address.city || address.town || address.village || address.hamlet || null,
              state: address.state || null,
              latitude: latitude,
              longitude: longitude
            });
          }
        }
      } catch (nominatimError) {
        console.error("Nominatim API error:", nominatimError);
        // Fall through to dealer-based fallback
      }

      // Fallback: find dealers near this location and use their ZIP
      const { dealers } = await storage.getDealers("active");
      
      if (dealers && dealers.length > 0) {
        let closestDealer = null;
        let minDistance = Infinity;
        
        for (const dealer of dealers) {
          if (dealer.latitude && dealer.longitude) {
            const distance = calculateDistance(
              latitude,
              longitude,
              parseFloat(dealer.latitude),
              parseFloat(dealer.longitude)
            );
            
            if (distance < minDistance) {
              minDistance = distance;
              closestDealer = dealer;
            }
          }
        }
        
        if (closestDealer && minDistance < 100) { // Within 100 miles
          return res.json({
            zipCode: closestDealer.zipcode,
            city: closestDealer.city,
            state: closestDealer.state,
            latitude: latitude,
            longitude: longitude
          });
        }
      }
      
      res.status(404).json({ error: "Could not determine ZIP code from location" });
    } catch (error) {
      console.error("Reverse geocoding error:", error);
      res.status(500).json({ error: "Failed to reverse geocode coordinates" });
    }
  });

  // Authentication Routes
  app.post("/api/auth/signup", async (req: Request, res: Response) => {
    try {
      // Only accept username, email, and password - prevent privilege escalation
      const signupSchema = z.object({
        username: z.string().min(3),
        email: z.string().email(),
        password: z.string().min(8),
      });
      
      const validatedData = signupSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(validatedData.email);
      if (existingUser) {
        return res.status(400).json({ error: "User with this email already exists" });
      }

      const existingUsername = await storage.getUserByUsername(validatedData.username);
      if (existingUsername) {
        return res.status(400).json({ error: "Username already taken" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(validatedData.password, SALT_ROUNDS);

      // Create user - always as consumer role, no dealerId
      const user = await storage.createUser({
        username: validatedData.username,
        email: validatedData.email,
        password: hashedPassword,
        role: "consumer", // Always default to consumer
        dealerId: null,
      });

      // Set session
      req.session.userId = user.id;
      req.session.role = user.role;

      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.status(201).json({ user: userWithoutPassword });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Signup error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: "Username and password are required" });
      }

      // Find user by username OR email (check if input looks like email)
      let user;
      if (username.includes('@')) {
        // Input looks like email
        user = await storage.getUserByEmail(username);
      } else {
        // Input looks like username
        user = await storage.getUserByUsername(username);
      }

      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // OAuth users don't have passwords - they must use OAuth login
      if (!user.password) {
        return res.status(401).json({ error: "Please use social login (Google or Apple) for this account" });
      }

      // Check password
      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Update last login timestamp
      await db
        .update(users)
        .set({ lastLoginAt: new Date() })
        .where(eq(users.id, user.id));

      // Set session
      req.session.userId = user.id;
      req.session.role = user.role;

      // Return user without password
      const { password: _, ...userWithoutPassword } = user;
      res.json({ user: userWithoutPassword });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err: any) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ error: "Failed to logout" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password: _, ...userWithoutPassword} = user;
      res.json({ user: userWithoutPassword });
    } catch (error) {
      console.error("Me endpoint error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get current user's RBAC permissions
  app.get("/api/auth/permissions", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { getUserPermissions } = await import("./auth-rbac.js");
      const permissions = await getUserPermissions(req.session.userId);

      res.json({
        roleName: permissions.roleName,
        roleDisplayName: permissions.roleDisplayName,
        modules: permissions.modules,
      });
    } catch (error) {
      console.error("Permissions endpoint error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Zipcode Management Routes
  
  // Get saved zipcode (checks user profile if logged in, then IP mapping)
  app.get("/api/zipcode", async (req: Request, res: Response) => {
    try {
      let zipcode = null;
      
      // If user is logged in, check their profile first
      if (req.session.userId) {
        const user = await storage.getUser(req.session.userId);
        if (user?.zipcode) {
          zipcode = user.zipcode;
        }
      }
      
      // If no user zipcode, check IP mapping
      if (!zipcode) {
        const ipAddress = req.ip || req.headers['x-forwarded-for'] as string || req.socket.remoteAddress;
        if (ipAddress) {
          const ipMapping = await storage.getIpZipcode(ipAddress);
          if (ipMapping) {
            zipcode = ipMapping.zipcode;
          }
        }
      }
      
      res.json({ zipcode });
    } catch (error) {
      console.error("Get zipcode error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Save zipcode (updates user profile if logged in, always updates IP mapping)
  app.post("/api/zipcode", async (req: Request, res: Response) => {
    try {
      const { zipcode } = req.body;
      
      if (!zipcode || typeof zipcode !== 'string') {
        return res.status(400).json({ error: "Valid zipcode required" });
      }
      
      // If user is logged in, update their profile
      if (req.session.userId) {
        await storage.updateUserZipcode(req.session.userId, zipcode);
      }
      
      // Always update IP mapping
      const ipAddress = req.ip || req.headers['x-forwarded-for'] as string || req.socket.remoteAddress;
      if (ipAddress) {
        await storage.saveIpZipcode(ipAddress, zipcode);
      }
      
      res.json({ message: "Zipcode saved successfully", zipcode });
    } catch (error) {
      console.error("Save zipcode error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // AI Support Chatbot endpoint
  app.post("/api/support/chat", async (req: Request, res: Response) => {
    try {
      const { message, conversationHistory } = req.body;
      
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: "Message is required" });
      }
      
      const { generateSupportResponse, getQuickResponse } = await import('./support-chatbot');
      
      // Check for quick responses first (faster than AI)
      const quickResponse = getQuickResponse(message);
      if (quickResponse) {
        return res.json({ response: quickResponse });
      }
      
      // Generate AI response
      const response = await generateSupportResponse(message, conversationHistory || []);
      
      res.json({ response });
    } catch (error) {
      console.error("[Support Chat] Error:", error);
      res.status(500).json({ 
        error: "Failed to generate response",
        response: "I'm sorry, I'm having trouble right now. Please try again in a moment or contact us through our Contact page."
      });
    }
  });
  
  // Auto-detect location from IP address
  app.get("/api/location/detect", async (req: Request, res: Response) => {
    try {
      const ipAddress = req.ip || req.headers['x-forwarded-for'] as string || req.socket.remoteAddress;
      
      // Check cache first (24 hour TTL to protect against rate limits)
      const cached = cacheService.getIpGeolocation(ipAddress || 'unknown');
      if (cached) {
        console.log('[CACHE HIT] IP geolocation:', ipAddress);
        return res.json(cached);
      }
      
      // Use ipapi.co free service (no API key required for basic usage)
      // Rate limit: 1,000 requests per day on free tier
      const { monitoredAPICall, EXTERNAL_SERVICES, incrementRateLimitUsage } = await import('./api-health-monitor');
      
      const result = await monitoredAPICall(
        EXTERNAL_SERVICES.IP_GEOLOCATION,
        'ipapi.co',
        async () => {
          const response = await fetch(`https://ipapi.co/${ipAddress}/json/`);
          
          // Track rate limit usage (1000/day limit)
          incrementRateLimitUsage(EXTERNAL_SERVICES.IP_GEOLOCATION);
          
          if (!response.ok) {
            throw new Error(`API returned ${response.status}`);
          }
          
          const data = await response.json();
          
          return {
            city: data.city || null,
            region: data.region || null,
            postal: data.postal || null,
            country: data.country_name || null,
            regionCode: data.region_code || null
          };
        }
      );
      
      // Cache the result for 24 hours
      if (ipAddress) {
        cacheService.setIpGeolocation(ipAddress, result);
      }
      
      res.json(result);
    } catch (error) {
      console.error("IP geolocation error:", error);
      const emptyResult = { city: null, region: null, postal: null, country: null };
      res.json(emptyResult);
    }
  });

  // User Dashboard Routes (requires authentication)
  
  // Get user's saved vehicles with full vehicle details
  app.get("/api/user/saved-vehicles", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedVehicles = await storage.getSavedVehiclesByUserId(req.session.userId!);
      res.json({ savedVehicles });
    } catch (error) {
      console.error("Get saved vehicles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Save a vehicle (bookmark)
  app.post("/api/user/saved-vehicles", requireAuth, async (req: Request, res: Response) => {
    try {
      const validatedData = insertSavedVehicleSchema.parse({
        ...req.body,
        userId: req.session.userId
      });
      
      const savedVehicle = await storage.createSavedVehicle(validatedData);
      
      // Increment vehicle saves count
      await storage.incrementVehicleSaves(validatedData.vehicleId);
      
      res.json({ savedVehicle });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Save vehicle error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Unsave a vehicle
  app.delete("/api/user/saved-vehicles/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedVehicle = await storage.getSavedVehicle(req.params.id);
      
      if (!savedVehicle) {
        return res.status(404).json({ error: "Saved vehicle not found" });
      }
      
      if (savedVehicle.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      await storage.deleteSavedVehicle(req.params.id);
      
      // Decrement vehicle saves count
      await storage.decrementVehicleSaves(savedVehicle.vehicleId);
      
      res.json({ message: "Vehicle unsaved successfully" });
    } catch (error) {
      console.error("Unsave vehicle error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Check if a vehicle is saved by user
  app.get("/api/user/saved-vehicles/check/:vehicleId", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedVehicle = await storage.getSavedVehicleByUserAndVehicle(req.session.userId!, req.params.vehicleId);
      res.json({ isSaved: !!savedVehicle, savedVehicle });
    } catch (error) {
      console.error("Check saved vehicle error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get count of saved vehicles for user
  app.get("/api/saved-vehicles/count", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedVehicles = await storage.getSavedVehiclesByUserId(req.session.userId!);
      res.json({ count: savedVehicles.length });
    } catch (error) {
      console.error("Get saved vehicles count error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Batch sync saved vehicles from localStorage (for login/signup sync)
  app.post("/api/user/saved-vehicles/sync", requireAuth, async (req: Request, res: Response) => {
    try {
      const { vehicleIds } = req.body;
      
      if (!Array.isArray(vehicleIds)) {
        return res.status(400).json({ error: "vehicleIds must be an array" });
      }

      const results = {
        synced: 0,
        skipped: 0,
        errors: 0
      };

      for (const vehicleId of vehicleIds) {
        try {
          // Check if already saved to avoid duplicates
          const existing = await storage.getSavedVehicleByUserAndVehicle(req.session.userId!, vehicleId);
          
          if (existing) {
            results.skipped++;
            continue;
          }

          // Create saved vehicle entry
          await storage.createSavedVehicle({
            userId: req.session.userId!,
            vehicleId
          });

          // Increment vehicle saves count
          await storage.incrementVehicleSaves(vehicleId);
          results.synced++;
        } catch (error) {
          console.error(`Error syncing vehicle ${vehicleId}:`, error);
          results.errors++;
        }
      }

      res.json({ 
        message: "Sync completed",
        results
      });
    } catch (error) {
      console.error("Batch sync error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // =====================================================
  // BUILDBOARD - USER BOARDS API
  // =====================================================

  // Get all user's boards with preview data
  app.get("/api/user/boards", requireAuth, async (req: Request, res: Response) => {
    try {
      const boards = await storage.getUserBoardsByUserId(req.session.userId!);
      
      // Fetch preview data for all boards in parallel
      const boardsWithPreviews = await Promise.all(
        boards.map(async (board) => {
          const items = await storage.getBoardItemsByBoardId(board.id);
          const previewImages = items
            .slice(0, 4)
            .map(item => item.vehicle.imageUrls?.[0])
            .filter(Boolean);
          const dominantVertical = items.length > 0
            ? items.reduce((acc, item) => {
                const v = item.vehicle.vertical || 'rv';
                acc[v] = (acc[v] || 0) + 1;
                return acc;
              }, {} as Record<string, number>)
            : {};
          const topVertical = Object.entries(dominantVertical).sort((a, b) => b[1] - a[1])[0]?.[0] || 'rv';
          
          return {
            ...board,
            itemCount: items.length,
            previewImages,
            dominantVertical: topVertical
          };
        })
      );
      
      res.json({ boards: boardsWithPreviews });
    } catch (error) {
      console.error("Get boards error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get or create default board (Favorites)
  app.get("/api/user/boards/default", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getOrCreateDefaultBoard(req.session.userId!);
      res.json({ board });
    } catch (error) {
      console.error("Get default board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create a new board
  app.post("/api/user/boards", requireAuth, async (req: Request, res: Response) => {
    try {
      const { name, description, visibility } = req.body;
      
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ error: "Board name is required" });
      }

      // Generate slug from name
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      
      // Check if slug already exists for this user
      const existing = await storage.getUserBoardBySlug(req.session.userId!, slug);
      const finalSlug = existing ? `${slug}-${Date.now()}` : slug;

      const board = await storage.createUserBoard({
        userId: req.session.userId!,
        name: name.trim(),
        slug: finalSlug,
        description: description || null,
        visibility: visibility || 'private',
        isDefault: false,
        sortOrder: 0
      });

      res.json({ board });
    } catch (error) {
      console.error("Create board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get a specific board with items
  app.get("/api/user/boards/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getUserBoard(req.params.id);
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Only owner can view private boards
      if (board.visibility === 'private' && board.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const items = await storage.getBoardItemsByBoardId(board.id);
      
      res.json({ board, items });
    } catch (error) {
      console.error("Get board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update a board
  app.patch("/api/user/boards/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getUserBoard(req.params.id);
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      if (board.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const { name, description, visibility, coverImageUrl } = req.body;
      
      const updated = await storage.updateUserBoard(req.params.id, {
        name: name || board.name,
        description: description !== undefined ? description : board.description,
        visibility: visibility || board.visibility,
        coverImageUrl: coverImageUrl !== undefined ? coverImageUrl : board.coverImageUrl
      });

      res.json({ board: updated });
    } catch (error) {
      console.error("Update board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a board
  app.delete("/api/user/boards/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getUserBoard(req.params.id);
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      if (board.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      if (board.isDefault) {
        return res.status(400).json({ error: "Cannot delete default board" });
      }

      await storage.deleteUserBoard(req.params.id);
      res.json({ message: "Board deleted successfully" });
    } catch (error) {
      console.error("Delete board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // =====================================================
  // BUILDBOARD - BOARD ITEMS API
  // =====================================================

  // Add vehicle to a board
  app.post("/api/user/boards/:boardId/items", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getUserBoard(req.params.boardId);
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      if (board.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const { vehicleId, notes } = req.body;

      if (!vehicleId) {
        return res.status(400).json({ error: "vehicleId is required" });
      }

      // Check if already on board
      const existing = await storage.getBoardItemByBoardAndVehicle(req.params.boardId, vehicleId);
      if (existing) {
        return res.status(400).json({ error: "Vehicle already on this board" });
      }

      const item = await storage.createBoardItem({
        boardId: req.params.boardId,
        vehicleId,
        notes: notes || null,
        position: 0
      });

      // Auto-set cover image from first vehicle if board has no cover
      if (!board.coverImageUrl) {
        const vehicle = await storage.getVehicle(vehicleId);
        if (vehicle?.images?.[0]) {
          await storage.updateUserBoard(req.params.boardId, { 
            coverImageUrl: vehicle.images[0] 
          });
        }
      }

      res.json({ item });
    } catch (error) {
      console.error("Add item to board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Quick save to default board (for heart button on vehicle cards)
  app.post("/api/user/boards/quick-save", requireAuth, async (req: Request, res: Response) => {
    try {
      const { vehicleId } = req.body;

      if (!vehicleId) {
        return res.status(400).json({ error: "vehicleId is required" });
      }

      // Get or create default board
      const defaultBoard = await storage.getOrCreateDefaultBoard(req.session.userId!);

      // Check if already on board
      const existing = await storage.getBoardItemByBoardAndVehicle(defaultBoard.id, vehicleId);
      if (existing) {
        // Already saved - remove it (toggle behavior)
        await storage.deleteBoardItem(existing.id);
        await storage.decrementVehicleSaves(vehicleId);
        return res.json({ saved: false, message: "Vehicle removed from favorites" });
      }

      // Add to default board
      await storage.createBoardItem({
        boardId: defaultBoard.id,
        vehicleId,
        notes: null,
        position: 0
      });

      // Auto-set cover image from first vehicle if board has no cover
      if (!defaultBoard.coverImageUrl) {
        const vehicle = await storage.getVehicle(vehicleId);
        if (vehicle?.images?.[0]) {
          await storage.updateUserBoard(defaultBoard.id, { 
            coverImageUrl: vehicle.images[0] 
          });
        }
      }

      await storage.incrementVehicleSaves(vehicleId);

      res.json({ saved: true, boardId: defaultBoard.id, message: "Vehicle saved to favorites" });
    } catch (error) {
      console.error("Quick save error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Check if vehicle is saved to any board
  app.get("/api/user/boards/check/:vehicleId", requireAuth, async (req: Request, res: Response) => {
    try {
      const boards = await storage.getUserBoardsByUserId(req.session.userId!);
      const boardsWithVehicle: string[] = [];

      for (const board of boards) {
        const item = await storage.getBoardItemByBoardAndVehicle(board.id, req.params.vehicleId);
        if (item) {
          boardsWithVehicle.push(board.id);
        }
      }

      res.json({ 
        isSaved: boardsWithVehicle.length > 0, 
        boards: boardsWithVehicle 
      });
    } catch (error) {
      console.error("Check vehicle saved error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Remove item from board
  app.delete("/api/user/boards/:boardId/items/:itemId", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getUserBoard(req.params.boardId);
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      if (board.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const item = await storage.getBoardItem(req.params.itemId);
      if (!item || item.boardId !== req.params.boardId) {
        return res.status(404).json({ error: "Item not found" });
      }

      await storage.deleteBoardItem(req.params.itemId);
      await storage.decrementVehicleSaves(item.vehicleId);

      res.json({ message: "Item removed from board" });
    } catch (error) {
      console.error("Remove item from board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Move item to different board
  app.post("/api/user/boards/:boardId/items/:itemId/move", requireAuth, async (req: Request, res: Response) => {
    try {
      const { newBoardId } = req.body;
      
      const board = await storage.getUserBoard(req.params.boardId);
      const newBoard = await storage.getUserBoard(newBoardId);
      
      if (!board || !newBoard) {
        return res.status(404).json({ error: "Board not found" });
      }

      if (board.userId !== req.session.userId || newBoard.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.moveBoardItemToBoard(req.params.itemId, newBoardId);

      res.json({ message: "Item moved successfully" });
    } catch (error) {
      console.error("Move item error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Reorder board items
  app.post("/api/user/boards/:boardId/reorder", requireAuth, async (req: Request, res: Response) => {
    try {
      const { itemIds } = req.body;
      
      if (!Array.isArray(itemIds)) {
        return res.status(400).json({ error: "itemIds must be an array" });
      }

      const board = await storage.getUserBoard(req.params.boardId);
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      if (board.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.reorderBoardItems(req.params.boardId, itemIds);

      res.json({ message: "Items reordered successfully" });
    } catch (error) {
      console.error("Reorder items error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // =====================================================
  // BUILDBOARD - PUBLIC PROFILES & DISCOVERY API
  // =====================================================

  // Get public profile by slug
  app.get("/api/profiles/:slug", async (req: Request, res: Response) => {
    try {
      const user = await storage.getUserByProfileSlug(req.params.slug);
      
      if (!user || !user.isPublicProfile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      const boards = await storage.getPublicBoardsByUserId(user.id);
      
      // Get item counts for each board
      const boardsWithCounts = await Promise.all(boards.map(async (board) => {
        const items = await storage.getBoardItemsByBoardId(board.id);
        return { ...board, itemCount: items.length };
      }));

      res.json({ 
        profile: {
          id: user.id,
          displayName: user.displayName || user.username,
          profileSlug: user.profileSlug,
          bio: user.bio,
          profileImageUrl: user.profileImageUrl,
          websiteUrl: user.websiteUrl,
          instagramHandle: user.instagramHandle,
          youtubeHandle: user.youtubeHandle,
          tiktokHandle: user.tiktokHandle,
          followerCount: user.followerCount,
          followingCount: user.followingCount
        },
        boards: boardsWithCounts 
      });
    } catch (error) {
      console.error("Get profile error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get public board by user slug and board slug
  app.get("/api/profiles/:userSlug/boards/:boardSlug", async (req: Request, res: Response) => {
    try {
      const user = await storage.getUserByProfileSlug(req.params.userSlug);
      
      if (!user || !user.isPublicProfile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      const board = await storage.getUserBoardBySlug(user.id, req.params.boardSlug);
      
      if (!board || board.visibility !== 'public') {
        return res.status(404).json({ error: "Board not found" });
      }

      // Increment view count
      await storage.incrementBoardViewCount(board.id);

      const items = await storage.getBoardItemsByBoardId(board.id);
      
      res.json({ 
        board,
        items,
        profile: {
          displayName: user.displayName || user.username,
          profileSlug: user.profileSlug,
          profileImageUrl: user.profileImageUrl
        }
      });
    } catch (error) {
      console.error("Get public board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update user profile settings
  app.patch("/api/user/profile", requireAuth, async (req: Request, res: Response) => {
    try {
      const { displayName, bio, profileSlug, isPublicProfile, websiteUrl, instagramHandle, youtubeHandle, tiktokHandle } = req.body;

      // Validate profile slug if provided
      if (profileSlug) {
        const cleanSlug = profileSlug.toLowerCase().replace(/[^a-z0-9-]/g, '');
        if (cleanSlug.length < 3) {
          return res.status(400).json({ error: "Profile slug must be at least 3 characters" });
        }
        
        // Check if slug is already taken
        const existing = await storage.getUserByProfileSlug(cleanSlug);
        if (existing && existing.id !== req.session.userId) {
          return res.status(400).json({ error: "This profile URL is already taken" });
        }
      }

      const updated = await storage.updateUserProfile(req.session.userId!, {
        displayName,
        bio,
        profileSlug: profileSlug?.toLowerCase().replace(/[^a-z0-9-]/g, ''),
        isPublicProfile,
        websiteUrl,
        instagramHandle,
        youtubeHandle,
        tiktokHandle
      });

      res.json({ profile: updated });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Discover public boards
  app.get("/api/discover/boards", async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const boards = await storage.getDiscoverBoards(limit);
      res.json({ boards });
    } catch (error) {
      console.error("Discover boards error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Discover public profiles
  app.get("/api/discover/profiles", async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const profiles = await storage.getPublicProfiles(limit);
      
      res.json({ 
        profiles: profiles.map(u => ({
          id: u.id,
          displayName: u.displayName || u.username,
          profileSlug: u.profileSlug,
          bio: u.bio,
          profileImageUrl: u.profileImageUrl,
          followerCount: u.followerCount
        }))
      });
    } catch (error) {
      console.error("Discover profiles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // =====================================================
  // BUILDBOARD - SOCIAL FEATURES API
  // =====================================================

  // Like a board
  app.post("/api/boards/:boardId/like", requireAuth, async (req: Request, res: Response) => {
    try {
      const board = await storage.getUserBoard(req.params.boardId);
      
      if (!board || board.visibility !== 'public') {
        return res.status(404).json({ error: "Board not found" });
      }

      const existing = await storage.getBoardLike(req.params.boardId, req.session.userId!);
      if (existing) {
        await storage.deleteBoardLike(req.params.boardId, req.session.userId!);
        return res.json({ liked: false });
      }

      await storage.createBoardLike(req.params.boardId, req.session.userId!);
      res.json({ liked: true });
    } catch (error) {
      console.error("Like board error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Follow a user
  app.post("/api/users/:userId/follow", requireAuth, async (req: Request, res: Response) => {
    try {
      if (req.params.userId === req.session.userId) {
        return res.status(400).json({ error: "Cannot follow yourself" });
      }

      const user = await storage.getUser(req.params.userId);
      if (!user || !user.isPublicProfile) {
        return res.status(404).json({ error: "User not found" });
      }

      const existing = await storage.getUserFollower(req.session.userId!, req.params.userId);
      if (existing) {
        await storage.deleteUserFollow(req.session.userId!, req.params.userId);
        return res.json({ following: false });
      }

      await storage.createUserFollow(req.session.userId!, req.params.userId);
      res.json({ following: true });
    } catch (error) {
      console.error("Follow user error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get user's followers
  app.get("/api/user/followers", requireAuth, async (req: Request, res: Response) => {
    try {
      const followers = await storage.getFollowersByUserId(req.session.userId!);
      res.json({ followers });
    } catch (error) {
      console.error("Get followers error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get who user is following
  app.get("/api/user/following", requireAuth, async (req: Request, res: Response) => {
    try {
      const following = await storage.getFollowingByUserId(req.session.userId!);
      res.json({ following });
    } catch (error) {
      console.error("Get following error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Check if following a user
  app.get("/api/users/:userId/following", requireAuth, async (req: Request, res: Response) => {
    try {
      const existing = await storage.getUserFollower(req.session.userId!, req.params.userId);
      res.json({ isFollowing: !!existing });
    } catch (error) {
      console.error("Check following error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get public profile by username
  app.get("/api/profile/:username", async (req: Request, res: Response) => {
    try {
      const user = await storage.getUserByUsername(req.params.username);
      if (!user || !user.isPublicProfile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      // Get user's public boards
      const boards = await storage.getUserBoardsByUserId(user.id.toString());
      const publicBoards = boards.filter((b: any) => b.visibility === "public");

      // Check if current user is following
      let isFollowing = false;
      if (req.session?.userId) {
        const following = await storage.getUserFollower(req.session.userId, user.id.toString());
        isFollowing = !!following;
      }

      res.json({
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          bio: user.bio,
          isPublicProfile: user.isPublicProfile,
          followerCount: user.followerCount || 0,
          followingCount: user.followingCount || 0,
          boardCount: publicBoards.length,
          createdAt: user.createdAt,
        },
        boards: publicBoards,
        isFollowing,
      });
    } catch (error) {
      console.error("Get public profile error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get user's saved searches
  app.get("/api/user/saved-searches", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedSearches = await storage.getSavedSearchesByUserId(req.session.userId!);
      res.json({ savedSearches });
    } catch (error) {
      console.error("Get saved searches error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Save a search
  app.post("/api/user/saved-searches", requireAuth, async (req: Request, res: Response) => {
    try {
      const validatedData = insertSavedSearchSchema.parse({
        ...req.body,
        userId: req.session.userId
      });
      
      const savedSearch = await storage.createSavedSearch(validatedData);
      res.json({ savedSearch });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Save search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update a saved search
  app.patch("/api/user/saved-searches/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedSearch = await storage.getSavedSearch(req.params.id);
      
      if (!savedSearch) {
        return res.status(404).json({ error: "Saved search not found" });
      }
      
      if (savedSearch.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const updated = await storage.updateSavedSearch(req.params.id, req.body);
      res.json({ savedSearch: updated });
    } catch (error) {
      console.error("Update saved search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a saved search
  app.delete("/api/user/saved-searches/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const savedSearch = await storage.getSavedSearch(req.params.id);
      
      if (!savedSearch) {
        return res.status(404).json({ error: "Saved search not found" });
      }
      
      if (savedSearch.userId !== req.session.userId) {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      await storage.deleteSavedSearch(req.params.id);
      res.json({ message: "Saved search deleted successfully" });
    } catch (error) {
      console.error("Delete saved search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get user's leads
  app.get("/api/user/leads", requireAuth, async (req: Request, res: Response) => {
    try {
      const leads = await storage.getLeadsByUserId(req.session.userId!);
      res.json({ leads });
    } catch (error) {
      console.error("Get user leads error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Track viewing history
  app.post("/api/user/viewing-history", requireAuth, async (req: Request, res: Response) => {
    try {
      const validatedData = insertViewingHistorySchema.parse({
        ...req.body,
        userId: req.session.userId
      });
      
      // Only track if the user hasn't viewed this vehicle in the last hour (avoid duplicates)
      const recentView = await storage.getRecentViewingHistory(validatedData.userId, validatedData.vehicleId, 60);
      
      if (!recentView) {
        await storage.createViewingHistory(validatedData);
        
        // Increment vehicle views count
        await storage.incrementVehicleViews(validatedData.vehicleId);
      }
      
      res.json({ message: "View tracked" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Track viewing history error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get user's viewing history
  app.get("/api/user/viewing-history", requireAuth, async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const viewingHistory = await storage.getViewingHistoryByUserId(req.session.userId!, limit);
      res.json({ viewingHistory });
    } catch (error) {
      console.error("Get viewing history error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update user profile
  app.patch("/api/user/profile", requireAuth, async (req: Request, res: Response) => {
    try {
      const allowedUpdates = z.object({
        username: z.string().min(1).optional(),
        email: z.string().email().optional(),
        preferredSearchDistance: z.string().optional(),
      });
      
      const validatedData = allowedUpdates.parse(req.body);
      
      const updatedUser = await storage.updateUser(req.session.userId!, validatedData);
      const { password: _, ...userWithoutPassword } = updatedUser;
      
      res.json({ user: userWithoutPassword });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Update profile error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Dealer Routes
  app.get("/api/dealers", async (req: Request, res: Response) => {
    try {
      const statusFilter = req.query.status as string | undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const offset = req.query.offset ? parseInt(req.query.offset as string) : undefined;
      const search = req.query.search as string | undefined;
      const shopType = req.query.shopType as string | undefined;
      const lat = req.query.lat ? parseFloat(req.query.lat as string) : undefined;
      const lng = req.query.lng ? parseFloat(req.query.lng as string) : undefined;
      const radius = req.query.radius ? parseFloat(req.query.radius as string) : undefined;
      const withInventory = req.query.withInventory === 'true';
      const includeInventoryCount = req.query.includeInventoryCount === 'true';
      
      // For performance: only calculate inventory counts when explicitly requested
      let dealersWithInventory;
      let totalCount;
      let activeCount;
      if (includeInventoryCount) {
        dealersWithInventory = await storage.getDealersWithInventoryCounts(statusFilter, search, withInventory, shopType);
        totalCount = dealersWithInventory.length;
        activeCount = dealersWithInventory.filter(d => d.status === 'active').length;
      } else {
        // Fast path: just get dealers without inventory counts
        const result = await storage.getDealers(statusFilter, limit, offset, search, withInventory, shopType);
        dealersWithInventory = result.dealers.map(d => ({ ...d, inventoryCount: 0 }));
        totalCount = result.total; // Use the correct total from storage
        
        // Get active count separately (without pagination)
        const activeResult = await storage.getDealers('active', undefined, undefined, undefined, withInventory, shopType);
        activeCount = activeResult.total;
      }
      
      // If location-based filtering is requested
      if (lat !== undefined && lng !== undefined && radius !== undefined) {
        // Calculate distance for each dealer and filter by radius
        const dealers = dealersWithInventory
          .map(dealer => {
            if (dealer.latitude !== null && dealer.longitude !== null) {
              const dealerLat = typeof dealer.latitude === 'string' ? parseFloat(dealer.latitude) : dealer.latitude;
              const dealerLng = typeof dealer.longitude === 'string' ? parseFloat(dealer.longitude) : dealer.longitude;
              const distance = calculateDistance(lat, lng, dealerLat, dealerLng);
              return { ...dealer, distance };
            }
            return null;
          })
          .filter((dealer): dealer is NonNullable<typeof dealer> => 
            dealer !== null && dealer.distance !== undefined && dealer.distance <= radius
          )
          // Sort by inventory first (dealers with inventory first), then by distance
          .sort((a, b) => {
            const aHasInventory = a.inventoryCount > 0 ? 1 : 0;
            const bHasInventory = b.inventoryCount > 0 ? 1 : 0;
            
            if (aHasInventory !== bHasInventory) {
              return bHasInventory - aHasInventory; // Dealers with inventory first
            }
            
            return a.distance! - b.distance!; // Then by distance
          });
        
        // Apply pagination after filtering
        const total = dealers.length;
        const paginatedDealers = limit !== undefined && offset !== undefined
          ? dealers.slice(offset, offset + limit)
          : limit !== undefined
            ? dealers.slice(0, limit)
            : dealers;
        
        res.json({ dealers: paginatedDealers, total, activeCount });
      } else {
        // No location filtering - just sort by inventory count
        const dealers = dealersWithInventory.sort((a, b) => {
          const aHasInventory = a.inventoryCount > 0 ? 1 : 0;
          const bHasInventory = b.inventoryCount > 0 ? 1 : 0;
          
          if (aHasInventory !== bHasInventory) {
            return bHasInventory - aHasInventory; // Dealers with inventory first
          }
          
          return a.name.localeCompare(b.name); // Then by name alphabetically
        });
        
        // Apply pagination after sorting - but use the correct total from database
        const paginatedDealers = limit !== undefined && offset !== undefined
          ? dealers.slice(offset, offset + limit)
          : limit !== undefined
            ? dealers.slice(0, limit)
            : dealers;
        
        res.json({ dealers: paginatedDealers, total: totalCount, activeCount });
      }
    } catch (error) {
      console.error("Get dealers error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get dealer stats (counts only, no dealer records - fast!)
  app.get("/api/dealers/stats", async (req: Request, res: Response) => {
    try {
      // Execute parallel COUNT queries for maximum speed
      const [totalResult, activeResult] = await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(dealers),
        db.select({ count: sql<number>`count(*)` }).from(dealers).where(eq(dealers.status, 'active'))
      ]);
      
      const total = Number(totalResult[0]?.count || 0);
      const activeCount = Number(totalResult[0]?.count || 0);
      
      res.json({ total, activeCount });
    } catch (error) {
      console.error("Get dealer stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get vehicle inventory counts by shop type (active inventory - "In Stock" status)
  app.get("/api/vehicles/inventory-counts", async (req: Request, res: Response) => {
    try {
      // Check cache first (5 minute TTL)
      const cacheKey = 'stats:inventory-counts';
      const cached = cacheService.getStats(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] Inventory counts');
        res.set('Cache-Control', 'public, max-age=300');
        return res.json(cached);
      }
      
      // Execute single optimized COUNT query with case-insensitive matching
      // Uses GROUP BY to get all counts in one query instead of 6 separate queries
      const counts = await db.execute(sql`
        SELECT LOWER(vertical) as vertical, COUNT(*) as count 
        FROM vehicles 
        WHERE status = 'In Stock' 
          AND LOWER(vertical) IN ('rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile')
        GROUP BY LOWER(vertical)
      `);
      
      // Convert query results to object
      const countMap: Record<string, number> = {};
      for (const row of counts.rows as any[]) {
        countMap[row.vertical] = Number(row.count);
      }
      
      const result = {
        rv: countMap['rv'] || 0,
        boat: countMap['boat'] || 0,
        cycle: countMap['cycle'] || 0,
        atv: countMap['atv'] || 0,
        auto: countMap['auto'] || 0,
        snowmobile: countMap['snowmobile'] || 0,
      };
      
      // Cache for 5 minutes
      cacheService.setStats(cacheKey, result);
      
      res.set('Cache-Control', 'public, max-age=300');
      res.json(result);
    } catch (error) {
      console.error("Get vehicle inventory counts error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get platform statistics (total vehicles and dealers across all verticals)
  app.get("/api/stats/platform", async (req: Request, res: Response) => {
    try {
      // Check cache first (5 minute TTL)
      const cacheKey = 'stats:platform';
      const cached = cacheService.getStats(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] Platform stats');
        res.set('Cache-Control', 'public, max-age=300');
        return res.json(cached);
      }
      
      // Execute parallel COUNT queries for total vehicles and dealers
      const [vehicleCountResult, dealerCountResult] = await Promise.all([
        db.select({ count: sql<number>`count(*)` })
          .from(vehicles)
          .where(eq(vehicles.status, 'In Stock')),
        db.select({ count: sql<number>`count(*)` })
          .from(dealers)
          .where(eq(dealers.status, 'active'))
      ]);
      
      const result = { 
        totalVehicles: Number(vehicleCountResult[0]?.count || 0),
        totalDealers: Number(dealerCountResult[0]?.count || 0)
      };
      
      // Cache for 5 minutes
      cacheService.setStats(cacheKey, result);
      
      res.set('Cache-Control', 'public, max-age=300');
      res.json(result);
    } catch (error) {
      console.error("Get platform stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get featured dealers (for home page)
  app.get("/api/dealers/featured", async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 4;
      const vertical = req.query.vertical as string;
      
      // Check cache first (10 minute TTL)
      const cacheKey = `dealer:featured:${vertical || 'all'}:${limit}`;
      const cached = cacheService.getDealerList(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] Featured dealers:', vertical || 'all');
        return res.json(cached);
      }
      
      // Base conditions: featured and active
      const conditions = [eq(dealers.featured, true), eq(dealers.status, 'active')];
      
      // If vertical is specified, filter by shopTypes array
      // shopTypes array must contain the vertical (case-insensitive match)
      // Special handling: 'ATV' and 'Cycle' verticals also match 'Powersports' dealers
      let featuredDealers;
      if (vertical) {
        const verticalUpper = vertical.toUpperCase();
        const matchTypes = [verticalUpper];
        
        // Map frontend verticals to database shopTypes
        // 'ATV' and 'Cycle' also match 'Powersports' dealers
        if (verticalUpper === 'ATV' || verticalUpper === 'CYCLE') {
          matchTypes.push('POWERSPORTS');
        }
        
        featuredDealers = await db
          .select()
          .from(dealers)
          .where(and(...conditions))
          .then(results => 
            results.filter(dealer => 
              dealer.shopTypes && 
              dealer.shopTypes.some(type => 
                matchTypes.includes(type.toUpperCase())
              )
            ).slice(0, limit)
          );
      } else {
        featuredDealers = await db
          .select()
          .from(dealers)
          .where(and(...conditions))
          .limit(limit);
      }
      
      const result = { dealers: featuredDealers };
      
      // Cache for 10 minutes
      cacheService.setDealerList(cacheKey, result);
      
      res.json(result);
    } catch (error) {
      console.error("Get featured dealers error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/dealers/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const dealer = await storage.getDealer(id);
      
      if (!dealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }

      res.json({ dealer });
    } catch (error) {
      console.error("Get dealer error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get nearby dealers
  app.get("/api/dealers/:id/nearby", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const limit = parseInt(req.query.limit as string) || 10;
      
      // Get the current dealer
      const dealer = await storage.getDealer(id);
      if (!dealer || !dealer.latitude || !dealer.longitude) {
        return res.status(404).json({ error: "Dealer not found or missing location" });
      }

      const dealerLat = parseFloat(dealer.latitude);
      const dealerLng = parseFloat(dealer.longitude);

      // Get all active dealers
      const { dealers: allDealers } = await storage.getDealers("active");

      // Calculate distances and filter out current dealer
      let nearbyDealers = allDealers
        .filter(d => d.id !== id && d.latitude && d.longitude)
        .map(d => {
          const distance = calculateDistance(
            dealerLat,
            dealerLng,
            parseFloat(d.latitude!),
            parseFloat(d.longitude!)
          );
          return { ...d, distance };
        })
        .sort((a, b) => a.distance! - b.distance!)
        .slice(0, limit);

      res.json({ dealers: nearbyDealers });
    } catch (error) {
      console.error("Get nearby dealers error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // CRM Integration API - Dealer Inventory with Dealer Info
  // ============================================================================
  
  // API Key validation middleware for CRM access
  const validateCrmApiKey = (req: Request, res: Response, next: Function) => {
    const apiKey = req.headers['x-api-key'] || req.query.api_key;
    const validApiKey = process.env.CRM_API_KEY;
    
    // If no API key is configured, allow authenticated admin users
    if (!validApiKey) {
      if (req.session?.userId && req.session?.role === 'admin') {
        return next();
      }
      return res.status(401).json({ 
        error: "API key required. Set CRM_API_KEY environment variable or authenticate as admin." 
      });
    }
    
    if (apiKey !== validApiKey) {
      return res.status(401).json({ error: "Invalid API key" });
    }
    
    next();
  };

  // GET /api/crm/dealer-inventory - Get all dealer inventory with dealer info
  app.get("/api/crm/dealer-inventory", validateCrmApiKey, async (req: Request, res: Response) => {
    try {
      const {
        dealer_id,
        vertical,
        status = 'In Stock',
        condition,
        limit = '100',
        offset = '0',
        updated_since,
        include_sold = 'false'
      } = req.query;

      const limitNum = Math.min(parseInt(limit as string) || 100, 1000); // Max 1000 per request
      const offsetNum = parseInt(offset as string) || 0;

      // Build query conditions
      const conditions: SQL[] = [];
      
      // Filter by dealer
      if (dealer_id && typeof dealer_id === 'string') {
        conditions.push(eq(vehicles.dealerId, dealer_id));
      } else {
        // Only include vehicles that have a dealer assigned
        conditions.push(isNotNull(vehicles.dealerId));
      }
      
      // Filter by vertical
      if (vertical && typeof vertical === 'string') {
        conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
      }
      
      // Filter by status
      if (include_sold !== 'true') {
        if (status && typeof status === 'string') {
          conditions.push(eq(vehicles.status, status));
        }
      }
      
      // Filter by condition
      if (condition && typeof condition === 'string') {
        conditions.push(sql`LOWER(${vehicles.condition}) = LOWER(${condition})`);
      }
      
      // Filter by update date
      if (updated_since && typeof updated_since === 'string') {
        const sinceDate = new Date(updated_since);
        if (!isNaN(sinceDate.getTime())) {
          conditions.push(gte(vehicles.updatedAt, sinceDate));
        }
      }
      
      // Only active vehicles with valid images (marketplace-visible only)
      conditions.push(eq(vehicles.isActive, true));
      conditions.push(hasValidImages());
      
      // Only include vehicles from active dealers
      conditions.push(eq(dealers.status, 'active'));

      // Get total count for pagination (must join with dealers for status filter)
      const countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(and(...conditions));
      
      const totalCount = countResult[0]?.count || 0;

      // Get vehicles with dealer info
      const vehicleResults = await db
        .select({
          // Vehicle fields
          id: vehicles.id,
          dealerId: vehicles.dealerId,
          vertical: vehicles.vertical,
          title: vehicles.title,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          type: vehicles.type,
          condition: vehicles.condition,
          stockNumber: vehicles.stockNumber,
          vin: vehicles.vin,
          retailPrice: vehicles.retailPrice,
          advertisedPrice: vehicles.advertisedPrice,
          status: vehicles.status,
          mileage: vehicles.mileage,
          engineType: vehicles.engineType,
          fuelType: vehicles.fuelType,
          transmission: vehicles.transmission,
          exteriorColor: vehicles.exteriorColor,
          interiorColor: vehicles.interiorColor,
          length: vehicles.length,
          width: vehicles.width,
          interiorHeight: vehicles.interiorHeight,
          exteriorHeight: vehicles.exteriorHeight,
          weight: vehicles.weight,
          sleeps: vehicles.sleeps,
          floorplan: vehicles.floorplan,
          description: vehicles.description,
          features: vehicles.features,
          imageUrls: vehicles.imageUrls,
          videoLink: vehicles.videoLink,
          inventoryUrl: vehicles.inventoryUrl,
          featured: vehicles.featured,
          views: vehicles.views,
          saves: vehicles.saves,
          createdAt: vehicles.createdAt,
          updatedAt: vehicles.updatedAt,
          // Dealer fields
          dealerName: dealers.name,
          dealerStatus: dealers.status,
          dealerFeatured: dealers.featured,
          dealerIsVerified: dealers.isVerified,
          dealerDescription: dealers.description,
          dealerShopTypes: dealers.shopTypes,
          dealerWebsite: dealers.website,
          dealerLogoUrl: dealers.logoUrl,
          dealerMainEmail: dealers.mainEmail,
          dealerSalesEmail: dealers.salesEmail,
          dealerMainPhone: dealers.mainPhone,
          dealerSalesPhone: dealers.salesPhone,
          dealerAddress: dealers.address,
          dealerCity: dealers.city,
          dealerState: dealers.state,
          dealerZipcode: dealers.zipcode,
          dealerLatitude: dealers.latitude,
          dealerLongitude: dealers.longitude,
          dealerRating: dealers.rating,
          dealerReviewCount: dealers.reviewCount,
        })
        .from(vehicles)
        .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(and(...conditions))
        .orderBy(desc(vehicles.updatedAt))
        .limit(limitNum)
        .offset(offsetNum);

      // Transform to nested structure
      const inventory = vehicleResults.map(row => ({
        vehicle: {
          id: row.id,
          dealerId: row.dealerId,
          vertical: row.vertical,
          title: row.title,
          year: row.year,
          make: row.make,
          model: row.model,
          type: row.type,
          condition: row.condition,
          stockNumber: row.stockNumber,
          vin: row.vin,
          retailPrice: row.retailPrice,
          advertisedPrice: row.advertisedPrice,
          status: row.status,
          mileage: row.mileage,
          engine: {
            type: row.engineType,
            fuelType: row.fuelType,
            transmission: row.transmission,
          },
          colors: {
            exterior: row.exteriorColor,
            interior: row.interiorColor,
          },
          dimensions: {
            length: row.length,
            width: row.width,
            interiorHeight: row.interiorHeight,
            exteriorHeight: row.exteriorHeight,
            weight: row.weight,
          },
          rv: {
            sleeps: row.sleeps,
            floorplan: row.floorplan,
          },
          description: row.description,
          features: row.features,
          media: {
            images: row.imageUrls,
            videoLink: row.videoLink,
            inventoryUrl: row.inventoryUrl,
          },
          metrics: {
            featured: row.featured,
            views: row.views,
            saves: row.saves,
          },
          timestamps: {
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          },
        },
        dealer: {
          id: row.dealerId,
          name: row.dealerName,
          status: row.dealerStatus,
          featured: row.dealerFeatured,
          isVerified: row.dealerIsVerified,
          description: row.dealerDescription,
          shopTypes: row.dealerShopTypes,
          website: row.dealerWebsite,
          logoUrl: row.dealerLogoUrl,
          contact: {
            mainEmail: row.dealerMainEmail,
            salesEmail: row.dealerSalesEmail,
            mainPhone: row.dealerMainPhone,
            salesPhone: row.dealerSalesPhone,
          },
          location: {
            address: row.dealerAddress,
            city: row.dealerCity,
            state: row.dealerState,
            zipcode: row.dealerZipcode,
            latitude: row.dealerLatitude,
            longitude: row.dealerLongitude,
          },
          ratings: {
            rating: row.dealerRating,
            reviewCount: row.dealerReviewCount,
          },
        },
      }));

      res.json({
        success: true,
        pagination: {
          total: totalCount,
          limit: limitNum,
          offset: offsetNum,
          hasMore: offsetNum + limitNum < totalCount,
          nextOffset: offsetNum + limitNum < totalCount ? offsetNum + limitNum : null,
        },
        filters: {
          dealer_id: dealer_id || null,
          vertical: vertical || null,
          status: status || null,
          condition: condition || null,
          updated_since: updated_since || null,
        },
        inventory,
      });
    } catch (error) {
      console.error("CRM dealer inventory error:", error);
      res.status(500).json({ error: "Failed to fetch dealer inventory" });
    }
  });

  // GET /api/crm/dealers - Get ONLY active dealers with marketplace inventory, includes their inventory
  app.get("/api/crm/dealers", validateCrmApiKey, async (req: Request, res: Response) => {
    try {
      const { vertical, limit = '50', offset = '0', inventory_limit = '100' } = req.query;
      
      const limitNum = Math.min(parseInt(limit as string) || 50, 100);
      const offsetNum = parseInt(offset as string) || 0;
      const inventoryLimitNum = Math.min(parseInt(inventory_limit as string) || 100, 500);

      // Build marketplace-visible inventory condition for counting
      // Must match the hasValidImages() and marketplace visibility rules
      let inventoryCountCondition = sql`
        vehicles.dealer_id = dealers.id 
        AND vehicles.status = 'In Stock' 
        AND vehicles.is_active = true
        AND array_length(vehicles.image_urls, 1) >= 2
        AND NOT (
          vehicles.image_urls[1] ILIKE '%placeholder%' 
          OR vehicles.image_urls[1] ILIKE '%no-image%'
          OR vehicles.image_urls[1] ILIKE '%noimage%'
          OR vehicles.image_urls[1] ILIKE '%coming-soon%'
          OR vehicles.image_urls[1] ILIKE '%default%'
        )
      `;

      // Add vertical filter if specified
      if (vertical) {
        inventoryCountCondition = sql`${inventoryCountCondition} AND vehicles.vertical = ${vertical}`;
      }

      // Get ONLY active dealers that have marketplace inventory (count > 0)
      const dealerResults = await db
        .select({
          id: dealers.id,
          name: dealers.name,
          status: dealers.status,
          featured: dealers.featured,
          isVerified: dealers.isVerified,
          description: dealers.description,
          shopTypes: dealers.shopTypes,
          website: dealers.website,
          logoUrl: dealers.logoUrl,
          mainEmail: dealers.mainEmail,
          salesEmail: dealers.salesEmail,
          mainPhone: dealers.mainPhone,
          salesPhone: dealers.salesPhone,
          address: dealers.address,
          city: dealers.city,
          state: dealers.state,
          zipcode: dealers.zipcode,
          latitude: dealers.latitude,
          longitude: dealers.longitude,
          rating: dealers.rating,
          reviewCount: dealers.reviewCount,
          createdAt: dealers.createdAt,
          inventoryCount: sql<number>`(
            SELECT COUNT(*) FROM vehicles WHERE ${inventoryCountCondition}
          )::int`,
        })
        .from(dealers)
        .where(
          and(
            eq(dealers.status, 'active'),
            sql`(SELECT COUNT(*) FROM vehicles WHERE ${inventoryCountCondition}) > 0`
          )
        )
        .orderBy(dealers.name)
        .limit(limitNum)
        .offset(offsetNum);

      // Get total count of active dealers with inventory
      const countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(dealers)
        .where(
          and(
            eq(dealers.status, 'active'),
            sql`(SELECT COUNT(*) FROM vehicles WHERE ${inventoryCountCondition}) > 0`
          )
        );
      
      const totalCount = countResult[0]?.count || 0;

      // Build inventory conditions for fetching actual vehicles
      const baseInventoryConditions: SQL[] = [
        eq(vehicles.status, 'In Stock'),
        eq(vehicles.isActive, true),
        hasValidImages(),
      ];
      
      if (vertical) {
        baseInventoryConditions.push(eq(vehicles.vertical, vertical as string));
      }

      // Fetch inventory for each dealer
      const dealersWithInventory = await Promise.all(
        dealerResults.map(async (d) => {
          // Get this dealer's marketplace-visible inventory
          const inventoryResults = await db
            .select({
              id: vehicles.id,
              vertical: vehicles.vertical,
              title: vehicles.title,
              year: vehicles.year,
              make: vehicles.make,
              model: vehicles.model,
              type: vehicles.type,
              condition: vehicles.condition,
              stockNumber: vehicles.stockNumber,
              vin: vehicles.vin,
              retailPrice: vehicles.retailPrice,
              advertisedPrice: vehicles.advertisedPrice,
              status: vehicles.status,
              mileage: vehicles.mileage,
              engineType: vehicles.engineType,
              fuelType: vehicles.fuelType,
              transmission: vehicles.transmission,
              exteriorColor: vehicles.exteriorColor,
              interiorColor: vehicles.interiorColor,
              length: vehicles.length,
              width: vehicles.width,
              interiorHeight: vehicles.interiorHeight,
              exteriorHeight: vehicles.exteriorHeight,
              weight: vehicles.weight,
              sleeps: vehicles.sleeps,
              floorplan: vehicles.floorplan,
              description: vehicles.description,
              features: vehicles.features,
              imageUrls: vehicles.imageUrls,
              videoLink: vehicles.videoLink,
              inventoryUrl: vehicles.inventoryUrl,
              featured: vehicles.featured,
              views: vehicles.views,
              saves: vehicles.saves,
              createdAt: vehicles.createdAt,
              updatedAt: vehicles.updatedAt,
            })
            .from(vehicles)
            .where(and(eq(vehicles.dealerId, d.id), ...baseInventoryConditions))
            .orderBy(desc(vehicles.updatedAt))
            .limit(inventoryLimitNum);

          return {
            id: d.id,
            name: d.name,
            status: d.status,
            featured: d.featured,
            isVerified: d.isVerified,
            description: d.description,
            shopTypes: d.shopTypes,
            website: d.website,
            logoUrl: d.logoUrl,
            contact: {
              mainEmail: d.mainEmail,
              salesEmail: d.salesEmail,
              mainPhone: d.mainPhone,
              salesPhone: d.salesPhone,
            },
            location: {
              address: d.address,
              city: d.city,
              state: d.state,
              zipcode: d.zipcode,
              latitude: d.latitude,
              longitude: d.longitude,
            },
            ratings: {
              rating: d.rating,
              reviewCount: d.reviewCount,
            },
            inventoryCount: d.inventoryCount,
            createdAt: d.createdAt,
            inventory: inventoryResults.map(v => ({
              id: v.id,
              vertical: v.vertical,
              title: v.title,
              year: v.year,
              make: v.make,
              model: v.model,
              type: v.type,
              condition: v.condition,
              stockNumber: v.stockNumber,
              vin: v.vin,
              pricing: {
                retailPrice: v.retailPrice,
                advertisedPrice: v.advertisedPrice,
              },
              status: v.status,
              mileage: v.mileage,
              engine: {
                type: v.engineType,
                fuelType: v.fuelType,
                transmission: v.transmission,
              },
              colors: {
                exterior: v.exteriorColor,
                interior: v.interiorColor,
              },
              dimensions: {
                length: v.length,
                width: v.width,
                interiorHeight: v.interiorHeight,
                exteriorHeight: v.exteriorHeight,
                weight: v.weight,
              },
              rv: {
                sleeps: v.sleeps,
                floorplan: v.floorplan,
              },
              description: v.description,
              features: v.features,
              media: {
                images: v.imageUrls,
                videoLink: v.videoLink,
                inventoryUrl: v.inventoryUrl,
              },
              metrics: {
                featured: v.featured,
                views: v.views,
                saves: v.saves,
              },
              timestamps: {
                createdAt: v.createdAt,
                updatedAt: v.updatedAt,
              },
            })),
          };
        })
      );

      res.json({
        success: true,
        pagination: {
          total: totalCount,
          limit: limitNum,
          offset: offsetNum,
          hasMore: offsetNum + limitNum < totalCount,
        },
        inventoryLimitPerDealer: inventoryLimitNum,
        dealers: dealersWithInventory,
      });
    } catch (error) {
      console.error("CRM dealers list error:", error);
      res.status(500).json({ error: "Failed to fetch dealers" });
    }
  });

  // GET /api/crm/dealer/:dealerId/inventory - Get specific dealer's inventory
  app.get("/api/crm/dealer/:dealerId/inventory", validateCrmApiKey, async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const { status = 'In Stock', limit = '100', offset = '0' } = req.query;
      
      const limitNum = Math.min(parseInt(limit as string) || 100, 1000);
      const offsetNum = parseInt(offset as string) || 0;

      // Verify dealer exists and is active
      const dealer = await storage.getDealer(dealerId);
      if (!dealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }
      if (dealer.status !== 'active') {
        return res.status(404).json({ error: "Dealer not active" });
      }

      // Build conditions - marketplace-visible vehicles only
      const conditions: SQL[] = [
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true),
        hasValidImages(),
      ];
      
      if (status !== 'all') {
        conditions.push(eq(vehicles.status, status as string));
      }

      // Get count
      const countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(...conditions));
      
      const totalCount = countResult[0]?.count || 0;

      // Get vehicles
      const vehicleResults = await db
        .select()
        .from(vehicles)
        .where(and(...conditions))
        .orderBy(desc(vehicles.updatedAt))
        .limit(limitNum)
        .offset(offsetNum);

      res.json({
        success: true,
        dealer: {
          id: dealer.id,
          name: dealer.name,
          status: dealer.status,
          featured: dealer.featured,
          isVerified: dealer.isVerified,
          website: dealer.website,
          logoUrl: dealer.logoUrl,
          contact: {
            mainEmail: dealer.mainEmail,
            salesEmail: dealer.salesEmail,
            mainPhone: dealer.mainPhone,
            salesPhone: dealer.salesPhone,
          },
          location: {
            address: dealer.address,
            city: dealer.city,
            state: dealer.state,
            zipcode: dealer.zipcode,
            latitude: dealer.latitude,
            longitude: dealer.longitude,
          },
        },
        pagination: {
          total: totalCount,
          limit: limitNum,
          offset: offsetNum,
          hasMore: offsetNum + limitNum < totalCount,
        },
        inventory: vehicleResults,
      });
    } catch (error) {
      console.error("CRM dealer inventory error:", error);
      res.status(500).json({ error: "Failed to fetch dealer inventory" });
    }
  });

  app.post("/api/dealers", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }
      
      // Validate input using insertDealerSchema
      const validatedData = insertDealerSchema.parse(req.body);

      // Check for existing dealer with matching website
      if (validatedData.website) {
        const existingDealer = await storage.getDealerByWebsite(validatedData.website);
        if (existingDealer) {
          return res.status(409).json({ 
            error: "A dealer with this website already exists in the directory",
            existingDealer: {
              id: existingDealer.id,
              name: existingDealer.name,
              website: existingDealer.website,
              city: existingDealer.city,
              state: existingDealer.state,
              status: existingDealer.status
            }
          });
        }
      }

      const newDealer = await storage.createDealer(validatedData);
      
      // Invalidate website domain cache so new dealer can be auto-mapped
      invalidateWebsiteDomainCache();

      res.status(201).json({ dealer: newDealer });
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("Create dealer validation errors:", JSON.stringify(error.errors, null, 2));
        console.error("Request body was:", JSON.stringify(req.body, null, 2));
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create dealer error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/dealers/ai-lookup", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { dealerName, context } = req.body;
      
      if (!dealerName || typeof dealerName !== "string") {
        return res.status(400).json({ error: "Dealer name is required" });
      }

      // Step 1: AI Lookup (free)
      const result = await lookupDealerInfo(dealerName.trim(), context);
      
      // Step 2: Check if we need SerpAPI enrichment for missing fields
      const needsEnrichment = !result.reviewUrlGoogle || !result.reviewUrlYelp || 
                              !result.reviewUrlFacebook || !result.reviewUrlBbb ||
                              !result.operatingHours || !result.logoUrl;
      
      if (needsEnrichment && isSerpApiConfigured()) {
        console.log(`  Auto-enriching with SerpAPI for missing fields...`);
        const enrichment = await enrichDealerWithSerpApi(
          result.name, 
          result.city, 
          result.state,
          result.website || undefined
        );
        
        // Merge enrichment data (only fill in missing fields)
        if (!result.reviewUrlGoogle && enrichment.reviewUrlGoogle) {
          result.reviewUrlGoogle = enrichment.reviewUrlGoogle;
        }
        if (!result.reviewUrlYelp && enrichment.reviewUrlYelp) {
          result.reviewUrlYelp = enrichment.reviewUrlYelp;
        }
        if (!result.reviewUrlFacebook && enrichment.reviewUrlFacebook) {
          result.reviewUrlFacebook = enrichment.reviewUrlFacebook;
        }
        if (!result.reviewUrlBbb && enrichment.reviewUrlBbb) {
          result.reviewUrlBbb = enrichment.reviewUrlBbb;
        }
        if (!result.operatingHours && enrichment.operatingHours) {
          result.operatingHours = enrichment.operatingHours;
        }
        if (!result.logoUrl && enrichment.logoUrl) {
          result.logoUrl = enrichment.logoUrl;
        }
        
        // Add all other review sites from enrichment
        (result as any).reviewUrlTrustpilot = enrichment.reviewUrlTrustpilot;
        (result as any).reviewUrlBirdeye = enrichment.reviewUrlBirdeye;
        (result as any).reviewUrlConsumeraffairs = enrichment.reviewUrlConsumeraffairs;
        (result as any).reviewUrlYellowpages = enrichment.reviewUrlYellowpages;
        (result as any).reviewUrlFoursquare = enrichment.reviewUrlFoursquare;
        (result as any).reviewUrlAppleMaps = enrichment.reviewUrlAppleMaps;
        (result as any).reviewUrlBingMaps = enrichment.reviewUrlBingMaps;
        (result as any).reviewUrlDealerrater = enrichment.reviewUrlDealerrater;
        (result as any).reviewUrlEdmunds = enrichment.reviewUrlEdmunds;
        (result as any).reviewUrlRepairpal = enrichment.reviewUrlRepairpal;
        (result as any).reviewUrlSurecritic = enrichment.reviewUrlSurecritic;
        (result as any).reviewUrlCarfax = enrichment.reviewUrlCarfax;
        (result as any).reviewUrlKbb = enrichment.reviewUrlKbb;
        (result as any).reviewUrlAaa = enrichment.reviewUrlAaa;
        (result as any).reviewUrlRvServiceReviews = enrichment.reviewUrlRvServiceReviews;
        (result as any).reviewUrlRvRepairDirect = enrichment.reviewUrlRvRepairDirect;
        
        console.log(`  Enrichment complete. Total review sites found: ${
          [result.reviewUrlGoogle, result.reviewUrlYelp, result.reviewUrlFacebook, result.reviewUrlBbb,
           enrichment.reviewUrlTrustpilot, enrichment.reviewUrlBirdeye, enrichment.reviewUrlConsumeraffairs,
           enrichment.reviewUrlYellowpages, enrichment.reviewUrlFoursquare, enrichment.reviewUrlAppleMaps,
           enrichment.reviewUrlBingMaps, enrichment.reviewUrlDealerrater, enrichment.reviewUrlEdmunds,
           enrichment.reviewUrlRepairpal, enrichment.reviewUrlSurecritic, enrichment.reviewUrlCarfax,
           enrichment.reviewUrlKbb, enrichment.reviewUrlAaa, enrichment.reviewUrlRvServiceReviews,
           enrichment.reviewUrlRvRepairDirect].filter(Boolean).length
        }/20`);
      } else if (needsEnrichment) {
        console.log(`  SerpAPI not configured - skipping enrichment`);
      } else {
        console.log(`  AI found all required fields - skipping SerpAPI enrichment`);
      }
      
      res.json(result);
    } catch (error) {
      console.error("AI dealer lookup error:", error);
      res.status(500).json({ error: "Failed to lookup dealer information" });
    }
  });

  app.get("/api/admin/dealers/serpapi-status", requireAdmin, async (_req: Request, res: Response) => {
    res.json({ configured: isSerpApiConfigured() });
  });

  app.post("/api/admin/dealers/enrich", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { dealerName, city, state } = req.body;
      
      if (!dealerName || typeof dealerName !== "string") {
        return res.status(400).json({ error: "Dealer name is required" });
      }

      if (!isSerpApiConfigured()) {
        return res.status(400).json({ error: "SerpAPI is not configured. Please add SERPAPI_API_KEY secret." });
      }

      const result = await enrichDealerWithSerpApi(dealerName.trim(), city, state);
      res.json(result);
    } catch (error) {
      console.error("SerpAPI enrichment error:", error);
      res.status(500).json({ error: "Failed to enrich dealer information" });
    }
  });

  app.put("/api/dealers/:id", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      const { id } = req.params;
      
      // For dealer updates, validate the data that's present (partial updates allowed)
      const validatedData = req.body as Partial<InsertDealer>;

      const updatedDealer = await storage.updateDealer(id, validatedData);
      
      if (!updatedDealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }
      
      // Invalidate website domain cache in case website was updated
      invalidateWebsiteDomainCache();

      res.json({ dealer: updatedDealer });
    } catch (error) {
      console.error("Update dealer error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/dealers/:id", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      const { id } = req.params;
      
      // For dealer updates, validate the data that's present (partial updates allowed)
      const validatedData = req.body as Partial<InsertDealer>;

      const updatedDealer = await storage.updateDealer(id, validatedData);
      
      if (!updatedDealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }
      
      // Invalidate website domain cache in case website was updated
      invalidateWebsiteDomainCache();

      res.json({ dealer: updatedDealer });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Update dealer error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/dealers/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Check if dealer exists
      const dealer = await storage.getDealer(id);
      if (!dealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }
      
      // Delete dealer (CASCADE will handle related records)
      await storage.deleteDealer(id);
      
      res.json({ success: true, message: "Dealer deleted successfully" });
    } catch (error) {
      console.error("Delete dealer error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // AI-powered review discovery for dealers
  app.post("/api/dealers/:id/discover-reviews", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Check if dealer exists
      const dealer = await storage.getDealer(id);
      if (!dealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }

      // Discover review sites using AI
      const discoveredReviews = await discoverDealerReviews(id);

      res.json({ 
        success: true, 
        reviews: discoveredReviews,
        message: "Review sites discovered successfully"
      });
    } catch (error) {
      console.error("Discover reviews error:", error);
      res.status(500).json({ error: "Failed to discover review sites" });
    }
  });

  // Apply discovered review URLs to dealer
  app.post("/api/dealers/:id/apply-reviews", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { reviewUrls } = req.body;

      // Check if dealer exists
      const dealer = await storage.getDealer(id);
      if (!dealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }

      // Apply the review URLs
      await applyDiscoveredReviews(id, reviewUrls);

      res.json({ 
        success: true,
        message: "Review URLs saved successfully"
      });
    } catch (error) {
      console.error("Apply reviews error:", error);
      res.status(500).json({ error: "Failed to save review URLs" });
    }
  });

  // Aggregate dealer reviews (last 30 days)
  app.post("/api/dealers/:id/aggregate-reviews", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Check if dealer exists
      const dealer = await storage.getDealer(id);
      if (!dealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }

      // Aggregate reviews from all platforms
      const aggregatedData = await aggregateDealerReviews(id);

      res.json({
        success: true,
        data: aggregatedData,
        message: "Reviews aggregated successfully"
      });
    } catch (error) {
      console.error("Aggregate reviews error:", error);
      res.status(500).json({ error: "Failed to aggregate reviews" });
    }
  });

  // Logo upload endpoint - auth check BEFORE multer
  app.post("/api/dealers/:id/upload-logo", requireAdmin, (req: Request, res: Response, next: any) => {
    uploadLogo.single("logo")(req, res, (err: any) => {
      if (err) {
        // Handle multer errors
        if (err instanceof multer.MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ error: "File size exceeds 5MB limit" });
          }
          return res.status(400).json({ error: err.message });
        }
        // Handle custom file filter errors
        return res.status(400).json({ error: err.message || "Invalid file" });
      }
      next();
    });
  }, async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { id } = req.params;

      // Construct the URL path for the uploaded logo
      const logoUrl = `/attached_assets/dealer_logos/${req.file.filename}`;

      // Update dealer with new logo URL
      const updatedDealer = await storage.updateDealer(id, { logoUrl });
      
      if (!updatedDealer) {
        return res.status(404).json({ error: "Dealer not found" });
      }

      res.json({ 
        dealer: updatedDealer,
        logoUrl,
        message: "Logo uploaded successfully"
      });
    } catch (error: any) {
      console.error("Upload logo error:", error);
      res.status(500).json({ error: error.message || "Failed to upload logo" });
    }
  });

  // Manufacturer Routes
  // Get all manufacturers
  app.get("/api/manufacturers", async (req: Request, res: Response) => {
    try {
      const activeOnly = req.query.activeOnly === 'true';
      const manufacturers = await storage.getAllManufacturers(activeOnly);
      res.json(manufacturers);
    } catch (error: any) {
      console.error("Error fetching manufacturers:", error);
      res.status(500).json({ error: "Failed to fetch manufacturers" });
    }
  });

  // Get featured manufacturers
  app.get("/api/manufacturers/featured", async (req: Request, res: Response) => {
    try {
      const vertical = req.query.vertical as string;
      let manufacturers = await storage.getFeaturedManufacturers();
      
      // If vertical is specified, filter by shopTypes array
      // Special handling: 'ATV' and 'Cycle' verticals also match 'Powersports' manufacturers
      if (vertical) {
        const verticalUpper = vertical.toUpperCase();
        const matchTypes = [verticalUpper];
        
        // Map frontend verticals to database shopTypes
        // Note: ATV and Cycle manufacturers typically don't have 'Powersports' shopType
        // They use 'ATV' and 'Cycle' directly in the database
        // No additional mapping needed for manufacturers
        
        manufacturers = manufacturers.filter(manufacturer => 
          manufacturer.shopTypes && 
          manufacturer.shopTypes.some(type => 
            matchTypes.includes(type.toUpperCase())
          )
        );
      }
      
      // Get vehicle count for each manufacturer
      const manufacturersWithCount = await Promise.all(
        manufacturers.map(async (manufacturer) => {
          const vehicleCount = await db
            .select({ count: sql<number>`count(*)` })
            .from(vehicles)
            .where(
              and(
                eq(vehicles.make, manufacturer.name),
                eq(vehicles.isActive, true)
              )
            )
            .then(result => Number(result[0]?.count || 0));
          
          return {
            ...manufacturer,
            vehicleCount
          };
        })
      );
      
      res.json({ manufacturers: manufacturersWithCount });
    } catch (error: any) {
      console.error("Error fetching featured manufacturers:", error);
      res.status(500).json({ error: "Failed to fetch featured manufacturers" });
    }
  });

  // Get manufacturer by slug
  app.get("/api/manufacturers/slug/:slug", async (req: Request, res: Response) => {
    try {
      const { slug } = req.params;
      const manufacturer = await storage.getManufacturerBySlug(slug);
      
      if (!manufacturer) {
        return res.status(404).json({ error: "Manufacturer not found" });
      }
      
      res.json(manufacturer);
    } catch (error: any) {
      console.error("Error fetching manufacturer:", error);
      res.status(500).json({ error: "Failed to fetch manufacturer" });
    }
  });

  // Get manufacturer by ID
  app.get("/api/manufacturers/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const manufacturer = await storage.getManufacturer(id);
      
      if (!manufacturer) {
        return res.status(404).json({ error: "Manufacturer not found" });
      }
      
      res.json(manufacturer);
    } catch (error: any) {
      console.error("Error fetching manufacturer:", error);
      res.status(500).json({ error: "Failed to fetch manufacturer" });
    }
  });

  // Create manufacturer (admin only)
  app.post("/api/manufacturers", requireAdmin, async (req: Request, res: Response) => {
    try {
      const result = insertManufacturerSchema.safeParse(req.body);
      
      if (!result.success) {
        return res.status(400).json({ 
          error: "Invalid manufacturer data", 
          details: result.error.issues 
        });
      }
      
      // Auto-generate slug from name if not provided
      const data = result.data;
      if (!data.slug && data.name) {
        data.slug = data.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')  // Replace non-alphanumeric with dashes
          .replace(/^-+|-+$/g, '');      // Remove leading/trailing dashes
      }
      
      const manufacturer = await storage.createManufacturer(data);
      res.status(201).json(manufacturer);
    } catch (error: any) {
      console.error("Error creating manufacturer:", error);
      res.status(500).json({ error: "Failed to create manufacturer" });
    }
  });

  // Update manufacturer (admin only)
  app.patch("/api/manufacturers/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const manufacturer = await storage.updateManufacturer(id, req.body);
      
      if (!manufacturer) {
        return res.status(404).json({ error: "Manufacturer not found" });
      }
      
      res.json(manufacturer);
    } catch (error: any) {
      console.error("Error updating manufacturer:", error);
      res.status(500).json({ error: "Failed to update manufacturer" });
    }
  });

  // Delete manufacturer (admin only)
  app.delete("/api/manufacturers/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await storage.deleteManufacturer(id);
      res.json({ message: "Manufacturer deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting manufacturer:", error);
      res.status(500).json({ error: "Failed to delete manufacturer" });
    }
  });

  // Generate base manufacturer content (overview, history, key features, target customer)
  app.post("/api/manufacturers/:id/generate-content", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { customInstructions } = req.body;
      
      const { generateManufacturerContent } = await import("./manufacturerContentGenerator.js");
      const content = await generateManufacturerContent(id, customInstructions);
      
      res.json({ 
        success: true, 
        content,
        message: "Base content generated successfully. Review and approve to publish." 
      });
    } catch (error: any) {
      console.error("Error generating manufacturer content:", error);
      res.status(500).json({ error: error.message || "Failed to generate content" });
    }
  });

  // Generate model lineup separately (with AI-selected images)
  app.post("/api/manufacturers/:id/generate-model-lineup", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { modelYear } = req.body;
      
      if (!modelYear || typeof modelYear !== 'number') {
        return res.status(400).json({ error: "Model year is required and must be a number" });
      }
      
      const { generateManufacturerModelLineup } = await import("./manufacturerContentGenerator.js");
      const modelLineup = await generateManufacturerModelLineup(id, modelYear);
      
      res.json({ 
        success: true, 
        modelLineup,
        message: `Model lineup generated for ${modelYear} with ${modelLineup.length} models.` 
      });
    } catch (error: any) {
      console.error("Error generating model lineup:", error);
      res.status(500).json({ error: error.message || "Failed to generate model lineup" });
    }
  });

  // Regenerate image for a single model in the lineup
  app.post("/api/manufacturers/:id/regenerate-model-image", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { modelId, modelYear } = req.body;
      
      if (!modelId || typeof modelId !== 'string') {
        return res.status(400).json({ error: "Model ID is required and must be a string" });
      }
      
      if (!modelYear || typeof modelYear !== 'number') {
        return res.status(400).json({ error: "Model year is required and must be a number" });
      }
      
      const { regenerateModelImage } = await import("./manufacturerContentGenerator.js");
      const updatedModel = await regenerateModelImage(id, modelId, modelYear);
      
      if (!updatedModel) {
        return res.status(404).json({ error: "Failed to regenerate model image. Model may not have suitable images." });
      }
      
      res.json({ 
        success: true, 
        model: updatedModel,
        message: `Image regenerated for model with score ${updatedModel.imageScore}/100` 
      });
    } catch (error: any) {
      console.error("Error regenerating model image:", error);
      res.status(500).json({ error: error.message || "Failed to regenerate model image" });
    }
  });

  // Batch regenerate all model images for a manufacturer
  app.post("/api/manufacturers/:id/regenerate-all-images", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get the manufacturer
      const manufacturer = await db
        .select()
        .from(manufacturers)
        .where(eq(manufacturers.id, id))
        .limit(1);
      
      if (!manufacturer.length) {
        return res.status(404).json({ error: "Manufacturer not found" });
      }
      
      const mfr = manufacturer[0];
      
      // Parse the existing model lineup
      if (!mfr.aiGeneratedModelLineup) {
        return res.status(400).json({ error: "No model lineup found for this manufacturer" });
      }
      
      const lineup = typeof mfr.aiGeneratedModelLineup === 'string' 
        ? JSON.parse(mfr.aiGeneratedModelLineup) 
        : mfr.aiGeneratedModelLineup;
      
      if (!Array.isArray(lineup) || lineup.length === 0) {
        return res.status(400).json({ error: "Model lineup is empty" });
      }
      
      console.log(`\n🔄 Starting batch regeneration for ${mfr.name} (${lineup.length} models)\n`);
      
      // Regenerate each model
      const { regenerateModelImage } = await import("./manufacturerContentGenerator.js");
      const results = [];
      let successCount = 0;
      let failCount = 0;
      
      for (const model of lineup) {
        try {
          console.log(`\n📦 Regenerating: ${model.modelName} (Year: ${model.year})`);
          const updatedModel = await regenerateModelImage(id, model.modelId, model.year);
          
          if (updatedModel) {
            results.push({
              modelName: model.modelName,
              success: true,
              score: updatedModel.imageScore
            });
            successCount++;
          } else {
            results.push({
              modelName: model.modelName,
              success: false,
              error: "No suitable image found"
            });
            failCount++;
          }
        } catch (error: any) {
          console.error(`Error regenerating ${model.modelName}:`, error.message);
          results.push({
            modelName: model.modelName,
            success: false,
            error: error.message
          });
          failCount++;
        }
      }
      
      console.log(`\n✅ Batch regeneration complete: ${successCount} succeeded, ${failCount} failed\n`);
      
      res.json({
        success: true,
        message: `Regenerated ${successCount}/${lineup.length} model images`,
        results,
        summary: {
          total: lineup.length,
          succeeded: successCount,
          failed: failCount
        }
      });
    } catch (error: any) {
      console.error("Error in batch regeneration:", error);
      res.status(500).json({ error: error.message || "Failed to batch regenerate images" });
    }
  });

  // Update manual length for a model in the lineup
  app.post("/api/manufacturers/:id/update-model-length", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { modelId, manualLength } = req.body;
      
      if (!modelId || typeof modelId !== 'string') {
        return res.status(400).json({ error: "Model ID is required and must be a string" });
      }
      
      if (manualLength !== undefined && manualLength !== null && (typeof manualLength !== 'number' || manualLength < 0)) {
        return res.status(400).json({ error: "Manual length must be a positive number or null" });
      }
      
      // Get the manufacturer
      const manufacturer = await db
        .select()
        .from(manufacturers)
        .where(eq(manufacturers.id, id))
        .limit(1);
      
      if (!manufacturer.length) {
        return res.status(404).json({ error: "Manufacturer not found" });
      }
      
      const mfr = manufacturer[0];
      
      if (!mfr.aiGeneratedModelLineup) {
        return res.status(404).json({ error: "No model lineup found" });
      }
      
      const lineup = typeof mfr.aiGeneratedModelLineup === 'string' 
        ? JSON.parse(mfr.aiGeneratedModelLineup) 
        : mfr.aiGeneratedModelLineup;
      
      // Find and update the model
      const modelIndex = lineup.findIndex((m: any) => m.modelId === modelId);
      
      if (modelIndex === -1) {
        return res.status(404).json({ error: "Model not found in lineup" });
      }
      
      // Update the manual length
      lineup[modelIndex].manualLength = manualLength || undefined;
      
      // Save back to database
      await db
        .update(manufacturers)
        .set({
          aiGeneratedModelLineup: JSON.stringify(lineup),
          updatedAt: new Date(),
        })
        .where(eq(manufacturers.id, id));
      
      res.json({ 
        success: true, 
        message: manualLength ? `Manual length set to ${manualLength} feet` : "Manual length cleared",
        model: lineup[modelIndex]
      });
    } catch (error: any) {
      console.error("Error updating manual length:", error);
      res.status(500).json({ error: error.message || "Failed to update manual length" });
    }
  });

  // Update image scale for a model in the lineup
  app.post("/api/manufacturers/:id/update-model-scale", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { modelId, imageScale } = req.body;
      
      if (!modelId || typeof modelId !== 'string') {
        return res.status(400).json({ error: "Model ID is required and must be a string" });
      }
      
      if (typeof imageScale !== 'number' || imageScale < 0.5 || imageScale > 2.0) {
        return res.status(400).json({ error: "Image scale must be a number between 0.5 and 2.0" });
      }
      
      // Get the manufacturer
      const manufacturer = await db
        .select()
        .from(manufacturers)
        .where(eq(manufacturers.id, id))
        .limit(1);
      
      if (!manufacturer.length) {
        return res.status(404).json({ error: "Manufacturer not found" });
      }
      
      const mfr = manufacturer[0];
      
      if (!mfr.aiGeneratedModelLineup) {
        return res.status(404).json({ error: "No model lineup found" });
      }
      
      const lineup = typeof mfr.aiGeneratedModelLineup === 'string' 
        ? JSON.parse(mfr.aiGeneratedModelLineup) 
        : mfr.aiGeneratedModelLineup;
      
      // Find and update the model
      const modelIndex = lineup.findIndex((m: any) => m.modelId === modelId);
      
      if (modelIndex === -1) {
        return res.status(404).json({ error: "Model not found in lineup" });
      }
      
      // Update the image scale
      lineup[modelIndex].imageScale = imageScale;
      
      // Save back to database
      await db
        .update(manufacturers)
        .set({
          aiGeneratedModelLineup: JSON.stringify(lineup),
          updatedAt: new Date(),
        })
        .where(eq(manufacturers.id, id));
      
      res.json({ 
        success: true, 
        message: `Image scale set to ${Math.round(imageScale * 100)}%`,
        model: lineup[modelIndex]
      });
    } catch (error: any) {
      console.error("Error updating image scale:", error);
      res.status(500).json({ error: error.message || "Failed to update image scale" });
    }
  });

  // Approve AI-generated content for manufacturer (admin only)
  app.post("/api/manufacturers/:id/approve-content", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }
      
      const { approveManufacturerContent } = await import("./manufacturerContentGenerator.js");
      await approveManufacturerContent(id, userId);
      
      res.json({ success: true, message: "Content approved and published" });
    } catch (error: any) {
      console.error("Error approving manufacturer content:", error);
      res.status(500).json({ error: "Failed to approve content" });
    }
  });

  // Reject AI-generated content for manufacturer (admin only)
  app.post("/api/manufacturers/:id/reject-content", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      const { rejectManufacturerContent } = await import("./manufacturerContentGenerator.js");
      await rejectManufacturerContent(id);
      
      res.json({ success: true, message: "Content rejected" });
    } catch (error: any) {
      console.error("Error rejecting manufacturer content:", error);
      res.status(500).json({ error: "Failed to reject content" });
    }
  });

  // Helper function to fetch private seller listings with filters
  async function fetchPrivateSellerListings(filters: any, userLat?: number, userLng?: number) {
    const { 
      vehicleTypes, makes, models, condition,
      minPrice, maxPrice, minYear, maxYear,
      minMileage, maxMileage, minLength, maxLength,
      minSleeps, maxSleeps, searchQuery
    } = filters;

    const conditions: any[] = [
      eq(privateSellerListings.status, 'live')
    ];

    // Price range
    if (minPrice !== undefined) {
      conditions.push(sql`${privateSellerListings.price}::numeric >= ${minPrice}`);
    }
    if (maxPrice !== undefined) {
      conditions.push(sql`${privateSellerListings.price}::numeric <= ${maxPrice}`);
    }

    // Year range
    if (minYear !== undefined) {
      conditions.push(gte(privateSellerListings.year, minYear));
    }
    if (maxYear !== undefined) {
      conditions.push(lte(privateSellerListings.year, maxYear));
    }

    // Mileage range
    if (minMileage !== undefined) {
      conditions.push(gte(privateSellerListings.mileage, minMileage));
    }
    if (maxMileage !== undefined) {
      conditions.push(lte(privateSellerListings.mileage, maxMileage));
    }

    // Length range
    if (minLength !== undefined) {
      conditions.push(gte(privateSellerListings.length, minLength));
    }
    if (maxLength !== undefined) {
      conditions.push(lte(privateSellerListings.length, maxLength));
    }

    // Sleeps range
    if (minSleeps !== undefined) {
      conditions.push(gte(privateSellerListings.sleeps, minSleeps));
    }
    if (maxSleeps !== undefined) {
      conditions.push(lte(privateSellerListings.sleeps, maxSleeps));
    }

    // Condition filter
    if (condition && condition.length > 0) {
      conditions.push(inArray(privateSellerListings.condition, condition));
    }

    // Make filter
    if (makes && makes.length > 0) {
      conditions.push(inArray(privateSellerListings.make, makes));
    }

    // Model filter
    if (models && models.length > 0) {
      conditions.push(inArray(privateSellerListings.model, models));
    }

    // Keyword search (search in title, make, model, description)
    if (searchQuery && searchQuery.trim()) {
      const searchTerm = `%${searchQuery.trim().toLowerCase()}%`;
      conditions.push(
        or(
          sql`LOWER(${privateSellerListings.title}) LIKE ${searchTerm}`,
          sql`LOWER(${privateSellerListings.make}) LIKE ${searchTerm}`,
          sql`LOWER(${privateSellerListings.model}) LIKE ${searchTerm}`,
          sql`LOWER(${privateSellerListings.description}) LIKE ${searchTerm}`
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Fetch listings
    const listings = await db
      .select()
      .from(privateSellerListings)
      .where(whereClause);

    // Transform to match dealer vehicle structure
    const transformedListings = await Promise.all(listings.map(async (listing) => {
      // Fetch primary photo
      const photos = await db
        .select()
        .from(listingPhotos)
        .where(eq(listingPhotos.listingId, listing.id))
        .orderBy(desc(listingPhotos.isPrimary));

      const primaryPhoto = photos.find(p => p.isPrimary) || photos[0];

      // Calculate distance if coordinates provided (private listings don't have lat/lng yet)
      let distanceMiles = undefined;

      return {
        id: `private_${listing.id}`,
        stockNumber: listing.id,
        year: listing.year,
        make: listing.make,
        model: listing.model,
        price: listing.price,
        mileage: listing.mileage,
        length: listing.length,
        sleeps: listing.sleeps,
        condition: listing.condition,
        city: listing.city,
        state: listing.state,
        zipcode: listing.zipcode,
        primaryImageUrl: primaryPhoto ? primaryPhoto.imageUrl : null,
        photoCount: photos.length,
        title: listing.title,
        description: listing.description,
        vin: listing.vin,
        features: listing.features,
        status: 'In Stock',
        source: 'private_seller',
        dealerId: null,
        dealerName: 'Private Seller',
        dealerPhone: null,
        packageTier: listing.packageTier,
        distanceMiles,
        extendedAttributes: {},
        marketComparison: null
      };
    }));

    return transformedListings;
  }

  // Vehicle Routes
  app.get("/api/vehicles", async (req: Request, res: Response) => {
    try {
      const dealerId = req.query.dealerId as string | undefined;
      const feedConfigId = req.query.feedConfigId as string | undefined;
      
      if (feedConfigId) {
        // Get vehicles for specific feed
        const feedVehicles = await db
          .select()
          .from(vehicles)
          .where(eq(vehicles.feedConfigId, feedConfigId))
          .orderBy(desc(vehicles.createdAt));
        
        // Fetch extended attributes for all vehicles
        if (feedVehicles.length > 0) {
          const vehicleIds = feedVehicles.map(v => v.id);
          const extAttrs = await db
            .select({
              vehicleId: vehicleExtendedAttributes.vehicleId,
              name: attributeDefinitions.name,
              label: attributeDefinitions.label,
              value: vehicleExtendedAttributes.value,
            })
            .from(vehicleExtendedAttributes)
            .leftJoin(attributeDefinitions, eq(vehicleExtendedAttributes.attributeId, attributeDefinitions.id))
            .where(inArray(vehicleExtendedAttributes.vehicleId, vehicleIds));
          
          // Group by vehicle ID
          const extAttrsByVehicle = new Map<string, Record<string, any>>();
          for (const attr of extAttrs) {
            if (!extAttrsByVehicle.has(attr.vehicleId)) {
              extAttrsByVehicle.set(attr.vehicleId, {});
            }
            // Use "ext:name" format to match column mapping format
            extAttrsByVehicle.get(attr.vehicleId)![`ext:${attr.name}`] = attr.value;
          }
          
          // Attach to vehicles
          const vehiclesWithExtAttrs = feedVehicles.map(v => ({
            ...v,
            ...extAttrsByVehicle.get(v.id) || {}
          }));
          
          res.json({ vehicles: vehiclesWithExtAttrs, count: vehiclesWithExtAttrs.length, total: vehiclesWithExtAttrs.length });
          return;
        }
        
        res.json({ vehicles: feedVehicles, count: feedVehicles.length, total: feedVehicles.length });
        return;
      }
      
      if (dealerId) {
        // Get vehicles for specific dealer (legacy support)
        const dealerVehicles = await storage.getVehiclesByDealer(dealerId);
        res.json({ vehicles: dealerVehicles, count: dealerVehicles.length, total: dealerVehicles.length });
        return;
      }

      // Pagination
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      
      // Generate cache key based on query parameters (excluding offset for better cache hits)
      // Normalize vertical to lowercase for consistent caching
      const normalizedVertical = (req.query.vertical as string || 'rv').toLowerCase();
      const cacheKey = `vehicles:${JSON.stringify({
        vertical: normalizedVertical,
        vehicleTypes: req.query.vehicleTypes,
        makes: req.query.makes,
        models: req.query.models,
        floorplans: req.query.floorplans,
        condition: req.query.condition,
        fuelType: req.query.fuelType,
        minPrice: req.query.minPrice,
        maxPrice: req.query.maxPrice,
        minYear: req.query.minYear,
        maxYear: req.query.maxYear,
        minMileage: req.query.minMileage,
        maxMileage: req.query.maxMileage,
        minLength: req.query.minLength,
        maxLength: req.query.maxLength,
        minSleeps: req.query.minSleeps,
        maxSleeps: req.query.maxSleeps,
        transmission: req.query.transmission,
        driveTrain: req.query.driveTrain,
        exteriorColor: req.query.exteriorColor,
        oemCertified: req.query.oemCertified,
        featured: req.query.featured,
        homeDelivery: req.query.homeDelivery,
        greatDealsOnly: req.query.greatDealsOnly,
        q: req.query.q,
        sortBy: req.query.sortBy,
        zipcode: req.query.zipcode,
        distance: req.query.distance,
        limit,
        offset
      })}`;
      
      // Check cache first
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] Vehicle search');
        return res.json(cached);
      }
      
      // Parse filter parameters from query string
      const parseArray = (param: any): string[] => {
        if (!param) return [];
        if (Array.isArray(param)) return param;
        return param.split(',').filter((v: string) => v.trim());
      };
      
      const vehicleTypes = parseArray(req.query.vehicleTypes);
      const makes = parseArray(req.query.makes);
      const models = parseArray(req.query.models);
      const floorplans = parseArray(req.query.floorplans);
      const condition = parseArray(req.query.condition);
      const fuelType = parseArray(req.query.fuelType);
      
      const minPrice = req.query.minPrice ? parseInt(req.query.minPrice as string) : undefined;
      const maxPrice = req.query.maxPrice ? parseInt(req.query.maxPrice as string) : undefined;
      const minYear = req.query.minYear ? parseInt(req.query.minYear as string) : undefined;
      const maxYear = req.query.maxYear ? parseInt(req.query.maxYear as string) : undefined;
      const minMileage = req.query.minMileage ? parseInt(req.query.minMileage as string) : undefined;
      const maxMileage = req.query.maxMileage ? parseInt(req.query.maxMileage as string) : undefined;
      const minLength = req.query.minLength ? parseInt(req.query.minLength as string) : undefined;
      const maxLength = req.query.maxLength ? parseInt(req.query.maxLength as string) : undefined;
      const minSleeps = req.query.minSleeps ? parseInt(req.query.minSleeps as string) : undefined;
      const maxSleeps = req.query.maxSleeps ? parseInt(req.query.maxSleeps as string) : undefined;
      
      const transmission = req.query.transmission as string | undefined;
      const driveTrain = req.query.driveTrain as string | undefined;
      const exteriorColor = req.query.exteriorColor as string | undefined;
      const oemCertified = req.query.oemCertified === 'true';
      const featured = req.query.featured === 'true';
      const homeDelivery = req.query.homeDelivery === 'true';
      const greatDealsOnly = req.query.greatDealsOnly === 'true';
      
      // Keyword search
      const searchQuery = req.query.q as string | undefined;
      
      // Sorting
      const sortBy = req.query.sortBy as string || 'relevance';
      const zipcode = req.query.zipcode as string | undefined;
      const distance = req.query.distance as string | undefined;
      
      // Map bounds filtering (for map view)
      const northEastLat = req.query.northEastLat ? parseFloat(req.query.northEastLat as string) : undefined;
      const northEastLng = req.query.northEastLng ? parseFloat(req.query.northEastLng as string) : undefined;
      const southWestLat = req.query.southWestLat ? parseFloat(req.query.southWestLat as string) : undefined;
      const southWestLng = req.query.southWestLng ? parseFloat(req.query.southWestLng as string) : undefined;
      const hasMapBounds = northEastLat !== undefined && northEastLng !== undefined && 
                           southWestLat !== undefined && southWestLng !== undefined;
      
      // Fetch site settings from cache (refresh every minute)
      const now = Date.now();
      if (!siteSettingsCache || (now - siteSettingsCacheTime) > SITE_SETTINGS_CACHE_TTL) {
        const siteSettingsResult = await db.select().from(siteSettings).limit(1);
        siteSettingsCache = {
          showSoldVehicles: siteSettingsResult.length > 0 ? siteSettingsResult[0].showSoldVehicles : false
        };
        siteSettingsCacheTime = now;
      }
      const showSoldVehicles = siteSettingsCache.showSoldVehicles;
      
      // Build WHERE conditions
      const conditions: any[] = [];
      
      // Vertical filter (defaults to 'rv' for backward compatibility)
      // Use case-insensitive matching to handle both 'rv' and 'RV' etc.
      const vertical = req.query.vertical as string | undefined;
      if (vertical && vertical !== 'all') {
        conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
      } else if (!vertical) {
        // Default to RV vertical if no vertical specified (backward compatibility)
        conditions.push(sql`LOWER(${vehicles.vertical}) = 'rv'`);
      }
      // If vertical === 'all', don't add any vertical filter (show all verticals)
      
      // Admin filters to include inactive/pending vehicles for data quality review
      const includeInactive = req.query.includeInactive === 'true';
      const includePending = req.query.includePending === 'true';
      
      // CRITICAL: Only show vehicles with valid images (global filter)
      // Skip for admin data quality review
      if (!includeInactive && !includePending) {
        conditions.push(hasValidImages());
      }
      
      // CRITICAL: Exclude vehicles with no pricing (check both retail and advertised price)
      // Skip for admin data quality review
      // Must properly handle NULL values - COALESCE ensures NULL is treated as 0
      if (!includeInactive && !includePending) {
        conditions.push(
          or(
            sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
            sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
          )
        );
      }
      
      // CRITICAL: Require normalized type_id for each vertical (ensures type filters work)
      // RVs also require floorplan_id
      // Skip for admin data quality review
      const effectiveVertical = (vertical || 'rv').toLowerCase();
      if (!includeInactive && !includePending) {
        if (effectiveVertical === 'rv') {
          conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
          conditions.push(sql`${vehicles.rvFloorplanId} IS NOT NULL`);
        } else if (effectiveVertical === 'boat') {
          conditions.push(sql`${vehicles.boatTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'auto') {
          conditions.push(sql`${vehicles.autoTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'cycle') {
          conditions.push(sql`${vehicles.cycleTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'atv') {
          conditions.push(sql`${vehicles.atvTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'snowmobile') {
          conditions.push(sql`${vehicles.snowmobileTypeId} IS NOT NULL`);
        }
      }
      
      // Admin status filter (explicit filtering by status)
      const statusFilter = req.query.statusFilter as string | undefined;
      
      // Show in-stock vehicles and optionally sold vehicles from last 10 days
      // Skip status filter for admin when includePending is true
      if (!includePending) {
        // Admin UI explicit status filter takes priority
        if (statusFilter && statusFilter !== 'all') {
          if (statusFilter === 'in-stock') {
            conditions.push(
              or(
                eq(vehicles.status, 'In Stock'),
                isNull(vehicles.status)
              )
            );
          } else if (statusFilter === 'sold') {
            conditions.push(eq(vehicles.status, 'Sold'));
          } else if (statusFilter === 'pending') {
            conditions.push(eq(vehicles.status, 'pending'));
          }
        } else if (!statusFilter || statusFilter === 'all') {
          // Default behavior when no explicit filter (marketplace view)
          if (showSoldVehicles) {
            conditions.push(
              or(
                eq(vehicles.status, 'In Stock'),
                isNull(vehicles.status),
                and(
                  eq(vehicles.status, 'Sold'),
                  sql`${vehicles.soldDate} >= NOW() - INTERVAL '10 days'`
                )
              )
            );
          } else {
            // Only show in-stock vehicles when sold vehicles are disabled
            conditions.push(
              or(
                eq(vehicles.status, 'In Stock'),
                isNull(vehicles.status)
              )
            );
          }
        }
      }
      
      // Type filter (normalized) - use vertical-specific column
      if (vehicleTypes.length > 0) {
        if (vertical === 'rv') {
          conditions.push(inArray(vehicles.rvTypeId, vehicleTypes));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatTypeId, vehicleTypes));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoTypeId, vehicleTypes));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleTypeId, vehicleTypes));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvTypeId, vehicleTypes));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileTypeId, vehicleTypes));
        }
      }
      
      // Make filter (normalized) - use vertical-specific column
      if (makes.length > 0) {
        if (vertical === 'rv') {
          conditions.push(inArray(vehicles.rvMakeId, makes));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatMakeId, makes));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoMakeId, makes));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleMakeId, makes));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvMakeId, makes));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileMakeId, makes));
        }
      }
      
      // Model filter (normalized) - use vertical-specific column
      if (models.length > 0) {
        if (vertical === 'rv') {
          conditions.push(inArray(vehicles.rvModelId, models));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatModelId, models));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoModelId, models));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleModelId, models));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvModelId, models));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileModelId, models));
        }
      }
      
      // Floorplan filter (normalized) - only for RV
      if (floorplans.length > 0 && vertical === 'rv') {
        conditions.push(inArray(vehicles.rvFloorplanId, floorplans));
      }
      
      // Condition filter
      if (condition.length > 0) {
        conditions.push(inArray(vehicles.condition, condition));
      }
      
      // Fuel type filter
      if (fuelType.length > 0) {
        conditions.push(inArray(vehicles.fuelType, fuelType));
      }
      
      // Price range - check whichever price is available (advertised or retail)
      if (minPrice !== undefined) {
        conditions.push(sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric >= ${minPrice}`);
      }
      if (maxPrice !== undefined) {
        conditions.push(sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric <= ${maxPrice}`);
      }
      
      // Year range
      if (minYear !== undefined) {
        conditions.push(gte(vehicles.year, minYear));
      }
      if (maxYear !== undefined) {
        conditions.push(lte(vehicles.year, maxYear));
      }
      
      // Mileage range
      if (minMileage !== undefined) {
        conditions.push(gte(vehicles.mileage, minMileage));
      }
      if (maxMileage !== undefined) {
        conditions.push(lte(vehicles.mileage, maxMileage));
      }
      
      // Length range - check both vehicles.length (feet) and length_inches extended attribute (converted to feet)
      if (minLength !== undefined || maxLength !== undefined) {
        const lengthConditions: SQL[] = [];
        
        // Check vehicles.length field (in feet)
        if (minLength !== undefined && maxLength !== undefined) {
          lengthConditions.push(and(
            // @ts-expect-error - length field comparison works at runtime
            gte(vehicles.length, minLength),
            // @ts-expect-error - length field comparison works at runtime
            lte(vehicles.length, maxLength)
          )!);
        } else if (minLength !== undefined) {
          // @ts-ignore - length field comparison works at runtime
          lengthConditions.push(gte(vehicles.length, minLength));
        } else if (maxLength !== undefined) {
          // @ts-ignore - length field comparison works at runtime
          lengthConditions.push(lte(vehicles.length, maxLength));
        }
        
        // Check length_inches extended attribute (converted to feet: inches/12)
        // Get the attribute definition ID for length_inches (cached)
        let lengthInchesAttrId = attributeDefinitionCache.get('length_inches');
        if (!lengthInchesAttrId) {
          const lengthInchesAttrDef = await db
            .select({ id: attributeDefinitions.id })
            .from(attributeDefinitions)
            .where(eq(attributeDefinitions.name, 'length_inches'))
            .limit(1);
          if (lengthInchesAttrDef.length > 0) {
            lengthInchesAttrId = lengthInchesAttrDef[0].id;
            attributeDefinitionCache.set('length_inches', lengthInchesAttrId);
          }
        }
        
        if (lengthInchesAttrId) {
          
          // Subquery to check if vehicle has length_inches attribute within range
          const minInches = minLength !== undefined ? minLength * 12 : undefined;
          const maxInches = maxLength !== undefined ? maxLength * 12 : undefined;
          
          if (minInches !== undefined && maxInches !== undefined) {
            lengthConditions.push(
              sql`EXISTS (
                SELECT 1 FROM ${vehicleExtendedAttributes}
                WHERE ${vehicleExtendedAttributes.vehicleId} = ${vehicles.id}
                AND ${vehicleExtendedAttributes.attributeId} = ${lengthInchesAttrId}
                AND CAST(${vehicleExtendedAttributes.value} AS NUMERIC) >= ${minInches}
                AND CAST(${vehicleExtendedAttributes.value} AS NUMERIC) <= ${maxInches}
              )`
            );
          } else if (minInches !== undefined) {
            lengthConditions.push(
              sql`EXISTS (
                SELECT 1 FROM ${vehicleExtendedAttributes}
                WHERE ${vehicleExtendedAttributes.vehicleId} = ${vehicles.id}
                AND ${vehicleExtendedAttributes.attributeId} = ${lengthInchesAttrId}
                AND CAST(${vehicleExtendedAttributes.value} AS NUMERIC) >= ${minInches}
              )`
            );
          } else if (maxInches !== undefined) {
            lengthConditions.push(
              sql`EXISTS (
                SELECT 1 FROM ${vehicleExtendedAttributes}
                WHERE ${vehicleExtendedAttributes.vehicleId} = ${vehicles.id}
                AND ${vehicleExtendedAttributes.attributeId} = ${lengthInchesAttrId}
                AND CAST(${vehicleExtendedAttributes.value} AS NUMERIC) <= ${maxInches}
              )`
            );
          }
        }
        
        // Combine with OR - vehicle matches if EITHER condition is true
        if (lengthConditions.length > 0) {
          conditions.push(or(...lengthConditions)!);
        }
      }
      
      // Sleeping capacity range
      if (minSleeps !== undefined) {
        conditions.push(gte(vehicles.sleeps, minSleeps));
      }
      if (maxSleeps !== undefined) {
        conditions.push(lte(vehicles.sleeps, maxSleeps));
      }
      
      // Transmission
      if (transmission) {
        conditions.push(eq(vehicles.transmission, transmission));
      }
      
      // Drivetrain
      if (driveTrain) {
        conditions.push(eq(vehicles.driveTrain, driveTrain));
      }
      
      // Exterior color
      if (exteriorColor) {
        conditions.push(like(vehicles.exteriorColor, `%${exteriorColor}%`));
      }
      
      // OEM Certified
      if (oemCertified) {
        conditions.push(eq(vehicles.oemCertified, true));
      }
      
      // Featured
      if (featured) {
        conditions.push(eq(vehicles.featured, true));
      }
      
      // Home delivery
      if (homeDelivery) {
        conditions.push(eq(vehicles.homeDelivery, true));
      }
      
      // Deals Only - filter for ALL deal tiers (good, great, exceptional)
      if (greatDealsOnly) {
        console.log('[DEALS FILTER] Filtering for vehicles with any deal tier (good, great, or exceptional)');
        conditions.push(isNotNull(vehicles.dealTier));
      }
      
      // Dealer filter
      if (dealerId) {
        conditions.push(eq(vehicles.dealerId, dealerId));
      }
      
      // Enhanced keyword search with fuzzy matching - handles variations like "slide out" vs "slideout" vs "slide-out"
      if (searchQuery && searchQuery.trim()) {
        const rawQuery = searchQuery.trim();
        const searchTerm = `%${rawQuery}%`;
        
        // Normalize search query: remove spaces, hyphens, underscores for fuzzy matching
        const normalizedQuery = rawQuery.toLowerCase().replace(/[\s\-_]+/g, '');
        
        // Build comprehensive search conditions
        const searchConditions = [
          // Exact LIKE matching (handles most cases)
          sql`LOWER(${vehicles.title}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.make}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.model}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.floorplan}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.description}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(array_to_string(${vehicles.features}, ' ')) LIKE LOWER(${searchTerm})`,
          sql`LOWER(array_to_string(${vehicles.standardFeatures}, ' ')) LIKE LOWER(${searchTerm})`,
          sql`LOWER(array_to_string(${vehicles.optionalFeatures}, ' ')) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.engine}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.transmission}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.fuelType}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.driveTrain}) LIKE LOWER(${searchTerm})`
        ];
        
        // Add fuzzy matching for multi-word queries (handles "slide out" vs "slideout" vs "slide-out")
        if (normalizedQuery.length >= 3) {
          searchConditions.push(
            // Fuzzy match on normalized text (removes spaces/hyphens for comparison)
            sql`LOWER(REPLACE(REPLACE(REPLACE(${vehicles.title}, ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(${vehicles.description}, ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(array_to_string(${vehicles.features}, ' '), ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(array_to_string(${vehicles.standardFeatures}, ' '), ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(array_to_string(${vehicles.optionalFeatures}, ' '), ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            
            // Trigram similarity for typo tolerance (similarity > 0.3 is fairly lenient)
            sql`similarity(LOWER(${vehicles.title}), LOWER(${rawQuery})) > 0.3`,
            sql`similarity(LOWER(${vehicles.make}), LOWER(${rawQuery})) > 0.3`,
            sql`similarity(LOWER(${vehicles.model}), LOWER(${rawQuery})) > 0.3`,
            sql`similarity(LOWER(${vehicles.floorplan}), LOWER(${rawQuery})) > 0.3`
          );
        }
        
        conditions.push(or(...searchConditions));
      }
      
      // Execute query with all conditions
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      
      // Get user location for distance calculations if zipcode is provided
      let userLat: number | undefined;
      let userLng: number | undefined;
      
      if (zipcode) {
        // Check cache first, then geocode the zipcode to get lat/lng
        const cached = geocodeCache.get(zipcode);
        const now = Date.now();
        
        if (cached && (now - cached.timestamp) < GEOCODE_CACHE_TTL) {
          // Use cached geocoding result
          userLat = cached.lat;
          userLng = cached.lng;
        } else {
          // Fetch from external API and cache
          try {
            const geocodeResponse = await fetch(`https://api.zippopotam.us/us/${zipcode}`);
            if (geocodeResponse.ok) {
              const geocodeData = await geocodeResponse.json();
              if (geocodeData.places && geocodeData.places.length > 0) {
                userLat = parseFloat(geocodeData.places[0].latitude);
                userLng = parseFloat(geocodeData.places[0].longitude);
                // Cache the result
                geocodeCache.set(zipcode, { lat: userLat, lng: userLng, timestamp: now });
              }
            }
          } catch (err) {
            console.error("Geocoding error:", err);
          }
        }
      }
      
      // Optimize query based on sort type
      let filteredVehicles: any[];
      let total: number;
      
      // When zipcode is provided and sortBy is 'distance' or 'relevance', always sort by distance
      // This ensures vehicles are shown nationwide (if no distance filter) but closest first
      const shouldSortByDistance = userLat && userLng && (sortBy === 'distance' || sortBy === 'relevance');
      
      // Map bounds filtering (for map view dynamic loading)
      if (hasMapBounds) {
        console.log('[MAP BOUNDS] Filtering vehicles within map bounds:', {
          northEast: { lat: northEastLat, lng: northEastLng },
          southWest: { lat: southWestLat, lng: southWestLng }
        });
        
        // Add bounds conditions to WHERE clause
        // IMPORTANT: Ensure dealer coordinates are NOT NULL and cast to numeric for comparison
        const boundsCondition = and(
          isNotNull(dealers.latitude),
          isNotNull(dealers.longitude),
          sql`CAST(${dealers.latitude} AS DECIMAL) >= ${southWestLat}`,
          sql`CAST(${dealers.latitude} AS DECIMAL) <= ${northEastLat}`,
          sql`CAST(${dealers.longitude} AS DECIMAL) >= ${southWestLng}`,
          sql`CAST(${dealers.longitude} AS DECIMAL) <= ${northEastLng}`
        );
        
        const boundsWhereClause = whereClause 
          ? and(whereClause, boundsCondition)
          : boundsCondition;
        
        // Query vehicles within bounds
        const vehicleResults = await db
          .select({
            ...getTableColumns(vehicles),
            dealerName: dealers.name,
            dealerPhone: dealers.phone,
            dealerIsVerified: dealers.isVerified,
            city: dealers.city,
            state: dealers.state,
            dealerLatitude: dealers.latitude,
            dealerLongitude: dealers.longitude,
            floorplan: rvFloorplans.standardName,
          })
          .from(vehicles)
          .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
          .leftJoin(rvFloorplans, eq(vehicles.rvFloorplanId, rvFloorplans.id))
          .where(boundsWhereClause)
          .limit(limit)
          .offset(offset);
        
        filteredVehicles = vehicleResults;
        total = vehicleResults.length; // For map view, total is same as returned count
        
        console.log('[MAP BOUNDS] Found vehicles:', filteredVehicles.length);
      } else if (shouldSortByDistance) {
        // Use PostgreSQL's built-in Haversine formula for distance calculation
        // This is MUCH faster than fetching 3000 vehicles and calculating in memory
        const radiusMiles = distance && distance !== 'nationwide' ? parseFloat(distance) : undefined;
        
        // Haversine formula in SQL to calculate distance
        const distanceFormula = sql<number>`(
          3959 * acos(
            LEAST(1.0, GREATEST(-1.0,
              cos(radians(${userLat})) * cos(radians(${dealers.latitude}::float)) *
              cos(radians(${dealers.longitude}::float) - radians(${userLng})) +
              sin(radians(${userLat})) * sin(radians(${dealers.latitude}::float))
            ))
          )
        )`;
        
        // Add distance filter to WHERE clause if radius is specified
        let distanceWhereClause = whereClause;
        if (radiusMiles !== undefined && !isNaN(radiusMiles)) {
          const distanceCondition = sql`${distanceFormula} <= ${radiusMiles}`;
          distanceWhereClause = distanceWhereClause 
            ? and(distanceWhereClause, distanceCondition)
            : distanceCondition;
        }
        
        // Count query with distance filter
        const countConditions = [...conditions];
        const statusConditionIndex = countConditions.findIndex(c => {
          const condStr = c.toString();
          return condStr.includes('Sold');
        });
        if (statusConditionIndex !== -1) {
          countConditions[statusConditionIndex] = or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status)
          );
        }
        let countWhereClause = countConditions.length > 0 ? and(...countConditions) : undefined;
        if (radiusMiles !== undefined && !isNaN(radiusMiles)) {
          const distanceCondition = sql`${distanceFormula} <= ${radiusMiles}`;
          countWhereClause = countWhereClause 
            ? and(countWhereClause, distanceCondition)
            : distanceCondition;
        }
        
        // Run count and vehicles query in parallel
        const [countResult, vehicleResults] = await Promise.all([
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(vehicles)
            .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
            .where(countWhereClause),
          db
            .select({
              ...getTableColumns(vehicles),
              dealerName: dealers.name,
              dealerPhone: dealers.phone,
              dealerIsVerified: dealers.isVerified,
              city: dealers.city,
              state: dealers.state,
              dealerLatitude: dealers.latitude,
              dealerLongitude: dealers.longitude,
              floorplan: rvFloorplans.standardName,
              distanceMiles: distanceFormula,
            })
            .from(vehicles)
            .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
            .leftJoin(rvFloorplans, eq(vehicles.rvFloorplanId, rvFloorplans.id))
            .where(distanceWhereClause)
            .orderBy(distanceFormula)
            .limit(limit)
            .offset(offset)
        ]);
        
        total = countResult[0]?.count ?? 0;
        filteredVehicles = vehicleResults;
      } else {
        // For non-distance sorts, use database-level ORDER BY for efficiency
        // If distance filter is specified, include it in the WHERE clause using Haversine formula
        const radiusMilesForFilter = distance && distance !== 'nationwide' && userLat && userLng ? parseFloat(distance) : undefined;
        let nonDistanceWhereClause = whereClause;
        
        if (radiusMilesForFilter !== undefined && !isNaN(radiusMilesForFilter)) {
          // Add distance filter to WHERE clause using Haversine formula
          const distanceFormulaFilter = sql<number>`(
            3959 * acos(
              LEAST(1.0, GREATEST(-1.0,
                cos(radians(${userLat})) * cos(radians(${dealers.latitude}::float)) *
                cos(radians(${dealers.longitude}::float) - radians(${userLng})) +
                sin(radians(${userLat})) * sin(radians(${dealers.latitude}::float))
              ))
            )
          )`;
          const distanceFilterCondition = sql`${distanceFormulaFilter} <= ${radiusMilesForFilter}`;
          nonDistanceWhereClause = nonDistanceWhereClause
            ? and(nonDistanceWhereClause, distanceFilterCondition)
            : distanceFilterCondition;
        }
        
        let query = db
          .select({
            ...getTableColumns(vehicles),
            dealerName: dealers.name,
            dealerPhone: dealers.phone,
            dealerIsVerified: dealers.isVerified,
            city: dealers.city,
            state: dealers.state,
            dealerLatitude: dealers.latitude,
            dealerLongitude: dealers.longitude,
            floorplan: rvFloorplans.standardName,
          })
          .from(vehicles)
          .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
          .leftJoin(rvFloorplans, eq(vehicles.rvFloorplanId, rvFloorplans.id))
          .where(nonDistanceWhereClause);
        
        // Apply database-level sorting
        // Sorting logic (relevance uses default order since we match on exact fields)
        if (sortBy === 'price-low') {
          // Sort by displayed price ascending (advertisedPrice if available, else retailPrice)
          // Put "call for price" (both = 0) at the end
          // Cast to numeric for proper comparison
          query = query.orderBy(
            sql`CASE 
              WHEN COALESCE(NULLIF(advertised_price::numeric, 0), retail_price::numeric) = 0 THEN 999999999 
              ELSE COALESCE(NULLIF(advertised_price::numeric, 0), retail_price::numeric) 
            END ASC`
          ) as any;
        } else if (sortBy === 'price-high') {
          // Sort by displayed price descending (advertisedPrice if available, else retailPrice)
          // Put "call for price" (both = 0) at the end
          // Cast to numeric for proper comparison
          query = query.orderBy(
            sql`CASE 
              WHEN COALESCE(NULLIF(advertised_price::numeric, 0), retail_price::numeric) = 0 THEN -1 
              ELSE COALESCE(NULLIF(advertised_price::numeric, 0), retail_price::numeric) 
            END DESC`
          ) as any;
        } else if (sortBy === 'year-new') {
          query = query.orderBy(desc(vehicles.year)) as any;
        } else if (sortBy === 'mileage-low') {
          query = query.orderBy(asc(vehicles.mileage)) as any;
        } else {
          // 'relevance' or default - use stable sort by createdAt for consistent pagination
          query = query.orderBy(desc(vehicles.createdAt)) as any;
        }
        
        // Run count and vehicles query in parallel for instant count
        // Count only excludes sold vehicles, but must include distance filter if present
        const countConditions = [...conditions];
        // Replace the status condition to exclude sold vehicles from count
        const statusConditionIndex = countConditions.findIndex(c => {
          // Find the condition that includes sold vehicles
          const condStr = c.toString();
          return condStr.includes('Sold');
        });
        if (statusConditionIndex !== -1) {
          countConditions[statusConditionIndex] = or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status)
          );
        }
        
        // Add distance filter to count conditions if specified
        let countWhereClause = countConditions.length > 0 ? and(...countConditions) : undefined;
        if (radiusMilesForFilter !== undefined && !isNaN(radiusMilesForFilter)) {
          const distanceFormulaForCount = sql<number>`(
            3959 * acos(
              LEAST(1.0, GREATEST(-1.0,
                cos(radians(${userLat})) * cos(radians(${dealers.latitude}::float)) *
                cos(radians(${dealers.longitude}::float) - radians(${userLng})) +
                sin(radians(${userLat})) * sin(radians(${dealers.latitude}::float))
              ))
            )
          )`;
          const distanceCountCondition = sql`${distanceFormulaForCount} <= ${radiusMilesForFilter}`;
          countWhereClause = countWhereClause
            ? and(countWhereClause, distanceCountCondition)
            : distanceCountCondition;
        }
        
        const [countResult, vehicleResults] = await Promise.all([
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(vehicles)
            .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
            .where(countWhereClause),
          query.limit(limit).offset(offset)
        ]);
        
        total = Number(countResult[0]?.count || 0);
        filteredVehicles = vehicleResults;
        
        // Calculate distance for display purposes (distance filtering already done in WHERE clause)
        if (userLat && userLng) {
          filteredVehicles = filteredVehicles.map((vehicle: any) => {
            if (vehicle.dealerLatitude && vehicle.dealerLongitude) {
              const dealerLat = typeof vehicle.dealerLatitude === 'string' ? parseFloat(vehicle.dealerLatitude) : vehicle.dealerLatitude;
              const dealerLng = typeof vehicle.dealerLongitude === 'string' ? parseFloat(vehicle.dealerLongitude) : vehicle.dealerLongitude;
              const dist = calculateDistance(userLat!, userLng!, dealerLat, dealerLng);
              return { ...vehicle, distanceMiles: dist };
            }
            return vehicle;
          });
        }
      }
      
      // Extended attributes removed from search results for performance
      // Market comparison now uses pre-calculated database fields for efficient deal badges (3-tier system)
      const vehiclesWithAttrs = filteredVehicles.map(vehicle => {
        // Build marketComparison from pre-calculated database fields
        let marketComparison = null;
        if (vehicle.dealTier && vehicle.marketMedianPrice && vehicle.marketSavingsAmount) {
          marketComparison = {
            marketMedian: parseFloat(vehicle.marketMedianPrice),
            similarCount: vehicle.similarVehicleCount || 0,
            savingsAmount: parseFloat(vehicle.marketSavingsAmount),
            percentBelowMarket: vehicle.percentBelowMarket || 0,
            isGoodDeal: vehicle.isGreatDeal || false,
            dealTier: vehicle.dealTier
          };
        }
        
        return {
          ...vehicle,
          extendedAttributes: {},  // Empty - not needed for search results
          marketComparison
        };
      });
      
      
      // Fetch private seller listings with same filters
      const privateListings = await fetchPrivateSellerListings({
        vehicleTypes,
        makes,
        models,
        condition,
        minPrice,
        maxPrice,
        minYear,
        maxYear,
        minMileage,
        maxMileage,
        minLength,
        maxLength,
        minSleeps,
        maxSleeps,
        searchQuery
      }, userLat, userLng);


      // Filter private listings by distance if specified
      const radiusMiles = distance && distance !== 'nationwide' ? parseFloat(distance) : undefined;
      let filteredPrivateListings = privateListings;
      if (radiusMiles !== undefined && !isNaN(radiusMiles) && userLat && userLng) {
        filteredPrivateListings = privateListings.filter(listing => 
          listing.distanceMiles !== undefined && listing.distanceMiles <= radiusMiles
        );
      }

      // Mark dealer vehicles with source
      const dealerVehiclesWithSource = vehiclesWithAttrs.map(v => ({
        ...v,
        source: v.source || 'dealer'
      }));

      // Combine dealer vehicles and private listings
      let combinedVehicles = [...dealerVehiclesWithSource, ...filteredPrivateListings];
      
      // Filter for deals - include ALL deal tiers (good, great, exceptional)
      if (greatDealsOnly) {
        combinedVehicles = combinedVehicles.filter(v => v.dealTier != null);
      }
      
      // Update total count
      const combinedTotal = total + filteredPrivateListings.length;
      
      // Re-sort combined results based on sortBy
      if (sortBy === 'distance' && userLat && userLng) {
        combinedVehicles.sort((a, b) => (a.distanceMiles ?? 999999) - (b.distanceMiles ?? 999999));
      } else if (sortBy === 'price-low') {
        combinedVehicles.sort((a, b) => {
          const priceA = parseFloat((a.advertisedPrice || a.retailPrice)?.toString() || '0');
          const priceB = parseFloat((b.advertisedPrice || b.retailPrice)?.toString() || '0');
          if (priceA === 0) return 1;
          if (priceB === 0) return -1;
          return priceA - priceB;
        });
      } else if (sortBy === 'price-high') {
        combinedVehicles.sort((a, b) => {
          const priceA = parseFloat((a.advertisedPrice || a.retailPrice)?.toString() || '0');
          const priceB = parseFloat((b.advertisedPrice || b.retailPrice)?.toString() || '0');
          if (priceA === 0) return 1;
          if (priceB === 0) return -1;
          return priceB - priceA;
        });
      } else if (sortBy === 'year-new') {
        combinedVehicles.sort((a, b) => (b.year || 0) - (a.year || 0));
      } else if (sortBy === 'mileage-low') {
        combinedVehicles.sort((a, b) => (a.mileage || 0) - (b.mileage || 0));
      }
      
      // Note: Dealer vehicles are already paginated from the database query (offset/limit applied)
      // Private listings are appended and will appear within the current page
      // No additional slice needed - database query already handled pagination
      const paginatedVehicles = combinedVehicles;
      
      // Sort images using AI cache (batch query for efficiency) with pattern fallback
      const vehiclesWithSortedImages = await sortVehicleImagesBatchWithCache(paginatedVehicles);
      
      // Prepare response
      const response = { vehicles: vehiclesWithSortedImages, count: vehiclesWithSortedImages.length, total: combinedTotal };
      
      // Track search analytics (now persists to database)
      try {
        const { trackSearch } = await import('./search-analytics');
        const sessionId = req.sessionID || req.ip || 'unknown';
        await trackSearch({
          query: searchQuery || '',
          filters: {
            vehicleTypes, makes, models, floorplans, condition, fuelType,
            minPrice, maxPrice, minYear, maxYear, minMileage, maxMileage,
            minLength, maxLength, minSleeps, maxSleeps, transmission,
            driveTrain, exteriorColor, oemCertified, featured, homeDelivery,
            greatDealsOnly, zipcode, distance, sortBy
          },
          vertical: (req.query.vertical as string) || 'rv',
          resultCount: combinedTotal,
          timestamp: new Date(),
          userId: req.session.userId,
          sessionId,
          ipAddress: req.ip || req.socket.remoteAddress,
          userAgent: req.get('user-agent'),
          referer: req.get('referer'),
          searchType: 'standard',
        });
      } catch (error) {
        console.error('[SEARCH ANALYTICS] Tracking error:', error);
      }
      
      // Store in cache for 5 minutes
      cacheService.set(cacheKey, response);
      
      res.json(response);
    } catch (error) {
      console.error("Get vehicles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get count of vehicles matching filters (lightweight endpoint for filter sidebar)
  app.get("/api/vehicles/count", async (req: Request, res: Response) => {
    try {
      // Parse filter parameters from query string
      const parseArray = (param: any): string[] => {
        if (!param) return [];
        if (Array.isArray(param)) return param;
        return param.split(',').filter((v: string) => v.trim());
      };
      
      const vehicleTypes = parseArray(req.query.vehicleTypes);
      const makes = parseArray(req.query.makes);
      const models = parseArray(req.query.models);
      const floorplans = parseArray(req.query.floorplans);
      const condition = parseArray(req.query.condition);
      const fuelType = parseArray(req.query.fuelType);
      
      const minPrice = req.query.minPrice ? parseInt(req.query.minPrice as string) : undefined;
      const maxPrice = req.query.maxPrice ? parseInt(req.query.maxPrice as string) : undefined;
      const minYear = req.query.minYear ? parseInt(req.query.minYear as string) : undefined;
      const maxYear = req.query.maxYear ? parseInt(req.query.maxYear as string) : undefined;
      const minMileage = req.query.minMileage ? parseInt(req.query.minMileage as string) : undefined;
      const maxMileage = req.query.maxMileage ? parseInt(req.query.maxMileage as string) : undefined;
      const minLength = req.query.minLength ? parseInt(req.query.minLength as string) : undefined;
      const maxLength = req.query.maxLength ? parseInt(req.query.maxLength as string) : undefined;
      const minSleeps = req.query.minSleeps ? parseInt(req.query.minSleeps as string) : undefined;
      const maxSleeps = req.query.maxSleeps ? parseInt(req.query.maxSleeps as string) : undefined;
      
      const searchQuery = req.query.q as string | undefined;
      const zipcode = req.query.zipcode as string | undefined;
      const distance = req.query.distance as string | undefined;
      
      // Fetch site settings from cache (refresh every minute)
      const now = Date.now();
      if (!siteSettingsCache || (now - siteSettingsCacheTime) > SITE_SETTINGS_CACHE_TTL) {
        const siteSettingsResult = await db.select().from(siteSettings).limit(1);
        siteSettingsCache = {
          showSoldVehicles: siteSettingsResult.length > 0 ? siteSettingsResult[0].showSoldVehicles : false
        };
        siteSettingsCacheTime = now;
      }
      const showSoldVehicles = siteSettingsCache.showSoldVehicles;
      
      // Build WHERE conditions
      const conditions: any[] = [];
      
      // Vertical filter (defaults to 'rv' for backward compatibility)
      // Use case-insensitive matching to handle both 'rv' and 'RV' etc.
      const vertical = req.query.vertical as string | undefined;
      if (vertical && vertical !== 'all') {
        conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
      } else if (!vertical) {
        // Default to RV vertical if no vertical specified (backward compatibility)
        conditions.push(sql`LOWER(${vehicles.vertical}) = 'rv'`);
      }
      // If vertical === 'all', don't add any vertical filter (show all verticals)
      
      // CRITICAL: Only show vehicles with valid images (global filter)
      conditions.push(hasValidImages());
      
      // CRITICAL: Only show active vehicles (marketplace visibility control)
      conditions.push(eq(vehicles.isActive, true));
      
      // CRITICAL: Exclude vehicles with no pricing (check both retail and advertised price)
      conditions.push(
        or(
          sql`${vehicles.advertisedPrice}::numeric > 0`,
          sql`${vehicles.retailPrice}::numeric > 0`
        )
      );
      
      // CRITICAL: Require normalized type_id for each vertical (ensures type filters work)
      // RVs also require floorplan_id
      const effectiveVertical = (vertical || 'rv').toLowerCase();
      if (effectiveVertical === 'rv') {
        conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
        conditions.push(sql`${vehicles.rvFloorplanId} IS NOT NULL`);
      } else if (effectiveVertical === 'boat') {
        conditions.push(sql`${vehicles.boatTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'auto') {
        conditions.push(sql`${vehicles.autoTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'cycle') {
        conditions.push(sql`${vehicles.cycleTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'atv') {
        conditions.push(sql`${vehicles.atvTypeId} IS NOT NULL`);
      } else if (effectiveVertical === 'snowmobile') {
        conditions.push(sql`${vehicles.snowmobileTypeId} IS NOT NULL`);
      }
      
      // Show in-stock vehicles and optionally sold vehicles from last 10 days
      if (showSoldVehicles) {
        conditions.push(
          or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status),
            and(
              eq(vehicles.status, 'Sold'),
              sql`${vehicles.soldDate} >= NOW() - INTERVAL '10 days'`
            )
          )
        );
      } else {
        conditions.push(
          or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status)
          )
        );
      }
      
      // Add filter conditions - use vertical-specific type columns
      if (vehicleTypes.length > 0) {
        if (vertical === 'rv' || !vertical) {
          conditions.push(inArray(vehicles.rvTypeId, vehicleTypes));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatTypeId, vehicleTypes));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoTypeId, vehicleTypes));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleTypeId, vehicleTypes));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvTypeId, vehicleTypes));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileTypeId, vehicleTypes));
        }
      }
      if (makes.length > 0) {
        if (vertical === 'rv' || !vertical) {
          conditions.push(inArray(vehicles.rvMakeId, makes));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatMakeId, makes));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoMakeId, makes));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleMakeId, makes));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvMakeId, makes));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileMakeId, makes));
        }
      }
      if (models.length > 0) {
        if (vertical === 'rv' || !vertical) {
          conditions.push(inArray(vehicles.rvModelId, models));
        } else if (vertical === 'boat') {
          conditions.push(inArray(vehicles.boatModelId, models));
        } else if (vertical === 'auto') {
          conditions.push(inArray(vehicles.autoModelId, models));
        } else if (vertical === 'cycle') {
          conditions.push(inArray(vehicles.cycleModelId, models));
        } else if (vertical === 'atv') {
          conditions.push(inArray(vehicles.atvModelId, models));
        } else if (vertical === 'snowmobile') {
          conditions.push(inArray(vehicles.snowmobileModelId, models));
        }
      }
      if (floorplans.length > 0) conditions.push(inArray(vehicles.rvFloorplanId, floorplans));
      if (condition.length > 0) conditions.push(inArray(vehicles.condition, condition));
      if (fuelType.length > 0) conditions.push(inArray(vehicles.fuelType, fuelType));
      
      if (minPrice !== undefined) conditions.push(sql`COALESCE(CAST(${vehicles.advertisedPrice} AS NUMERIC), CAST(${vehicles.retailPrice} AS NUMERIC)) >= ${minPrice}`);
      if (maxPrice !== undefined) conditions.push(sql`COALESCE(CAST(${vehicles.advertisedPrice} AS NUMERIC), CAST(${vehicles.retailPrice} AS NUMERIC)) <= ${maxPrice}`);
      if (minYear !== undefined) conditions.push(gte(vehicles.year, minYear));
      if (maxYear !== undefined) conditions.push(lte(vehicles.year, maxYear));
      if (minMileage !== undefined) conditions.push(gte(vehicles.mileage, minMileage));
      if (maxMileage !== undefined) conditions.push(lte(vehicles.mileage, maxMileage));
      // @ts-ignore - length field comparison works at runtime
      if (minLength !== undefined) conditions.push(gte(vehicles.length, minLength));
      // @ts-ignore - length field comparison works at runtime
      if (maxLength !== undefined) conditions.push(lte(vehicles.length, maxLength));
      if (minSleeps !== undefined) conditions.push(gte(vehicles.sleeps, minSleeps));
      if (maxSleeps !== undefined) conditions.push(lte(vehicles.sleeps, maxSleeps));
      
      // Enhanced keyword search with fuzzy matching - handles variations like "slide out" vs "slideout" vs "slide-out"
      if (searchQuery && searchQuery.trim()) {
        const rawQuery = searchQuery.trim();
        const searchTerm = `%${rawQuery}%`;
        
        // Normalize search query: remove spaces, hyphens, underscores for fuzzy matching
        const normalizedQuery = rawQuery.toLowerCase().replace(/[\s\-_]+/g, '');
        
        // Build comprehensive search conditions
        const searchConditions = [
          // Exact LIKE matching (handles most cases)
          sql`LOWER(${vehicles.title}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.make}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.model}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.floorplan}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.description}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(array_to_string(${vehicles.features}, ' ')) LIKE LOWER(${searchTerm})`,
          sql`LOWER(array_to_string(${vehicles.standardFeatures}, ' ')) LIKE LOWER(${searchTerm})`,
          sql`LOWER(array_to_string(${vehicles.optionalFeatures}, ' ')) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.engine}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.transmission}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.fuelType}) LIKE LOWER(${searchTerm})`,
          sql`LOWER(${vehicles.driveTrain}) LIKE LOWER(${searchTerm})`
        ];
        
        // Add fuzzy matching for multi-word queries (handles "slide out" vs "slideout" vs "slide-out")
        if (normalizedQuery.length >= 3) {
          searchConditions.push(
            // Fuzzy match on normalized text (removes spaces/hyphens for comparison)
            sql`LOWER(REPLACE(REPLACE(REPLACE(${vehicles.title}, ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(${vehicles.description}, ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(array_to_string(${vehicles.features}, ' '), ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(array_to_string(${vehicles.standardFeatures}, ' '), ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            sql`LOWER(REPLACE(REPLACE(REPLACE(array_to_string(${vehicles.optionalFeatures}, ' '), ' ', ''), '-', ''), '_', '')) LIKE ${`%${normalizedQuery}%`}`,
            
            // Trigram similarity for typo tolerance (similarity > 0.3 is fairly lenient)
            sql`similarity(LOWER(${vehicles.title}), LOWER(${rawQuery})) > 0.3`,
            sql`similarity(LOWER(${vehicles.make}), LOWER(${rawQuery})) > 0.3`,
            sql`similarity(LOWER(${vehicles.model}), LOWER(${rawQuery})) > 0.3`,
            sql`similarity(LOWER(${vehicles.floorplan}), LOWER(${rawQuery})) > 0.3`
          );
        }
        
        conditions.push(or(...searchConditions));
      }
      
      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
      
      // Get geocoded location if zipcode and distance provided
      let radiusMiles: number | undefined;
      let userLat: number | undefined;
      let userLng: number | undefined;
      
      if (zipcode && distance && distance !== 'nationwide') {
        radiusMiles = parseInt(distance);
        // Geocode the zipcode to get lat/lng
        try {
          const geocodeResponse = await fetch(`https://api.zippopotam.us/us/${zipcode}`);
          if (geocodeResponse.ok) {
            const geocodeData = await geocodeResponse.json();
            if (geocodeData.places && geocodeData.places.length > 0) {
              userLat = parseFloat(geocodeData.places[0].latitude);
              userLng = parseFloat(geocodeData.places[0].longitude);
            }
          }
        } catch (err) {
          console.error("Geocoding error for count:", err);
        }
      }
      
      // Query for total count
      if (radiusMiles !== undefined && userLat !== undefined && userLng !== undefined) {
        // For distance-based search, we need to fetch all matching vehicles and count those within radius
        const allVehicles = await db
          .select({
            id: vehicles.id,
            dealerLatitude: dealers.latitude,
            dealerLongitude: dealers.longitude,
          })
          .from(vehicles)
          .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
          .where(whereClause);
        
        // Filter by distance
        const filteredCount = allVehicles.filter((v: any) => {
          if (!v.dealerLatitude || !v.dealerLongitude) return false;
          const dealerLat = typeof v.dealerLatitude === 'string' ? parseFloat(v.dealerLatitude) : v.dealerLatitude;
          const dealerLng = typeof v.dealerLongitude === 'string' ? parseFloat(v.dealerLongitude) : v.dealerLongitude;
          const dist = calculateDistance(userLat, userLng, dealerLat, dealerLng);
          return dist <= radiusMiles;
        }).length;
        
        res.json({ total: filteredCount });
      } else {
        // Simple count query without distance filtering
        const countResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(whereClause);
        
        const total = countResult[0]?.count || 0;
        res.json({ total });
      }
    } catch (error) {
      console.error("Get vehicle count error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Autocomplete endpoint for makes, models, and floorplans (vertical-aware)
  app.get("/api/search/autocomplete", async (req: Request, res: Response) => {
    try {
      const rawQuery = (req.query.q as string || '').trim().toLowerCase();
      const vertical = (req.query.vertical as string || 'rv').toLowerCase();
      
      if (!rawQuery || rawQuery.length < 1) {
        return res.json({ suggestions: [] });
      }

      // Parse year from query (supports "2025 montana", "25 montana", "montana 2025", etc.)
      let parsedYear: number | null = null;
      let query = rawQuery;
      
      // Try to extract 4-digit year (2000-2099) or 2-digit year (00-99 at word boundaries)
      const yearMatch = rawQuery.match(/^(\d{4})\s+(.+)$/) || // "2025 montana"
                        rawQuery.match(/^(\d{2})\s+(.+)$/) ||  // "25 montana"
                        rawQuery.match(/^(.+)\s+(\d{4})$/) ||  // "montana 2025"
                        rawQuery.match(/^(.+)\s+(\d{2})$/);    // "montana 25"
      
      if (yearMatch) {
        const [, firstPart, secondPart] = yearMatch;
        // Determine which part is the year
        const isFirstYear = /^\d+$/.test(firstPart);
        const yearStr = isFirstYear ? firstPart : secondPart;
        const searchPart = isFirstYear ? secondPart : firstPart;
        
        const yearNum = parseInt(yearStr, 10);
        if (yearStr.length === 4 && yearNum >= 1990 && yearNum <= 2099) {
          parsedYear = yearNum;
          query = searchPart.trim();
        } else if (yearStr.length === 2) {
          // Convert 2-digit year: 00-30 = 2000-2030, 31-99 = 1931-1999
          const fullYear = yearNum <= 30 ? 2000 + yearNum : 1900 + yearNum;
          if (fullYear >= 1990 && fullYear <= 2099) {
            parsedYear = fullYear;
            query = searchPart.trim();
          }
        }
      }

      // Check cache first (10 minute TTL) - include vertical in cache key
      const cacheKey = `${vertical}:${rawQuery}`;
      const cached = cacheService.getAutocomplete(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] Autocomplete:', cacheKey);
        return res.json(cached);
      }

      // Get the appropriate tables based on vertical
      const tables = {
        rv: { makes: rvMakes, models: rvModels, makeIdField: 'rvMakeId', label: 'RV' },
        boat: { makes: boatMakes, models: boatModels, makeIdField: 'boatMakeId', label: 'Boat' },
        cycle: { makes: cycleMakes, models: cycleModels, makeIdField: 'cycleMakeId', label: 'Motorcycle' },
        atv: { makes: atvMakes, models: atvModels, makeIdField: 'atvMakeId', label: 'ATV' },
        auto: { makes: autoMakes, models: autoModels, makeIdField: 'autoMakeId', label: 'Auto' },
        snowmobile: { makes: snowmobileMakes, models: snowmobileModels, makeIdField: 'snowmobileMakeId', label: 'Snowmobile' },
      };

      // Handle "all" vertical - search across all verticals
      if (vertical === 'all') {
        const allSuggestions: Array<{
          type: 'make' | 'model';
          id: string;
          label: string;
          value: string;
          vertical: string;
          verticalLabel: string;
          makeId?: string;
          makeName?: string;
          year?: number | null;
        }> = [];

        // Search each vertical in parallel
        const verticalKeys = Object.keys(tables) as Array<keyof typeof tables>;
        
        await Promise.all(verticalKeys.map(async (v) => {
          const t = tables[v];
          
          // Search makes for this vertical
          const matchingMakes = await db
            .select()
            .from(t.makes)
            .where(sql`LOWER(${t.makes.displayName}) LIKE ${`%${query}%`}`)
            .orderBy(asc(t.makes.sortOrder))
            .limit(3);
          
          matchingMakes.forEach(m => {
            const labelWithYear = parsedYear ? `${parsedYear} ${m.displayName}` : m.displayName;
            allSuggestions.push({
              type: 'make',
              id: m.id,
              label: labelWithYear,
              value: m.displayName,
              vertical: v,
              verticalLabel: t.label,
              year: parsedYear,
            });
          });
          
          // Search models for this vertical
          const matchingModels = await db
            .select()
            .from(t.models)
            .where(sql`LOWER(${t.models.displayName}) LIKE ${`%${query}%`}`)
            .orderBy(asc(t.models.sortOrder))
            .limit(3);
          
          if (matchingModels.length > 0) {
            const makeIdField = t.makeIdField;
            const makeIds = Array.from(new Set(matchingModels.map(m => m[makeIdField as keyof typeof m] as string)));
            const makes = makeIds.length > 0
              ? await db.select().from(t.makes).where(inArray(t.makes.id, makeIds))
              : [];
            
            const makeMap = makes.reduce((acc, make) => {
              acc[make.id] = make.displayName;
              return acc;
            }, {} as Record<string, string>);
            
            matchingModels
              .filter(m => makeMap[m[makeIdField as keyof typeof m] as string])
              .forEach(m => {
                const baseName = `${makeMap[m[makeIdField as keyof typeof m] as string]} ${m.displayName}`;
                const labelWithYear = parsedYear ? `${parsedYear} ${baseName}` : baseName;
                allSuggestions.push({
                  type: 'model',
                  id: m.id,
                  label: labelWithYear,
                  value: m.displayName,
                  vertical: v,
                  verticalLabel: t.label,
                  makeId: m[makeIdField as keyof typeof m] as string,
                  makeName: makeMap[m[makeIdField as keyof typeof m] as string],
                  year: parsedYear,
                });
              });
          }
        }));

        // Sort by relevance (exact match first, then starts with, then contains)
        allSuggestions.sort((a, b) => {
          const aLower = a.label.toLowerCase();
          const bLower = b.label.toLowerCase();
          const aExact = aLower === query;
          const bExact = bLower === query;
          const aStarts = aLower.startsWith(query);
          const bStarts = bLower.startsWith(query);
          
          if (aExact && !bExact) return -1;
          if (bExact && !aExact) return 1;
          if (aStarts && !bStarts) return -1;
          if (bStarts && !aStarts) return 1;
          return aLower.localeCompare(bLower);
        });

        const result = { suggestions: allSuggestions.slice(0, 10) };
        cacheService.setAutocomplete(cacheKey, result);
        return res.json(result);
      }

      const verticalTables = tables[vertical as keyof typeof tables] || tables.rv;

      // Search for matching makes
      const matchingMakes = await db
        .select()
        .from(verticalTables.makes)
        .where(sql`LOWER(${verticalTables.makes.displayName}) LIKE ${`%${query}%`}`)
        .orderBy(asc(verticalTables.makes.sortOrder))
        .limit(5);

      // Search for matching models
      const matchingModels = await db
        .select()
        .from(verticalTables.models)
        .where(sql`LOWER(${verticalTables.models.displayName}) LIKE ${`%${query}%`}`)
        .orderBy(asc(verticalTables.models.sortOrder))
        .limit(5);

      // Search for matching vehicle types/floorplans in the vehicles table for this vertical
      const matchingFloorplans = await db
        .selectDistinct({ floorplan: vehicles.floorplan })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vertical, vertical),
            sql`LOWER(${vehicles.floorplan}) LIKE ${`%${query}%`}`,
            isNotNull(vehicles.floorplan),
            sql`${vehicles.floorplan} != ''`
          )
        )
        .limit(5);

      // Get make names for models
      const makeIdField = verticalTables.makeIdField;
      const makeIds = Array.from(new Set(matchingModels.map(m => m[makeIdField as keyof typeof m] as string)));
      const makes = makeIds.length > 0 
        ? await db.select().from(verticalTables.makes).where(inArray(verticalTables.makes.id, makeIds))
        : [];
      
      const makeMap = makes.reduce((acc, make) => {
        acc[make.id] = make.displayName;
        return acc;
      }, {} as Record<string, string>);

      // Format suggestions - only include models with valid makes
      const suggestions = [
        ...matchingMakes.map(m => ({
          type: 'make' as const,
          id: m.id,
          label: parsedYear ? `${parsedYear} ${m.displayName}` : m.displayName,
          value: m.displayName,
          year: parsedYear,
        })),
        ...matchingModels
          .filter(m => makeMap[m[makeIdField as keyof typeof m] as string]) // Only include models with valid makes
          .map(m => {
            const baseName = `${makeMap[m[makeIdField as keyof typeof m] as string]} ${m.displayName}`;
            return {
              type: 'model' as const,
              id: m.id,
              label: parsedYear ? `${parsedYear} ${baseName}` : baseName,
              value: m.displayName,
              makeId: m[makeIdField as keyof typeof m] as string,
              makeName: makeMap[m[makeIdField as keyof typeof m] as string],
              year: parsedYear,
            };
          }),
        ...matchingFloorplans.map((f, idx) => ({
          type: 'floorplan' as const,
          id: `floorplan-${idx}`,
          label: parsedYear ? `${parsedYear} ${f.floorplan!}` : f.floorplan!,
          value: f.floorplan!,
          year: parsedYear,
        })),
      ];

      const result = { suggestions };
      
      // Cache for 10 minutes
      cacheService.setAutocomplete(cacheKey, result);

      res.json(result);
    } catch (error) {
      console.error("Autocomplete error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Natural Language Search parsing endpoint
  app.post("/api/search/parse-natural", async (req: Request, res: Response) => {
    try {
      const { query } = req.body;
      
      if (!query || typeof query !== 'string' || query.trim().length === 0) {
        return res.status(400).json({ error: "Query is required" });
      }

      const trimmedQuery = query.trim();

      // Check cache first (24 hour TTL)
      const cached = cacheService.getNaturalLanguageSearch(trimmedQuery);
      if (cached) {
        console.log('[CACHE HIT] NL Search:', trimmedQuery);
        return res.json(cached);
      }

      // Parse the natural language query using Gemini AI
      const { parseNaturalLanguageQuery } = await import('./natural-language-search.js');
      const filters = await parseNaturalLanguageQuery(trimmedQuery);

      const result = { filters };

      // Cache for 24 hours (AI calls are expensive, queries rarely change)
      cacheService.setNaturalLanguageSearch(trimmedQuery, result);

      res.json(result);
    } catch (error) {
      console.error("Natural language search error:", error);
      res.status(500).json({ 
        error: "Failed to parse query",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // AI Search Insights endpoint - generates comprehensive market analysis for search results
  app.post("/api/search/insights", async (req: Request, res: Response) => {
    try {
      const { searchCriteria, results, vertical, fetchFromDb, totalCount, originalQuery } = req.body;
      
      if (!vertical) {
        return res.status(400).json({ error: "Vertical is required" });
      }

      let vehiclesToAnalyze = results || [];

      // If fetchFromDb is true and we have searchCriteria, fetch ALL matching vehicles from database
      if (fetchFromDb && searchCriteria) {
        console.log(`[SEARCH INSIGHTS] Fetching all vehicles from DB for analysis (total: ${totalCount || 'unknown'})`);
        
        // Build query to fetch all matching vehicles (up to 500 for performance)
        const allVehicles = await storage.getVehiclesForAIAnalysis(searchCriteria, vertical, 500);
        vehiclesToAnalyze = allVehicles;
        
        console.log(`[SEARCH INSIGHTS] Fetched ${vehiclesToAnalyze.length} vehicles from DB`);
      }

      if (!vehiclesToAnalyze || vehiclesToAnalyze.length === 0) {
        return res.status(400).json({ error: "No vehicles to analyze" });
      }

      console.log(`[SEARCH INSIGHTS] Generating insights for ${vehiclesToAnalyze.length} results in ${vertical} (total: ${totalCount || vehiclesToAnalyze.length})${originalQuery ? ` | Query: "${originalQuery}"` : ''}`);

      // Generate comprehensive insights, passing actual total count and original query for display
      const { generateSearchInsights } = await import('./ai-search-insights.js');
      const insights = await generateSearchInsights(searchCriteria || {}, vehiclesToAnalyze, vertical, totalCount, originalQuery);

      console.log(`[SEARCH INSIGHTS] Generated insights successfully`);

      res.json({ insights });
    } catch (error) {
      console.error("Search insights error:", error);
      res.status(500).json({ 
        error: "Failed to generate insights",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // AI Search Summary endpoint - generates a concise natural language summary
  app.post("/api/search/summarize", async (req: Request, res: Response) => {
    try {
      const { results, vertical, filters, fetchFromDb, totalCount } = req.body;
      
      let vehiclesToSummarize = results || [];

      // If fetchFromDb is true and we have filters, fetch ALL matching vehicles from database
      if (fetchFromDb && filters) {
        console.log(`[AI SUMMARY] Fetching all vehicles from DB for summary (total: ${totalCount || 'unknown'})`);
        
        // Build query to fetch all matching vehicles (up to 500 for performance)
        const allVehicles = await storage.getVehiclesForAIAnalysis(filters, vertical, 500);
        vehiclesToSummarize = allVehicles;
        
        console.log(`[AI SUMMARY] Fetched ${vehiclesToSummarize.length} vehicles from DB`);
      }

      if (!vehiclesToSummarize || vehiclesToSummarize.length === 0) {
        return res.status(400).json({ error: "No results to summarize" });
      }

      console.log(`[AI SUMMARY] Generating summary for ${vehiclesToSummarize.length} results in ${vertical}`);

      const { generateSearchSummary } = await import('./ai-search-summary.js');
      const summary = await generateSearchSummary(vehiclesToSummarize, vertical, filters);

      console.log(`[AI SUMMARY] Generated summary successfully`);

      res.json({ summary });
    } catch (error) {
      console.error("Search summary error:", error);
      res.status(500).json({ 
        error: "Failed to generate summary",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // AI Search Results - dedicated endpoint for AI search results page with contextual response
  app.get("/api/ai-search/results", async (req: Request, res: Response) => {
    try {
      const query = (req.query.q as string)?.trim();
      const vertical = (req.query.vertical as string) || "rv";
      const zipcode = req.query.zipcode as string;

      if (!query) {
        return res.status(400).json({ error: "Query is required" });
      }

      console.log(`[AI SEARCH RESULTS] Processing query: "${query}" for ${vertical}`);

      // Step 1: Parse the natural language query
      const { parseNaturalLanguageQuery } = await import('./natural-language-search.js');
      const filters = await parseNaturalLanguageQuery(query);
      
      // Override vertical if detected from query
      const detectedVertical = filters.vertical || vertical;
      
      // Build search params for regular search
      const searchParams: Record<string, string> = {};
      if (filters.vehicleTypes?.length) searchParams.vehicleTypes = filters.vehicleTypes.join(",");
      if (filters.makes?.length) searchParams.makes = filters.makes.join(",");
      if (filters.models?.length) searchParams.models = filters.models.join(",");
      if (filters.condition) searchParams.condition = filters.condition;
      if (filters.minPrice) searchParams.minPrice = String(filters.minPrice);
      if (filters.maxPrice) searchParams.maxPrice = String(filters.maxPrice);
      if (filters.minYear) searchParams.minYear = String(filters.minYear);
      if (filters.maxYear) searchParams.maxYear = String(filters.maxYear);
      // Note: For AI search, we don't apply feature/keyword text search as it's too restrictive
      // The AI context will explain what features were requested
      // Features like "slide-outs" don't match well with text search in make/model/description
      if (zipcode) searchParams.zipcode = zipcode;

      // Step 2: Resolve type/make names to IDs for accurate filtering
      let resolvedTypeIds: string[] = [];
      let resolvedMakeIds: string[] = [];
      
      if (filters.vehicleTypes?.length) {
        // Look up type IDs by matching names (case-insensitive)
        // Normalize names: lowercase, remove plurals, trim whitespace
        const normalizeTypeName = (name: string) => {
          return name.toLowerCase()
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/s$/, '') // Remove trailing 's' for plurals
            .replace(/motorhome$/, 'motorhome') // Keep singular
            .replace(/trailer$/, 'trailer');
        };
        
        const typeNames = filters.vehicleTypes.map((t: string) => normalizeTypeName(t));
        const typeTableMap: Record<string, any> = {
          'rv': rvTypes,
          'boat': boatTypes,
          'cycle': cycleTypes,
          'auto': autoTypes,
          'atv': atvTypes,
          'snowmobile': snowmobileTypes
        };
        const typeTable = typeTableMap[detectedVertical] || rvTypes;
        const allTypes = await db.select().from(typeTable);
        resolvedTypeIds = allTypes
          .filter((t: any) => {
            const standardNorm = normalizeTypeName(t.standardName || '');
            const displayNorm = normalizeTypeName(t.displayName || '');
            return typeNames.some((name: string) => 
              standardNorm.includes(name) || 
              displayNorm.includes(name) ||
              name.includes(standardNorm) ||
              name.includes(displayNorm)
            );
          })
          .map((t: any) => t.id);
        console.log(`[AI SEARCH RESULTS] Resolved types: ${typeNames.join(',')} -> ${resolvedTypeIds.length} IDs`);
      }
      
      if (filters.makes?.length) {
        // Look up make IDs by matching names (case-insensitive)
        const makeNames = filters.makes.map((m: string) => m.toLowerCase());
        const makeTableMap: Record<string, any> = {
          'rv': rvMakes,
          'boat': boatMakes,
          'cycle': cycleMakes,
          'auto': autoMakes,
          'atv': atvMakes,
          'snowmobile': snowmobileMakes
        };
        const makeTable = makeTableMap[detectedVertical] || rvMakes;
        const allMakes = await db.select().from(makeTable);
        resolvedMakeIds = allMakes
          .filter((m: any) => 
            makeNames.some((name: string) => 
              m.standardName?.toLowerCase() === name || 
              m.displayName?.toLowerCase() === name
            )
          )
          .map((m: any) => m.id);
        console.log(`[AI SEARCH RESULTS] Resolved makes: ${makeNames.join(',')} -> ${resolvedMakeIds.length} IDs`);
      }

      // Update searchParams with resolved IDs so the "View All Results" link works correctly
      if (resolvedTypeIds.length > 0) {
        searchParams.vehicleTypes = resolvedTypeIds.join(",");
      }
      if (resolvedMakeIds.length > 0) {
        searchParams.makes = resolvedMakeIds.join(",");
      }

      // Build filters with resolved IDs and AI-parsed criteria
      const analysisFilters: any = {
        q: searchParams.q,
        vehicleTypes: resolvedTypeIds.length > 0 ? resolvedTypeIds : undefined,
        makes: resolvedMakeIds.length > 0 ? resolvedMakeIds : undefined,
        models: searchParams.models?.split(','),
        condition: searchParams.condition ? [searchParams.condition] : undefined,
        // Pass features extracted from natural language query for relevance filtering
        features: filters.features,
        // Pass sleeping capacity filters
        minSleeps: filters.minSleeps,
        maxSleeps: filters.maxSleeps,
        // Pass length filters
        minLength: filters.minLength,
        maxLength: filters.maxLength,
        // Pass use case for lifestyle/purpose matching
        useCase: filters.useCase,
      };
      
      console.log(`[AI SEARCH RESULTS] Analysis filters:`, {
        features: filters.features,
        minSleeps: filters.minSleeps,
        maxSleeps: filters.maxSleeps,
        useCase: filters.useCase,
        vehicleTypes: analysisFilters.vehicleTypes?.length || 0,
        makes: analysisFilters.makes?.length || 0,
      });
      
      if (searchParams.minPrice || searchParams.maxPrice) {
        analysisFilters.priceRange = [
          parseInt(searchParams.minPrice || '0'),
          parseInt(searchParams.maxPrice || '999999999')
        ];
      }
      
      if (searchParams.minYear || searchParams.maxYear) {
        analysisFilters.yearRange = [
          parseInt(searchParams.minYear || '1900'),
          parseInt(searchParams.maxYear || '2030')
        ];
      }

      // Fetch more vehicles than needed for display, reuse for both preview and count
      const allVehicles = await storage.getVehiclesForAIAnalysis(analysisFilters, detectedVertical, 500);
      const vehiclesToShow = allVehicles.slice(0, 20);
      const totalCount = allVehicles.length;

      console.log(`[AI SEARCH RESULTS] Found ${totalCount} vehicles, showing ${vehiclesToShow.length}`);

      // Step 3: Generate AI context for the query
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
        httpOptions: {
          apiVersion: "",
          baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
        },
      });

      // Calculate basic stats for context
      const prices = vehiclesToShow.map((v: any) => parseFloat(v.advertisedPrice || v.retailPrice || "0")).filter((p: number) => p > 0);
      const avgPrice = prices.length > 0 ? Math.round(prices.reduce((a: number, b: number) => a + b, 0) / prices.length) : 0;
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
      const dealsCount = vehiclesToShow.filter((v: any) => v.percentBelowMarket && v.percentBelowMarket >= 10).length;

      const verticalNames: Record<string, string> = {
        rv: "RVs",
        boat: "boats",
        cycle: "motorcycles",
        atv: "ATVs",
        auto: "vehicles",
        snowmobile: "snowmobiles"
      };

      const contextPrompt = `You are a helpful vehicle search assistant. The user searched for: "${query}"

SEARCH RESULTS:
- Found: ${totalCount} ${verticalNames[detectedVertical] || "vehicles"}
- Price Range: $${minPrice.toLocaleString()} - $${maxPrice.toLocaleString()}
- Average Price: $${avgPrice.toLocaleString()}
- Great Deals (10%+ below market): ${dealsCount}

Provide a helpful, conversational response about their search results. Return JSON:
{
  "summary": "A 2-3 sentence friendly overview of what was found, mentioning key stats and if there are good options for them. Be specific to their query.",
  "keyPoints": [
    "One specific insight about the results",
    "Another helpful observation"
  ],
  "priceInsight": "One sentence about pricing - are these priced well? What should they expect?",
  "recommendation": "One actionable recommendation for the user"
}

Be conversational, helpful, and specific to their search. Avoid generic responses.`;

      let context = {
        summary: `I found ${totalCount} ${verticalNames[detectedVertical] || "vehicles"} matching your search. Prices range from $${minPrice.toLocaleString()} to $${maxPrice.toLocaleString()}, with an average of $${avgPrice.toLocaleString()}.`,
        keyPoints: [] as string[],
        priceInsight: "",
        recommendation: ""
      };

      try {
        const response = await ai.models.generateContent({
          model: "gemini-1.5-flash",
          contents: [{ role: "user", parts: [{ text: contextPrompt }] }],
          config: { temperature: 0.7, maxOutputTokens: 1000 }
        });

        const text = response.text || "";
        console.log(`[AI SEARCH RESULTS] Raw AI response length: ${text.length}`);
        
        let cleaned = text.trim();
        
        // Remove markdown code fences more aggressively
        cleaned = cleaned.replace(/^```json\s*/i, '');
        cleaned = cleaned.replace(/^```\s*/i, '');
        cleaned = cleaned.replace(/\s*```$/i, '');
        cleaned = cleaned.trim();
        
        // Try to find JSON object if wrapped in other text
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          cleaned = jsonMatch[0];
        }
        
        // Fix common JSON issues: unterminated strings, trailing commas
        // Try to repair by closing unclosed strings/objects
        if (!cleaned.endsWith('}')) {
          // Count unclosed braces and add them
          const openBraces = (cleaned.match(/\{/g) || []).length;
          const closeBraces = (cleaned.match(/\}/g) || []).length;
          const missingBraces = openBraces - closeBraces;
          
          // If we're in the middle of a string, close it first
          const quotes = (cleaned.match(/"/g) || []).length;
          if (quotes % 2 !== 0) {
            cleaned += '"';
          }
          
          // Close any open arrays
          const openBrackets = (cleaned.match(/\[/g) || []).length;
          const closeBrackets = (cleaned.match(/\]/g) || []).length;
          for (let i = 0; i < openBrackets - closeBrackets; i++) {
            cleaned += ']';
          }
          
          // Close missing braces
          for (let i = 0; i < missingBraces; i++) {
            cleaned += '}';
          }
        }
        
        console.log(`[AI SEARCH RESULTS] Cleaned context JSON: ${cleaned.substring(0, 150)}...`);
        
        const parsed = JSON.parse(cleaned);
        context = {
          summary: typeof parsed.summary === 'string' ? parsed.summary : context.summary,
          keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.filter((p: any) => typeof p === 'string') : [],
          priceInsight: typeof parsed.priceInsight === 'string' ? parsed.priceInsight : "",
          recommendation: typeof parsed.recommendation === 'string' ? parsed.recommendation : ""
        };
        console.log(`[AI SEARCH RESULTS] Successfully parsed AI context`);
      } catch (aiError) {
        console.error("[AI SEARCH RESULTS] AI context generation failed:", aiError);
        // Use fallback context already set
      }

      // Step 4: Generate structured insights for informational queries (rankings, comparisons)
      let structured = undefined;
      if (filters.intent === 'informational' || filters.wantsRanking || filters.wantsComparison) {
        try {
          const { buildStructuredInsights } = await import('./ai-search-insights.js');
          
          // Calculate top makes and types from results
          const makeCount = new Map<string, number>();
          const typeCount = new Map<string, number>();
          allVehicles.forEach((v: any) => {
            if (v.make) makeCount.set(v.make, (makeCount.get(v.make) || 0) + 1);
            if (v.vehicleType) typeCount.set(v.vehicleType, (typeCount.get(v.vehicleType) || 0) + 1);
          });
          
          const topMakes = Array.from(makeCount.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, count]) => ({ name, count }));
          
          const topTypes = Array.from(typeCount.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, count]) => ({ name, count }));

          structured = await buildStructuredInsights(
            query,
            {
              wantsRanking: filters.wantsRanking,
              wantsComparison: filters.wantsComparison,
              timeframe: filters.timeframe,
              vertical: detectedVertical,
              vehicleTypes: filters.vehicleTypes
            },
            {
              totalCount,
              avgPrice,
              topMakes,
              topTypes,
              priceRange: { min: minPrice, max: maxPrice }
            }
          );
          
          console.log(`[AI SEARCH RESULTS] Generated structured insights: ${structured ? 'yes' : 'no'}`);
        } catch (structuredError) {
          console.error("[AI SEARCH RESULTS] Structured insights failed:", structuredError);
          // Continue without structured insights
        }
      }

      res.json({
        context,
        vehicles: vehiclesToShow,
        totalCount,
        searchParams,
        vertical: detectedVertical,
        confidence: filters.confidence || 0,
        originalQuery: query,
        intent: filters.intent || 'transactional',
        structured
      });
    } catch (error) {
      console.error("[AI SEARCH RESULTS] Error:", error);
      res.status(500).json({
        error: "Failed to process AI search",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.get("/api/vehicles/featured", async (_req: Request, res: Response) => {
    try {
      const featuredVehicles = await storage.getFeaturedVehicles(10);
      // Sort images to prioritize front exterior shots
      const vehiclesWithSortedImages = featuredVehicles.map(v => ({
        ...v,
        imageUrls: sortVehicleImagesSync(v.imageUrls)
      }));
      res.json({ vehicles: vehiclesWithSortedImages });
    } catch (error) {
      console.error("Get featured vehicles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get vehicles by IDs (for comparison page)
  app.get("/api/vehicles/by-ids", async (req: Request, res: Response) => {
    try {
      const idsParam = req.query.ids as string;
      if (!idsParam) {
        return res.json({ vehicles: [] });
      }

      const ids = idsParam.split(',').filter(Boolean);
      if (ids.length === 0) {
        return res.json({ vehicles: [] });
      }

      // Fetch vehicles by IDs with dealer information
      const vehiclesList = await db
        .select({
          ...getTableColumns(vehicles),
          city: dealers.city,
          state: dealers.state,
          dealerName: dealers.name,
        })
        .from(vehicles)
        .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(
          and(
            inArray(vehicles.id, ids),
            hasValidImages(), // CRITICAL: Only show vehicles with valid images
            eq(vehicles.isActive, true) // CRITICAL: Only show active vehicles
          )
        );

      // Fetch extended attributes for these vehicles with their definitions
      const extendedAttrs = await db
        .select({
          vehicleId: vehicleExtendedAttributes.vehicleId,
          attributeName: attributeDefinitions.name,
          value: vehicleExtendedAttributes.value,
        })
        .from(vehicleExtendedAttributes)
        .leftJoin(attributeDefinitions, eq(vehicleExtendedAttributes.attributeId, attributeDefinitions.id))
        .where(inArray(vehicleExtendedAttributes.vehicleId, ids));

      // Group extended attributes by vehicle ID
      const attrsByVehicle: Record<string, Record<string, string>> = {};
      for (const attr of extendedAttrs) {
        if (!attrsByVehicle[attr.vehicleId]) {
          attrsByVehicle[attr.vehicleId] = {};
        }
        if (attr.attributeName) {
          attrsByVehicle[attr.vehicleId][attr.attributeName] = attr.value;
        }
      }

      // Add extended attributes to vehicles and sort images
      const vehiclesWithAttrs = vehiclesList.map(vehicle => ({
        ...vehicle,
        imageUrls: sortVehicleImagesSync(vehicle.imageUrls),
        extendedAttributes: attrsByVehicle[vehicle.id] || {}
      }));

      res.json({ vehicles: vehiclesWithAttrs });
    } catch (error) {
      console.error("Get vehicles by IDs error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/vehicles/:id", async (req: Request, res: Response) => {
    try {
      console.log("[VEHICLE DETAIL] Starting request for ID:", req.params.id);
      const { id } = req.params;
      
      // Check cache first (use 'detail' key to differentiate from search cache)
      const cacheKey = `vehicle:detail:${id}`;
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] Vehicle detail:', id);
        return res.json(cached);
      }
      
      console.log("[VEHICLE DETAIL] Fetching vehicle...");
      
      // Add timeout protection to prevent hanging queries
      const vehiclePromise = storage.getVehicle(id);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Vehicle query timeout')), 10000)
      );
      
      const vehicle = await Promise.race([vehiclePromise, timeoutPromise]) as any;
      console.log("[VEHICLE DETAIL] Vehicle fetched:", !!vehicle);
      
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      // GLOBAL FILTER: Enforce minimum 2 images and no placeholder images
      // Check isActive status first
      if (!vehicle.isActive) {
        console.log("[VEHICLE DETAIL] Vehicle not active:", id);
        return res.status(404).json({ error: "Vehicle not available" });
      }
      
      const imageUrls = vehicle.imageUrls || [];
      const hasMinImages = imageUrls.length >= 2;
      const firstImage = (imageUrls[0] || '').toLowerCase();
      // Check only the path before query params (avoids false positives on CDN params)
      const imagePath = firstImage.split('?')[0];
      const hasPlaceholder = imagePath.includes('placeholder') || 
                             firstImage.includes('via.placeholder.com') ||
                             imagePath.includes('coming-soon') || 
                             imagePath.includes('coming_soon') ||
                             imagePath.includes('no-image') ||
                             imagePath.includes('no_image') ||
                             imagePath.includes('noimage');
      
      if (!hasMinImages || hasPlaceholder) {
        console.log("[VEHICLE DETAIL] Vehicle filtered out - insufficient images or placeholder:", id);
        return res.status(404).json({ error: "Vehicle not available" });
      }

      // Update view count asynchronously (fire and forget)
      storage.updateVehicleViews(id).catch(err => {
        console.error("[VEHICLE DETAIL] View count update failed:", err);
      });

      // Fetch extended attributes (custom fields)
      const extendedAttributes = await storage.getVehicleExtendedAttributes(id);

      // Calculate distance from user's location
      let distance = null;
      
      // Get user's zipcode from multiple sources (priority: profile > IP mapping > session)
      // Run user and IP lookups in parallel for better performance
      let userZipcode = null;
      
      const [user, ipMapping] = await Promise.all([
        req.session.userId ? storage.getUser(req.session.userId) : Promise.resolve(null),
        storage.getIpZipcode(req.ip || '')
      ]);
      
      if (user?.zipcode) {
        userZipcode = user.zipcode;
      } else if (ipMapping?.zipcode) {
        userZipcode = ipMapping.zipcode;
      } else if ((req.session as any).zipcode) {
        userZipcode = (req.session as any).zipcode;
      }
      
      // Calculate distance if we have user zipcode and dealer coordinates
      if (userZipcode && vehicle.dealerLatitude && vehicle.dealerLongitude) {
        try {
          // Check cache first, then geocode
          const cached = geocodeCache.get(userZipcode);
          const now = Date.now();
          let userLat: number, userLng: number;
          
          if (cached && (now - cached.timestamp) < GEOCODE_CACHE_TTL) {
            // Use cached geocoding result
            userLat = cached.lat;
            userLng = cached.lng;
          } else {
            // Fetch from external API and cache
            const geocodeResponse = await fetch(`https://api.zippopotam.us/us/${userZipcode}`);
            if (geocodeResponse.ok) {
              const geocodeData = await geocodeResponse.json();
              if (geocodeData.places && geocodeData.places.length > 0) {
                userLat = parseFloat(geocodeData.places[0].latitude);
                userLng = parseFloat(geocodeData.places[0].longitude);
                // Cache the result
                geocodeCache.set(userZipcode, { lat: userLat, lng: userLng, timestamp: now });
              } else {
                throw new Error('No geocoding data');
              }
            } else {
              throw new Error('Geocoding API failed');
            }
          }
          
          const dealerLat = typeof vehicle.dealerLatitude === 'string' ? parseFloat(vehicle.dealerLatitude) : vehicle.dealerLatitude;
          const dealerLng = typeof vehicle.dealerLongitude === 'string' ? parseFloat(vehicle.dealerLongitude) : vehicle.dealerLongitude;
          distance = calculateDistance(userLat, userLng, dealerLat, dealerLng);
        } catch (geocodeError) {
          console.error("[VEHICLE DETAIL] Geocode error:", geocodeError);
          // Continue without distance - not critical
        }
      }
      
      // Sort images to prioritize front exterior shots (with AI cache failsafe)
      const sortedImageUrls = await sortVehicleImagesWithAIFailsafe(vehicle.imageUrls);
      
      // Add distance to vehicle object
      const vehicleWithDistance = {
        ...vehicle,
        imageUrls: sortedImageUrls,
        distance
      };

      // Use pre-calculated market comparison data from database (three-tier deal system)
      let marketComparison = null;
      if (vehicle.dealTier && vehicle.marketMedianPrice && vehicle.marketSavingsAmount) {
        marketComparison = {
          marketMedianPrice: parseFloat(vehicle.marketMedianPrice),
          similarCount: vehicle.similarVehicleCount || 0,
          savingsAmount: parseFloat(vehicle.marketSavingsAmount),
          percentBelowMarket: vehicle.percentBelowMarket || 0,
          dealTier: vehicle.dealTier
        };
      }

      console.log("[VEHICLE DETAIL] Sending response");
      // Prepare response
      const response = { vehicle: vehicleWithDistance, extendedAttributes, marketComparison };
      
      // Store in cache for 10 minutes (detail pages change less frequently)
      cacheService.set(cacheKey, response, 10 * 60);
      console.log('[CACHE MISS] Vehicle detail - cached for 10 minutes');
      
      res.json(response);
    } catch (error) {
      console.error("Get vehicle error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Consolidated endpoint for vehicle detail page - fetches all data in one call
  app.get("/api/vehicles/:id/full", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const startTime = Date.now();
      
      // Check cache first
      const cacheKey = `vehicle-full-${id}`;
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log(`[CACHE HIT] Vehicle full detail - ${Date.now() - startTime}ms`);
        return res.json(cached);
      }
      
      // Fetch vehicle with dealer info in a single query
      const vehicleResult = await db
        .select({
          vehicle: vehicles,
          dealer: dealers,
        })
        .from(vehicles)
        .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(eq(vehicles.id, id))
        .limit(1);
      
      if (!vehicleResult.length) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      const { vehicle, dealer } = vehicleResult[0];
      const vertical = vehicle.vertical || 'rv';
      
      // GLOBAL FILTER: Enforce minimum 2 images and no placeholder images
      // Check isActive status first
      if (!vehicle.isActive) {
        console.log("[VEHICLE FULL] Vehicle not active:", id);
        return res.status(404).json({ error: "Vehicle not available" });
      }
      
      const imageUrls = vehicle.imageUrls || [];
      const hasMinImages = imageUrls.length >= 2;
      const firstImage = (imageUrls[0] || '').toLowerCase();
      // Check only the path before query params (avoids false positives on CDN params)
      const imagePath = firstImage.split('?')[0];
      const hasPlaceholder = imagePath.includes('placeholder') || 
                             firstImage.includes('via.placeholder.com') ||
                             imagePath.includes('coming-soon') || 
                             imagePath.includes('coming_soon') ||
                             imagePath.includes('no-image') ||
                             imagePath.includes('no_image') ||
                             imagePath.includes('noimage');
      
      if (!hasMinImages || hasPlaceholder) {
        console.log("[VEHICLE FULL] Vehicle filtered out - insufficient images or placeholder:", id);
        return res.status(404).json({ error: "Vehicle not available" });
      }
      
      // Run all independent queries in parallel
      const [
        priceHistoryResult,
        similarVehiclesResult,
        fieldVisibilityResult,
      ] = await Promise.all([
        // Price history
        storage.getVehiclePriceHistory(id),
        
        // Similar vehicles (simplified query)
        (async () => {
          const currentPrice = parseFloat(vehicle.advertisedPrice?.toString() || vehicle.retailPrice?.toString() || '0');
          if (currentPrice <= 0) return [];
          
          const minPrice = currentPrice * 0.7;
          const maxPrice = currentPrice * 1.3;
          const minYear = (vehicle.year || 2020) - 3;
          const maxYear = (vehicle.year || 2020) + 3;
          
          const conditions = [
            // Image validation - use raw SQL column name to avoid Drizzle interpolation issues
            sql`array_length(vehicles.image_urls, 1) >= 2`,
            sql`vehicles.image_urls[1] IS NOT NULL AND vehicles.image_urls[1] != ''`,
            sql`LOWER(SPLIT_PART(vehicles.image_urls[1], '?', 1)) NOT LIKE '%placeholder%'`,
            sql`LOWER(vehicles.image_urls[1]) NOT LIKE '%via.placeholder.com%'`,
            sql`LOWER(SPLIT_PART(vehicles.image_urls[1], '?', 1)) NOT LIKE '%coming-soon%'`,
            sql`LOWER(SPLIT_PART(vehicles.image_urls[1], '?', 1)) NOT LIKE '%coming_soon%'`,
            sql`LOWER(SPLIT_PART(vehicles.image_urls[1], '?', 1)) NOT LIKE '%no-image%'`,
            sql`LOWER(SPLIT_PART(vehicles.image_urls[1], '?', 1)) NOT LIKE '%no_image%'`,
            sql`LOWER(SPLIT_PART(vehicles.image_urls[1], '?', 1)) NOT LIKE '%noimage%'`,
            // Other conditions
            sql`${vehicles.id}::text != ${id}::text`,
            eq(vehicles.vertical, vertical),
            gte(vehicles.year, minYear),
            lte(vehicles.year, maxYear),
            sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric BETWEEN ${minPrice}::numeric AND ${maxPrice}::numeric`,
            or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
            sql`((${vehicles.advertisedPrice} IS NOT NULL AND ${vehicles.advertisedPrice}::numeric > 0) OR (${vehicles.retailPrice} IS NOT NULL AND ${vehicles.retailPrice}::numeric > 0))`,
            eq(vehicles.isActive, true)
          ];
          
          // Filter by vehicle type (e.g., Class A, Class B, Travel Trailer for RVs)
          if (vehicle.rvTypeId) {
            conditions.push(eq(vehicles.rvTypeId, vehicle.rvTypeId));
          } else if (vehicle.boatTypeId) {
            conditions.push(eq(vehicles.boatTypeId, vehicle.boatTypeId));
          } else if (vehicle.cycleTypeId) {
            conditions.push(eq(vehicles.cycleTypeId, vehicle.cycleTypeId));
          } else if (vehicle.atvTypeId) {
            conditions.push(eq(vehicles.atvTypeId, vehicle.atvTypeId));
          } else if (vehicle.autoTypeId) {
            conditions.push(eq(vehicles.autoTypeId, vehicle.autoTypeId));
          } else if (vehicle.snowmobileTypeId) {
            conditions.push(eq(vehicles.snowmobileTypeId, vehicle.snowmobileTypeId));
          }
          
          const query = db
            .select({
              id: vehicles.id,
              title: vehicles.title,
              year: vehicles.year,
              make: vehicles.make,
              model: vehicles.model,
              price: sql<string>`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})`.as('price'),
              imageUrls: vehicles.imageUrls,
              city: dealers.city,
              state: dealers.state,
            })
            .from(vehicles)
            .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
            .where(and(...conditions))
            .orderBy(sql`ABS(COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric - ${currentPrice}::numeric)`)
            .limit(12);
          
          return query;
        })(),
        
        // Field visibility - use the correct enabled flag based on vertical
        (async () => {
          const enabledColumn = vertical === 'rv' ? 'enabled_for_rv' 
            : vertical === 'boat' ? 'enabled_for_boat'
            : vertical === 'cycle' ? 'enabled_for_cycle'
            : vertical === 'atv' ? 'enabled_for_atv'
            : vertical === 'auto' ? 'enabled_for_auto'
            : vertical === 'snowmobile' ? 'enabled_for_snowmobile'
            : 'enabled_for_rv';
          
          return db.select().from(fieldVisibility).where(sql`${sql.raw(enabledColumn)} = true`);
        })(),
      ]);
      
      // Format price history
      const formattedPriceHistory = priceHistoryResult.map(record => ({
        date: record.recordedAt.toISOString().split('T')[0],
        price: parseFloat(record.advertisedPrice),
        previousPrice: record.previousAdvertisedPrice ? parseFloat(record.previousAdvertisedPrice) : null,
        change: record.priceChange ? parseFloat(record.priceChange) : null,
        changePercent: record.changePercent ? parseFloat(record.changePercent) : null,
        source: record.source
      })).reverse();
      
      // Format similar vehicles
      const formattedSimilar = similarVehiclesResult.map(v => ({
        id: v.id,
        title: v.title,
        year: v.year,
        make: v.make,
        model: v.model,
        price: v.price ? parseFloat(v.price.toString()) : null,
        imageUrl: v.imageUrls?.[0] || null,
        imageUrls: v.imageUrls || [],
        city: v.city,
        state: v.state,
      }));
      
      // Build market comparison from pre-calculated data
      let marketComparison = null;
      if (vehicle.dealTier && vehicle.marketMedianPrice && vehicle.marketSavingsAmount) {
        marketComparison = {
          marketMedianPrice: parseFloat(vehicle.marketMedianPrice),
          similarCount: vehicle.similarVehicleCount || 0,
          savingsAmount: parseFloat(vehicle.marketSavingsAmount),
          percentBelowMarket: vehicle.percentBelowMarket || 0,
          dealTier: vehicle.dealTier
        };
      }
      
      // Build response
      const response = {
        vehicle: {
          ...vehicle,
          dealer: dealer ? {
            id: dealer.id,
            name: dealer.name,
            address: dealer.address,
            city: dealer.city,
            state: dealer.state,
            zip: dealer.zipcode,
            phone: dealer.phone,
            email: dealer.email,
            website: dealer.website,
            logoUrl: dealer.logoUrl,
            latitude: dealer.latitude,
            longitude: dealer.longitude,
            rating: dealer.rating,
            reviewCount: dealer.reviewCount,
            hours: (dealer as any).businessHours || null,
          } : null,
        },
        marketComparison,
        priceHistory: {
          priceHistory: formattedPriceHistory,
          currentPrice: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : null,
          retailPrice: vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : null,
        },
        similarVehicles: formattedSimilar,
        fieldVisibility: fieldVisibilityResult,
      };
      
      // Cache for 1 hour (vehicle data rarely changes)
      cacheService.set(cacheKey, response, 60 * 60);
      
      console.log(`[VEHICLE FULL] Fetched all data in ${Date.now() - startTime}ms`);
      res.json(response);
    } catch (error) {
      console.error("Get vehicle full error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get price history for a vehicle
  app.get("/api/vehicles/:id/price-history", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Verify vehicle exists
      const vehicle = await storage.getVehicle(id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      // Get price history
      const priceHistory = await storage.getVehiclePriceHistory(id);
      
      // Format for frontend chart
      const formattedHistory = priceHistory.map(record => ({
        date: record.recordedAt.toISOString().split('T')[0],
        price: parseFloat(record.advertisedPrice),
        previousPrice: record.previousAdvertisedPrice ? parseFloat(record.previousAdvertisedPrice) : null,
        change: record.priceChange ? parseFloat(record.priceChange) : null,
        changePercent: record.changePercent ? parseFloat(record.changePercent) : null,
        source: record.source
      }));
      
      // Return in chronological order (oldest first for chart)
      res.json({ 
        priceHistory: formattedHistory.reverse(),
        currentPrice: vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : null,
        retailPrice: vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : null
      });
    } catch (error) {
      console.error("Get price history error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get detailed market insights for a vehicle
  app.get("/api/vehicles/:id/market-insights", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Fetch the vehicle with pre-calculated market data
      const vehicle = await storage.getVehicle(id);
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }

      // Check if vehicle has pre-calculated market data
      if (!vehicle.dealTier || !vehicle.marketMedianPrice) {
        return res.status(404).json({ 
          error: "No market insights available for this vehicle"
        });
      }

      const currentPrice = parseFloat(vehicle.advertisedPrice?.toString() || vehicle.retailPrice?.toString() || '0');
      const yearRange = 3;
      const minYear = vehicle.year - yearRange;
      const maxYear = vehicle.year + yearRange;
      const minPrice = currentPrice * 0.7; // -30%
      const maxPrice = currentPrice * 1.3; // +30%
      
      // Get vertical-specific type match condition
      const getTypeMatchCondition = () => {
        const vertical = vehicle.vertical;
        if (vertical === 'boat' && vehicle.boatTypeId) {
          return eq(vehicles.boatTypeId, vehicle.boatTypeId);
        } else if (vertical === 'auto' && vehicle.autoTypeId) {
          return eq(vehicles.autoTypeId, vehicle.autoTypeId);
        } else if (vertical === 'cycle' && vehicle.cycleTypeId) {
          return eq(vehicles.cycleTypeId, vehicle.cycleTypeId);
        } else if (vertical === 'atv' && vehicle.atvTypeId) {
          return eq(vehicles.atvTypeId, vehicle.atvTypeId);
        } else if (vertical === 'snowmobile' && vehicle.snowmobileTypeId) {
          return eq(vehicles.snowmobileTypeId, vehicle.snowmobileTypeId);
        } else if (vehicle.rvTypeId) {
          return eq(vehicles.rvTypeId, vehicle.rvTypeId);
        }
        return sql`1=1`;
      };

      // Query similar vehicles for the detailed modal view
      const similarVehicles = await db
        .select({
          id: vehicles.id,
          title: vehicles.title,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          price: vehicles.advertisedPrice,
          imageUrls: vehicles.imageUrls,
          floorplan: vehicles.floorplan,
        })
        .from(vehicles)
        .where(
          and(
            // CRITICAL: Only show vehicles with valid images (inline to avoid nested and() issues)
            sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
            sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`,
            sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%placeholder%'`,
            sql`LOWER(${vehicles.imageUrls}[1]) NOT LIKE '%via.placeholder.com%'`,
            sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming-soon%'`,
            sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming_soon%'`,
            sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no-image%'`,
            sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no_image%'`,
            sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%noimage%'`,
            sql`${vehicles.id} != ${id}`,
            getTypeMatchCondition(),
            gte(vehicles.year, minYear),
            lte(vehicles.year, maxYear),
            eq(vehicles.condition, vehicle.condition),
            sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric BETWEEN ${minPrice} AND ${maxPrice}`,
            or(
              eq(vehicles.status, 'In Stock'),
              isNull(vehicles.status)
            ),
            sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric > 0`
          )
        )
        .orderBy(vehicles.advertisedPrice)
        .limit(10);
      
      // Use pre-calculated market data from database
      const medianPrice = parseFloat(vehicle.marketMedianPrice);
      const savingsAmount = parseFloat(vehicle.marketSavingsAmount);
      const percentBelowMarket = vehicle.percentBelowMarket || 0;
      
      // Calculate min/max from similar vehicles for the chart
      const prices = similarVehicles
        .map(v => parseFloat(v.price!.toString()))
        .filter(p => p > 0)
        .sort((a, b) => a - b);
      
      const minPriceFound = prices.length > 0 ? Math.min(...prices) : medianPrice * 0.85;
      const maxPriceFound = prices.length > 0 ? Math.max(...prices) : medianPrice * 1.15;
      
      res.json({
        vehicle: {
          id: vehicle.id,
          title: vehicle.title,
          year: vehicle.year,
          price: currentPrice,
          type: vehicle.type,
          condition: vehicle.condition,
        },
        marketStats: {
          medianPrice,
          minPrice: minPriceFound,
          maxPrice: maxPriceFound,
          similarCount: vehicle.similarVehicleCount || similarVehicles.length,
          savingsAmount,
          percentBelowMarket: Math.round(percentBelowMarket),
        },
        similarVehicles: similarVehicles.map(v => ({
          id: v.id,
          title: v.title,
          year: v.year,
          make: v.make,
          model: v.model,
          floorplan: v.floorplan,
          price: parseFloat(v.price!.toString()),
          priceDiff: parseFloat(v.price!.toString()) - currentPrice,
          imageUrl: v.imageUrls?.[0] || null,
        }))
      });
    } catch (error) {
      console.error("Market insights error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get similar vehicles for recommendations
  app.get("/api/vehicles/:id/similar", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Fetch the current vehicle to base recommendations on
      const currentVehicle = await storage.getVehicle(id);
      if (!currentVehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }

      // Fetch similarity settings (use defaults if not configured)
      const settingsResult = await db.select().from(similaritySettings).limit(1);
      const settings = settingsResult.length > 0 ? settingsResult[0] : {
        priceRangePercent: 30,
        yearRange: 3,
        maxResults: 24, // Default to 24 for vehicle detail page
        requireExactType: true,
        preferSameMake: true,
        makeWeight: 50,
        priceWeight: 30,
        yearWeight: 20,
      };

      // Use settings for limit (allow query param override for testing)
      const limit = parseInt(req.query.limit as string) || settings.maxResults;

      // Fetch site settings from cache (refresh every minute)
      const now = Date.now();
      if (!siteSettingsCache || (now - siteSettingsCacheTime) > SITE_SETTINGS_CACHE_TTL) {
        const siteSettingsResult = await db.select().from(siteSettings).limit(1);
        siteSettingsCache = {
          showSoldVehicles: siteSettingsResult.length > 0 ? siteSettingsResult[0].showSoldVehicles : false
        };
        siteSettingsCacheTime = now;
      }
      const showSoldVehicles = siteSettingsCache.showSoldVehicles;

      // Build query conditions for similar vehicles
      const conditions: SQL[] = [];
      
      // Exclude the current vehicle
      conditions.push(sql`${vehicles.id} != ${id}`);
      
      // CRITICAL: Must match the same vertical (RV, boat, cycle, atv, auto, snowmobile)
      if (currentVehicle.vertical) {
        conditions.push(eq(vehicles.vertical, currentVehicle.vertical) as SQL);
      }
      
      // Exclude "Call for Price" vehicles (price = 0 or null)
      // Must explicitly check for NOT NULL to avoid COALESCE returning NULL for both-null cases
      conditions.push(
        or(
          sql`(${vehicles.advertisedPrice} IS NOT NULL AND ${vehicles.advertisedPrice}::numeric > 0)`,
          sql`(${vehicles.retailPrice} IS NOT NULL AND ${vehicles.retailPrice}::numeric > 0)`
        ) as SQL
      );
      
      // Exclude vehicles with Unknown make or model (poor data quality)
      conditions.push(sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != 'Unknown'`);
      conditions.push(sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != 'Unknown'`);
      
      // CRITICAL: Only show vehicles with valid images (global filter)
      // Inline conditions instead of hasValidImages() to avoid nested and() issues with Drizzle
      conditions.push(sql`array_length(${vehicles.imageUrls}, 1) >= 2`);
      conditions.push(sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`);
      conditions.push(sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%placeholder%'`);
      conditions.push(sql`LOWER(${vehicles.imageUrls}[1]) NOT LIKE '%via.placeholder.com%'`);
      conditions.push(sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming-soon%'`);
      conditions.push(sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming_soon%'`);
      conditions.push(sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no-image%'`);
      conditions.push(sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no_image%'`);
      conditions.push(sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%noimage%'`);
      
      // CRITICAL: Only show active vehicles (marketplace visibility control)
      conditions.push(eq(vehicles.isActive, true) as SQL);
      
      // Filter by sold status based on site settings
      if (showSoldVehicles) {
        conditions.push(
          or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status),
            and(
              eq(vehicles.status, 'Sold'),
              sql`${vehicles.soldDate} >= NOW() - INTERVAL '10 days'`
            )
          ) as SQL
        );
      } else {
        // Only show in-stock vehicles when sold vehicles are disabled
        conditions.push(
          or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status)
          ) as SQL
        );
      }
      
      // Same vehicle type (if required by settings) - vertical-aware
      // Match on type_id OR fall back to matching on type field if type_id doesn't yield results
      if (settings.requireExactType) {
        const vertical = currentVehicle.vertical;
        let typeIdMatched = false;
        
        if (vertical === 'boat' && currentVehicle.boatTypeId) {
          conditions.push(
            or(
              eq(vehicles.boatTypeId, currentVehicle.boatTypeId),
              and(
                isNull(vehicles.boatTypeId),
                currentVehicle.type ? sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'` : sql`1=1`
              )
            ) as SQL
          );
          typeIdMatched = true;
        } else if (vertical === 'auto' && currentVehicle.autoTypeId) {
          conditions.push(
            or(
              eq(vehicles.autoTypeId, currentVehicle.autoTypeId),
              and(
                isNull(vehicles.autoTypeId),
                currentVehicle.type ? sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'` : sql`1=1`
              )
            ) as SQL
          );
          typeIdMatched = true;
        } else if (vertical === 'cycle' && currentVehicle.cycleTypeId) {
          conditions.push(
            or(
              eq(vehicles.cycleTypeId, currentVehicle.cycleTypeId),
              and(
                isNull(vehicles.cycleTypeId),
                currentVehicle.type ? sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'` : sql`1=1`
              )
            ) as SQL
          );
          typeIdMatched = true;
        } else if (vertical === 'atv' && currentVehicle.atvTypeId) {
          conditions.push(
            or(
              eq(vehicles.atvTypeId, currentVehicle.atvTypeId),
              and(
                isNull(vehicles.atvTypeId),
                currentVehicle.type ? sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'` : sql`1=1`
              )
            ) as SQL
          );
          typeIdMatched = true;
        } else if (vertical === 'snowmobile' && currentVehicle.snowmobileTypeId) {
          conditions.push(
            or(
              eq(vehicles.snowmobileTypeId, currentVehicle.snowmobileTypeId),
              and(
                isNull(vehicles.snowmobileTypeId),
                currentVehicle.type ? sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'` : sql`1=1`
              )
            ) as SQL
          );
          typeIdMatched = true;
        } else if (currentVehicle.rvTypeId) {
          conditions.push(
            or(
              eq(vehicles.rvTypeId, currentVehicle.rvTypeId),
              and(
                isNull(vehicles.rvTypeId),
                currentVehicle.type ? sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'` : sql`1=1`
              )
            ) as SQL
          );
          typeIdMatched = true;
        }
        
        if (!typeIdMatched && currentVehicle.type) {
          // If current vehicle has no type_id, match on type field
          conditions.push(sql`${vehicles.type} ILIKE '%' || ${currentVehicle.type} || '%'`);
        }
      }
      
      // Price range: use configurable percentage
      // Only apply price range filter if current vehicle has a real price (not "Call for Price")
      if (currentVehicle.price && Number(currentVehicle.price) > 0) {
        const priceMultiplier = settings.priceRangePercent / 100;
        const minPrice = Number(currentVehicle.price) * (1 - priceMultiplier);
        const maxPrice = Number(currentVehicle.price) * (1 + priceMultiplier);
        conditions.push(sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric >= ${minPrice}`);
        conditions.push(sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric <= ${maxPrice}`);
      }
      
      // Year range: use configurable range
      if (currentVehicle.year) {
        const minYear = currentVehicle.year - settings.yearRange;
        const maxYear = currentVehicle.year + settings.yearRange;
        conditions.push(gte(vehicles.year, minYear));
        conditions.push(lte(vehicles.year, maxYear));
      }

      // Fetch similar vehicles with dealer info
      const similarVehicles = await db
        .select({
          id: vehicles.id,
          title: vehicles.title,
          stockNumber: vehicles.stockNumber,
          vin: vehicles.vin,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          trim: vehicles.trim,
          price: vehicles.advertisedPrice,
          msrp: vehicles.retailPrice,
          mileage: vehicles.mileage,
          condition: vehicles.condition,
          rvTypeId: vehicles.rvTypeId,
          type: vehicles.type,
          length: vehicles.length,
          imageUrls: vehicles.imageUrls,
          dealerId: vehicles.dealerId,
          dealerName: dealers.name,
          dealerCity: dealers.city,
          dealerState: dealers.state,
          dealerLatitude: dealers.latitude,
          dealerLongitude: dealers.longitude,
        })
        .from(vehicles)
        .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(and(...conditions))
        .orderBy(
          // Prefer same make (if enabled in settings)
          settings.preferSameMake && currentVehicle.make 
            ? sql`CASE WHEN ${vehicles.make} = ${currentVehicle.make} THEN 0 ELSE 1 END`
            : sql`1`,
          // Then by price proximity
          currentVehicle.price
            ? sql`ABS(${vehicles.advertisedPrice}::numeric - ${Number(currentVehicle.price)})`
            : sql`${vehicles.advertisedPrice}::numeric`,
        )
        .limit(limit);

      // Sort images to prioritize front exterior shots for all vehicles
      const vehiclesWithSortedImages = similarVehicles.map(v => ({
        ...v,
        imageUrls: sortVehicleImagesSync(v.imageUrls)
      }));

      res.json({ vehicles: vehiclesWithSortedImages });
    } catch (error) {
      console.error("Get similar vehicles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get available price tiers for shop by price section
  app.get("/api/vehicles/:id/price-tiers", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get current vehicle's condition and type
      const currentVehicle = await db.select({
        condition: vehicles.condition,
        type: vehicles.type,
      }).from(vehicles).where(eq(vehicles.id, id)).limit(1);
      
      if (!currentVehicle.length) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      const { condition, type } = currentVehicle[0];
      
      // Price tiers to check
      const priceTiers = [20000, 40000, 60000, 80000, 100000, 150000, 200000, 250000, 300000];
      
      // Query for each tier to get count
      const tierResults = await Promise.all(
        priceTiers.map(async (tier) => {
          const count = await db
            .select({ count: sql<number>`COUNT(*)::int` })
            .from(vehicles)
            .where(
              and(
                condition ? eq(vehicles.condition, condition) : sql`1=1`,
                type ? sql`${vehicles.type} ILIKE '%' || ${type} || '%'` : sql`1=1`,
                sql`${vehicles.advertisedPrice}::numeric > 0`,
                sql`${vehicles.advertisedPrice}::numeric <= ${tier}`,
                or(
                  eq(vehicles.status, 'In Stock'),
                  isNull(vehicles.status)
                )
              )
            );
          
          return {
            tier,
            count: count[0]?.count || 0,
          };
        })
      );
      
      // Filter to only include tiers with vehicles
      const availableTiers = tierResults.filter(t => t.count > 0);
      
      res.json({ 
        condition: condition || 'Used',
        type: type || 'RV',
        tiers: availableTiers 
      });
    } catch (error) {
      console.error("Get price tiers error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get top makes for a specific vehicle type
  app.get("/api/vehicles/:id/popular-makes", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get current vehicle's type
      const currentVehicle = await db.select({
        type: vehicles.type,
      }).from(vehicles).where(eq(vehicles.id, id)).limit(1);
      
      if (!currentVehicle.length) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      const { type } = currentVehicle[0];
      
      // Query top makes with vehicle count for this type
      const makesQuery = await db
        .select({
          make: vehicles.make,
          count: sql<number>`COUNT(DISTINCT ${vehicles.id})::int`,
        })
        .from(vehicles)
        .where(
          and(
            type ? sql`${vehicles.type} ILIKE '%' || ${type} || '%'` : sql`1=1`,
            sql`${vehicles.advertisedPrice}::numeric > 0`,
            or(
              eq(vehicles.status, 'In Stock'),
              isNull(vehicles.status)
            ),
            isNotNull(vehicles.make),
            sql`${vehicles.make} != 'Unknown'`
          )
        )
        .groupBy(vehicles.make)
        .orderBy(desc(sql`COUNT(DISTINCT ${vehicles.id})`))
        .limit(12);
      
      res.json({ 
        type: type || 'RV',
        makes: makesQuery 
      });
    } catch (error) {
      console.error("Get popular makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get major cities with available vehicles matching type, ordered by distance
  app.get("/api/vehicles/:id/cities", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get current vehicle's type
      const currentVehicle = await db.select({
        type: vehicles.type,
      }).from(vehicles).where(eq(vehicles.id, id)).limit(1);
      
      if (!currentVehicle.length) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      const { type } = currentVehicle[0];
      
      // Get user's zipcode (from user profile or IP mapping)
      let userZipcode = null;
      if (req.session.userId) {
        const user = await storage.getUser(req.session.userId);
        if (user?.zipcode) {
          userZipcode = user.zipcode;
        }
      }
      
      // If no user zipcode, try to get from IP mapping
      if (!userZipcode) {
        const ipMapping = await storage.getIpZipcode(req.ip || '');
        if (ipMapping?.zipcode) {
          userZipcode = ipMapping.zipcode;
        }
      }
      
      // Query major cities with vehicles matching type, with counts
      const citiesQuery = await db
        .select({
          city: dealers.city,
          state: dealers.state,
          latitude: dealers.latitude,
          longitude: dealers.longitude,
          vehicleCount: sql<number>`COUNT(DISTINCT ${vehicles.id})::int`,
          dealerCount: sql<number>`COUNT(DISTINCT ${dealers.id})::int`,
        })
        .from(vehicles)
        .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(
          and(
            type ? sql`${vehicles.type} ILIKE '%' || ${type} || '%'` : sql`1=1`,
            sql`${vehicles.advertisedPrice}::numeric > 0`,
            or(
              eq(vehicles.status, 'In Stock'),
              isNull(vehicles.status)
            ),
            isNotNull(dealers.city),
            isNotNull(dealers.state)
          )
        )
        .groupBy(dealers.city, dealers.state, dealers.latitude, dealers.longitude)
        .having(sql`COUNT(DISTINCT ${vehicles.id}) >= 3`); // Only major cities with at least 3 vehicles
      
      // Sort cities by vehicle count (largest markets first)
      const sortedCities = citiesQuery.sort((a, b) => b.vehicleCount - a.vehicleCount);
      
      // Limit to top 12 major cities
      const topCities = sortedCities.slice(0, 12);
      
      res.json({ 
        type: type || 'RV',
        cities: topCities 
      });
    } catch (error) {
      console.error("Get cities error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // NORMALIZED DATA ROUTES - For filters and dropdowns
  // ============================================================================
  
  // Get all RV types for filter dropdown (with optional vehicle counts) - only shows types with active vehicles
  app.get("/api/rv-types", async (req: Request, res: Response) => {
    try {
      const includeCounts = req.query.includeCounts === 'true';
      const cacheKey = `filters:rv-types:${includeCounts}`;
      
      // Check cache first (30 minute TTL for filter options)
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] RV types');
        res.set('Cache-Control', 'public, max-age=1800');
        return res.json(cached);
      }
      
      // Only return types that have at least one active, visible vehicle
      const activeVehicleCondition = and(
        eq(vehicles.vertical, 'rv'),
        eq(vehicles.isActive, true),
        or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
      );
      
      if (includeCounts) {
        // Fetch types with vehicle counts for home page carousel
        const typesWithCounts = await db
          .select({
            id: rvTypes.id,
            standardName: rvTypes.standardName,
            displayName: rvTypes.displayName,
            category: rvTypes.category,
            searchSlug: rvTypes.searchSlug,
            sortOrder: rvTypes.sortOrder,
            vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
          })
          .from(rvTypes)
          .innerJoin(vehicles, and(eq(vehicles.rvTypeId, rvTypes.id), activeVehicleCondition))
          .groupBy(rvTypes.id, rvTypes.standardName, rvTypes.displayName, rvTypes.category, rvTypes.searchSlug, rvTypes.sortOrder)
          .orderBy(rvTypes.sortOrder, rvTypes.displayName);
        
        const response = { types: typesWithCounts };
        cacheService.set(cacheKey, response, 30 * 60);
        console.log(`[CACHE MISS] RV types with counts - ${typesWithCounts.length} types with active vehicles, cached for 30 minutes`);
        res.set('Cache-Control', 'public, max-age=1800');
        res.json(response);
      } else {
        // Regular fetch without counts for filters - still only types with active vehicles
        const typesWithVehicles = await db
          .selectDistinct({
            id: rvTypes.id,
            standardName: rvTypes.standardName,
            displayName: rvTypes.displayName,
            category: rvTypes.category,
            searchSlug: rvTypes.searchSlug,
            sortOrder: rvTypes.sortOrder,
          })
          .from(rvTypes)
          .innerJoin(vehicles, and(eq(vehicles.rvTypeId, rvTypes.id), activeVehicleCondition))
          .orderBy(rvTypes.sortOrder, rvTypes.displayName);
        
        const response = { types: typesWithVehicles };
        cacheService.set(cacheKey, response, 30 * 60);
        console.log(`[CACHE MISS] RV types - ${typesWithVehicles.length} types with active vehicles, cached for 30 minutes`);
        res.set('Cache-Control', 'public, max-age=1800');
        res.json(response);
      }
    } catch (error) {
      console.error("Get RV types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all RV makes for filter dropdown - only shows makes with active vehicles
  app.get("/api/rv-makes", async (req: Request, res: Response) => {
    try {
      const cacheKey = 'filters:rv-makes';
      
      // Check cache first (30 minute TTL for filter options)
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log('[CACHE HIT] RV makes');
        res.set('Cache-Control', 'public, max-age=1800');
        return res.json(cached);
      }
      
      // Only return makes that have at least one active, visible vehicle
      // This ensures deleted or empty makes don't show in filters
      const makesWithVehicles = await db
        .selectDistinct({
          id: rvMakes.id,
          standardName: rvMakes.standardName,
          displayName: rvMakes.displayName,
          searchSlug: rvMakes.searchSlug,
          sortOrder: rvMakes.sortOrder,
        })
        .from(rvMakes)
        .innerJoin(vehicles, eq(vehicles.rvMakeId, rvMakes.id))
        .where(
          and(
            eq(vehicles.vertical, 'rv'),
            eq(vehicles.isActive, true),
            or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
          )
        )
        .orderBy(rvMakes.sortOrder, rvMakes.displayName);
      
      const response = { makes: makesWithVehicles };
      
      cacheService.set(cacheKey, response, 30 * 60);
      console.log(`[CACHE MISS] RV makes - ${makesWithVehicles.length} makes with active vehicles, cached for 30 minutes`);
      res.set('Cache-Control', 'public, max-age=1800');
      res.json(response);
    } catch (error) {
      console.error("Get RV makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all RV models (for resolution dropdown)
  app.get("/api/rv-models", async (req: Request, res: Response) => {
    try {
      const models = await db
        .select()
        .from(rvModels)
        .orderBy(rvModels.sortOrder, rvModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get all RV models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get models by make ID - only shows models with active vehicles
  app.get("/api/rv-models/:makeId", async (req: Request, res: Response) => {
    try {
      const { makeId } = req.params;
      const cacheKey = `filters:rv-models:${makeId}`;
      
      // Check cache first
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log(`[CACHE HIT] RV models for make ${makeId}`);
        return res.json(cached);
      }
      
      // Only return models that have at least one active, visible vehicle
      const modelsWithVehicles = await db
        .selectDistinct({
          id: rvModels.id,
          rvMakeId: rvModels.rvMakeId,
          standardName: rvModels.standardName,
          displayName: rvModels.displayName,
          searchSlug: rvModels.searchSlug,
          sortOrder: rvModels.sortOrder,
        })
        .from(rvModels)
        .innerJoin(vehicles, eq(vehicles.rvModelId, rvModels.id))
        .where(
          and(
            eq(rvModels.rvMakeId, makeId),
            eq(vehicles.vertical, 'rv'),
            eq(vehicles.isActive, true),
            or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
          )
        )
        .orderBy(rvModels.sortOrder, rvModels.displayName);
      
      const response = { models: modelsWithVehicles };
      cacheService.set(cacheKey, response, 30 * 60);
      console.log(`[CACHE MISS] RV models for make ${makeId} - ${modelsWithVehicles.length} models with active vehicles`);
      res.json(response);
    } catch (error) {
      console.error("Get RV models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all RV floorplans (for resolution dropdown)
  app.get("/api/rv-floorplans", async (req: Request, res: Response) => {
    try {
      const floorplans = await db
        .select()
        .from(rvFloorplans)
        .orderBy(rvFloorplans.sortOrder, rvFloorplans.displayName);
      res.json({ floorplans });
    } catch (error) {
      console.error("Get all RV floorplans error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get floorplans by model ID - only shows floorplans with active vehicles
  app.get("/api/rv-floorplans/:modelId", async (req: Request, res: Response) => {
    try {
      const { modelId } = req.params;
      const cacheKey = `filters:rv-floorplans:${modelId}`;
      
      // Check cache first
      const cached = cacheService.get(cacheKey);
      if (cached) {
        console.log(`[CACHE HIT] RV floorplans for model ${modelId}`);
        return res.json(cached);
      }
      
      // Only return floorplans that have at least one active, visible vehicle
      const floorplansWithVehicles = await db
        .selectDistinct({
          id: rvFloorplans.id,
          rvModelId: rvFloorplans.rvModelId,
          standardName: rvFloorplans.standardName,
          displayName: rvFloorplans.displayName,
          searchSlug: rvFloorplans.searchSlug,
          sortOrder: rvFloorplans.sortOrder,
        })
        .from(rvFloorplans)
        .innerJoin(vehicles, eq(vehicles.rvFloorplanId, rvFloorplans.id))
        .where(
          and(
            eq(rvFloorplans.rvModelId, modelId),
            eq(vehicles.vertical, 'rv'),
            eq(vehicles.isActive, true),
            or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
          )
        )
        .orderBy(rvFloorplans.sortOrder, rvFloorplans.displayName);
      
      const response = { floorplans: floorplansWithVehicles };
      cacheService.set(cacheKey, response, 30 * 60);
      console.log(`[CACHE MISS] RV floorplans for model ${modelId} - ${floorplansWithVehicles.length} floorplans with active vehicles`);
      res.json(response);
    } catch (error) {
      console.error("Get RV floorplans error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get floorplans by make and model name (for public model page)
  app.get("/api/floorplans/by-name/:vertical/:makeName/:modelName", async (req: Request, res: Response) => {
    try {
      const { vertical, makeName, modelName } = req.params;
      
      // Only RVs have normalized floorplans for now
      if (vertical !== 'rv') {
        return res.json({ floorplans: [] });
      }
      
      // Normalize make name - remove common suffixes like "RV", "Inc", etc.
      const normalizedMakeName = makeName
        .replace(/\s+(RV|Inc|LLC|Corp|Co|Corporation)\.?$/i, '')
        .trim();
      
      // First find the model by make and model name (with flexible matching)
      const model = await db
        .select({ id: rvModels.id })
        .from(rvModels)
        .innerJoin(rvMakes, eq(rvModels.rvMakeId, rvMakes.id))
        .where(
          and(
            sql`(
              LOWER(${rvMakes.standardName}) = LOWER(${makeName})
              OR LOWER(${rvMakes.standardName}) = LOWER(${normalizedMakeName})
              OR LOWER(${makeName}) LIKE '%' || LOWER(${rvMakes.standardName}) || '%'
            )`,
            sql`LOWER(${rvModels.standardName}) = LOWER(${modelName})`
          )
        )
        .limit(1);
      
      if (!model.length) {
        return res.json({ floorplans: [] });
      }
      
      // Get all floorplans for this model with inventory counts
      const floorplans = await db
        .select({
          id: rvFloorplans.id,
          standardName: rvFloorplans.standardName,
          displayName: rvFloorplans.displayName,
          searchSlug: rvFloorplans.searchSlug,
          description: rvFloorplans.description,
          imageUrl: rvFloorplans.imageUrl,
          sortOrder: rvFloorplans.sortOrder,
        })
        .from(rvFloorplans)
        .where(eq(rvFloorplans.rvModelId, model[0].id))
        .orderBy(rvFloorplans.sortOrder, rvFloorplans.displayName);
      
      // Get inventory counts and representative images for each floorplan
      const floorplansWithCounts = await Promise.all(
        floorplans.map(async (fp) => {
          // Get count and a representative image from inventory
          const vehicleData = await db
            .select({ 
              count: sql<number>`count(*)`,
            })
            .from(vehicles)
            .where(
              and(
                eq(vehicles.vertical, 'rv'),
                eq(vehicles.isActive, true),
                eq(vehicles.rvFloorplanId, fp.id)
              )
            );
          
          // Get a representative image if floorplan has no dedicated image
          // Prefer using an interior image (typically 2nd-5th in gallery) rather than exterior (1st image)
          let representativeImage = fp.imageUrl;
          if (!representativeImage) {
            // Try to find a vehicle with multiple images so we can pick an interior shot
            const vehicleWithImage = await db
              .select({ imageUrls: vehicles.imageUrls })
              .from(vehicles)
              .where(
                and(
                  eq(vehicles.vertical, 'rv'),
                  eq(vehicles.isActive, true),
                  eq(vehicles.rvFloorplanId, fp.id),
                  sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) > 2`
                )
              )
              .orderBy(sql`array_length(${vehicles.imageUrls}, 1) DESC`)
              .limit(1);
            
            if (vehicleWithImage.length > 0 && vehicleWithImage[0].imageUrls?.length) {
              // Use 3rd image if available (often interior), else 2nd, else 1st
              const images = vehicleWithImage[0].imageUrls;
              representativeImage = images[2] || images[1] || images[0];
            } else {
              // Fallback: try vehicle with any images
              const fallbackVehicle = await db
                .select({ imageUrls: vehicles.imageUrls })
                .from(vehicles)
                .where(
                  and(
                    eq(vehicles.vertical, 'rv'),
                    eq(vehicles.isActive, true),
                    eq(vehicles.rvFloorplanId, fp.id),
                    sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) > 0`
                  )
                )
                .limit(1);
              
              if (fallbackVehicle.length > 0 && fallbackVehicle[0].imageUrls?.length) {
                representativeImage = fallbackVehicle[0].imageUrls[0];
              }
            }
          }
          
          return {
            ...fp,
            imageUrl: representativeImage,
            inventoryCount: Number(vehicleData[0]?.count || 0),
          };
        })
      );
      
      res.json({ floorplans: floorplansWithCounts });
    } catch (error) {
      console.error("Get floorplans by name error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // BOAT NORMALIZED DATA ROUTES
  // ============================================================================
  
  // Get all boat types for filter dropdown (with optional vehicle counts)
  app.get("/api/boat-types", async (req: Request, res: Response) => {
    try {
      const includeCounts = req.query.includeCounts === 'true';
      
      if (includeCounts) {
        // Fetch types with vehicle counts for home page carousel
        // Note: Only counts active boats since only active boats are linked via boatTypeId
        const typesWithCounts = await db
          .select({
            id: boatTypes.id,
            standardName: boatTypes.standardName,
            displayName: boatTypes.displayName,
            category: boatTypes.category,
            searchSlug: boatTypes.searchSlug,
            sortOrder: boatTypes.sortOrder,
            vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
          })
          .from(boatTypes)
          .leftJoin(vehicles, eq(vehicles.boatTypeId, boatTypes.id))
          .groupBy(boatTypes.id, boatTypes.standardName, boatTypes.displayName, boatTypes.category, boatTypes.searchSlug, boatTypes.sortOrder)
          .orderBy(boatTypes.sortOrder, boatTypes.displayName);
        
        res.json({ types: typesWithCounts });
      } else {
        // Regular fetch without counts for filters
        const types = await db.select().from(boatTypes).orderBy(boatTypes.sortOrder, boatTypes.displayName);
        res.json({ types });
      }
    } catch (error) {
      console.error("Get boat types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all boat makes for filter dropdown
  app.get("/api/boat-makes", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(boatMakes).orderBy(boatMakes.sortOrder, boatMakes.displayName);
      res.json({ makes });
    } catch (error) {
      console.error("Get boat makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get models by make ID for boats
  // Get all boat models (for resolution dropdown)
  app.get("/api/boat-models", async (req: Request, res: Response) => {
    try {
      const models = await db
        .select()
        .from(boatModels)
        .orderBy(boatModels.sortOrder, boatModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get all boat models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/boat-models/:makeId", async (req: Request, res: Response) => {
    try {
      const { makeId } = req.params;
      const models = await db
        .select()
        .from(boatModels)
        .where(eq(boatModels.boatMakeId, makeId))
        .orderBy(boatModels.sortOrder, boatModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get boat models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // CYCLE NORMALIZED DATA ROUTES
  // ============================================================================
  
  // Get all cycle types for filter dropdown (with optional vehicle counts)
  app.get("/api/cycle-types", async (req: Request, res: Response) => {
    try {
      const includeCounts = req.query.includeCounts === 'true';
      
      if (includeCounts) {
        // Fetch types with vehicle counts for home page carousel
        // Note: Only counts active cycles since only active cycles are linked via cycleTypeId
        const typesWithCounts = await db
          .select({
            id: cycleTypes.id,
            standardName: cycleTypes.standardName,
            displayName: cycleTypes.displayName,
            category: cycleTypes.category,
            searchSlug: cycleTypes.searchSlug,
            sortOrder: cycleTypes.sortOrder,
            vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
          })
          .from(cycleTypes)
          .leftJoin(vehicles, eq(vehicles.cycleTypeId, cycleTypes.id))
          .groupBy(cycleTypes.id, cycleTypes.standardName, cycleTypes.displayName, cycleTypes.category, cycleTypes.searchSlug, cycleTypes.sortOrder)
          .orderBy(cycleTypes.sortOrder, cycleTypes.displayName);
        
        res.json({ types: typesWithCounts });
      } else {
        // Regular fetch without counts for filters
        const types = await db.select().from(cycleTypes).orderBy(cycleTypes.sortOrder, cycleTypes.displayName);
        res.json({ types });
      }
    } catch (error) {
      console.error("Get cycle types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all cycle makes for filter dropdown
  app.get("/api/cycle-makes", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(cycleMakes).orderBy(cycleMakes.sortOrder, cycleMakes.displayName);
      res.json({ makes });
    } catch (error) {
      console.error("Get cycle makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get models by make ID for cycles
  // Get all cycle models (for resolution dropdown)
  app.get("/api/cycle-models", async (req: Request, res: Response) => {
    try {
      const models = await db
        .select()
        .from(cycleModels)
        .orderBy(cycleModels.sortOrder, cycleModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get all cycle models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/cycle-models/:makeId", async (req: Request, res: Response) => {
    try {
      const { makeId } = req.params;
      const models = await db
        .select()
        .from(cycleModels)
        .where(eq(cycleModels.cycleMakeId, makeId))
        .orderBy(cycleModels.sortOrder, cycleModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get cycle models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // ATV NORMALIZED DATA ROUTES
  // ============================================================================
  
  // Get all atv types for filter dropdown (with optional vehicle counts)
  app.get("/api/atv-types", async (req: Request, res: Response) => {
    try {
      const includeCounts = req.query.includeCounts === 'true';
      
      if (includeCounts) {
        // Fetch types with vehicle counts for home page carousel
        // Note: Only counts active atvs since only active atvs are linked via atvTypeId
        const typesWithCounts = await db
          .select({
            id: atvTypes.id,
            standardName: atvTypes.standardName,
            displayName: atvTypes.displayName,
            category: atvTypes.category,
            searchSlug: atvTypes.searchSlug,
            sortOrder: atvTypes.sortOrder,
            vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
          })
          .from(atvTypes)
          .leftJoin(vehicles, eq(vehicles.atvTypeId, atvTypes.id))
          .groupBy(atvTypes.id, atvTypes.standardName, atvTypes.displayName, atvTypes.category, atvTypes.searchSlug, atvTypes.sortOrder)
          .orderBy(atvTypes.sortOrder, atvTypes.displayName);
        
        res.json({ types: typesWithCounts });
      } else {
        // Regular fetch without counts for filters
        const types = await db.select().from(atvTypes).orderBy(atvTypes.sortOrder, atvTypes.displayName);
        res.json({ types });
      }
    } catch (error) {
      console.error("Get atv types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all atv makes for filter dropdown
  app.get("/api/atv-makes", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(atvMakes).orderBy(atvMakes.sortOrder, atvMakes.displayName);
      res.json({ makes });
    } catch (error) {
      console.error("Get atv makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get models by make ID for atvs
  // Get all ATV models (for resolution dropdown)
  app.get("/api/atv-models", async (req: Request, res: Response) => {
    try {
      const models = await db
        .select()
        .from(atvModels)
        .orderBy(atvModels.sortOrder, atvModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get all ATV models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/atv-models/:makeId", async (req: Request, res: Response) => {
    try {
      const { makeId } = req.params;
      const models = await db
        .select()
        .from(atvModels)
        .where(eq(atvModels.atvMakeId, makeId))
        .orderBy(atvModels.sortOrder, atvModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get atv models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // AUTO NORMALIZED DATA ROUTES
  // ============================================================================
  
  // Get all auto types for filter dropdown (with optional vehicle counts)
  app.get("/api/auto-types", async (req: Request, res: Response) => {
    try {
      const includeCounts = req.query.includeCounts === 'true';
      
      if (includeCounts) {
        // Fetch types with vehicle counts for home page carousel
        // Note: Only counts active autos since only active autos are linked via autoTypeId
        const typesWithCounts = await db
          .select({
            id: autoTypes.id,
            standardName: autoTypes.standardName,
            displayName: autoTypes.displayName,
            category: autoTypes.category,
            searchSlug: autoTypes.searchSlug,
            sortOrder: autoTypes.sortOrder,
            vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
          })
          .from(autoTypes)
          .leftJoin(vehicles, eq(vehicles.autoTypeId, autoTypes.id))
          .groupBy(autoTypes.id, autoTypes.standardName, autoTypes.displayName, autoTypes.category, autoTypes.searchSlug, autoTypes.sortOrder)
          .orderBy(autoTypes.sortOrder, autoTypes.displayName);
        
        res.json({ types: typesWithCounts });
      } else {
        // Regular fetch without counts for filters
        const types = await db.select().from(autoTypes).orderBy(autoTypes.sortOrder, autoTypes.displayName);
        res.json({ types });
      }
    } catch (error) {
      console.error("Get auto types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all auto makes for filter dropdown
  app.get("/api/auto-makes", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(autoMakes).orderBy(autoMakes.sortOrder, autoMakes.displayName);
      res.json({ makes });
    } catch (error) {
      console.error("Get auto makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get models by make ID for autos
  // Get all auto models (for resolution dropdown)
  app.get("/api/auto-models", async (req: Request, res: Response) => {
    try {
      const models = await db
        .select()
        .from(autoModels)
        .orderBy(autoModels.sortOrder, autoModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get all auto models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auto-models/:makeId", async (req: Request, res: Response) => {
    try {
      const { makeId } = req.params;
      const models = await db
        .select()
        .from(autoModels)
        .where(eq(autoModels.autoMakeId, makeId))
        .orderBy(autoModels.sortOrder, autoModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get auto models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // SNOWMOBILE NORMALIZED DATA ROUTES
  // ============================================================================
  
  // Get all snowmobile types for filter dropdown (with optional vehicle counts)
  app.get("/api/snowmobile-types", async (req: Request, res: Response) => {
    try {
      const includeCounts = req.query.includeCounts === 'true';
      
      if (includeCounts) {
        // Fetch types with vehicle counts for home page carousel
        // Note: Only counts active snowmobiles since only active snowmobiles are linked via snowmobileTypeId
        const typesWithCounts = await db
          .select({
            id: snowmobileTypes.id,
            standardName: snowmobileTypes.standardName,
            displayName: snowmobileTypes.displayName,
            category: snowmobileTypes.category,
            searchSlug: snowmobileTypes.searchSlug,
            sortOrder: snowmobileTypes.sortOrder,
            vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
          })
          .from(snowmobileTypes)
          .leftJoin(vehicles, eq(vehicles.snowmobileTypeId, snowmobileTypes.id))
          .groupBy(snowmobileTypes.id, snowmobileTypes.standardName, snowmobileTypes.displayName, snowmobileTypes.category, snowmobileTypes.searchSlug, snowmobileTypes.sortOrder)
          .orderBy(snowmobileTypes.sortOrder, snowmobileTypes.displayName);
        
        res.json({ types: typesWithCounts });
      } else {
        // Regular fetch without counts for filters
        const types = await db.select().from(snowmobileTypes).orderBy(snowmobileTypes.sortOrder, snowmobileTypes.displayName);
        res.json({ types });
      }
    } catch (error) {
      console.error("Get snowmobile types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all snowmobile makes for filter dropdown
  app.get("/api/snowmobile-makes", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(snowmobileMakes).orderBy(snowmobileMakes.sortOrder, snowmobileMakes.displayName);
      res.json({ makes });
    } catch (error) {
      console.error("Get snowmobile makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get models by make ID for snowmobiles
  // Get all snowmobile models (for resolution dropdown)
  app.get("/api/snowmobile-models", async (req: Request, res: Response) => {
    try {
      const models = await db
        .select()
        .from(snowmobileModels)
        .orderBy(snowmobileModels.sortOrder, snowmobileModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get all snowmobile models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/snowmobile-models/:makeId", async (req: Request, res: Response) => {
    try {
      const { makeId } = req.params;
      const models = await db
        .select()
        .from(snowmobileModels)
        .where(eq(snowmobileModels.snowmobileMakeId, makeId))
        .orderBy(snowmobileModels.sortOrder, snowmobileModels.displayName);
      res.json({ models });
    } catch (error) {
      console.error("Get snowmobile models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all boat types with aliases for admin panel
  app.get("/api/boat-types-with-aliases", async (req: Request, res: Response) => {
    try {
      const types = await db.select().from(boatTypes).orderBy(boatTypes.sortOrder, boatTypes.displayName);
      
      // Get aliases for each type
      const typesWithAliases = await Promise.all(
        types.map(async (type) => {
          const aliases = await db
            .select()
            .from(boatTypeAliases)
            .where(eq(boatTypeAliases.boatTypeId, type.id))
            .orderBy(boatTypeAliases.aliasText);
          return { ...type, aliases };
        })
      );

      res.json({ types: typesWithAliases });
    } catch (error) {
      console.error("Get boat types with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all boat makes with aliases for admin panel
  app.get("/api/boat-makes-with-aliases", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(boatMakes).orderBy(boatMakes.sortOrder, boatMakes.displayName);
      
      // Get aliases for each make
      const makesWithAliases = await Promise.all(
        makes.map(async (make) => {
          const aliases = await db
            .select()
            .from(boatMakeAliases)
            .where(eq(boatMakeAliases.boatMakeId, make.id))
            .orderBy(boatMakeAliases.aliasText);
          
          // Get most common type(s) for this make from vehicles
          const typeInfo = await db
            .select({
              typeId: vehicles.boatTypeId,
              typeName: boatTypes.displayName,
              count: sql<number>`count(*)::int`,
            })
            .from(vehicles)
            .leftJoin(boatTypes, eq(vehicles.boatTypeId, boatTypes.id))
            .where(eq(vehicles.boatMakeId, make.id))
            .groupBy(vehicles.boatTypeId, boatTypes.displayName)
            .orderBy(sql`count(*) DESC`)
            .limit(3);
          
          const typeNames = typeInfo
            .filter(t => t.typeName)
            .map(t => t.typeName);
          
          return { 
            ...make, 
            aliases,
            types: typeNames.length > 0 ? typeNames : null
          };
        })
      );

      res.json({ makes: makesWithAliases });
    } catch (error) {
      console.error("Get boat makes with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all boat models with aliases for admin panel
  app.get("/api/boat-models-with-aliases", async (req: Request, res: Response) => {
    try {
      const makeId = req.query.makeId as string | undefined;
      
      let modelsQuery = db.select().from(boatModels).orderBy(boatModels.sortOrder, boatModels.displayName);
      if (makeId) {
        modelsQuery = modelsQuery.where(eq(boatModels.boatMakeId, makeId)) as any;
      }
      
      const models = await modelsQuery;
      
      // Get aliases for each model
      const modelsWithAliases = await Promise.all(
        models.map(async (model) => {
          const aliases = await db
            .select()
            .from(boatModelAliases)
            .where(eq(boatModelAliases.boatModelId, model.id))
            .orderBy(boatModelAliases.aliasText);
          return { ...model, aliases };
        })
      );

      res.json({ models: modelsWithAliases });
    } catch (error) {
      console.error("Get boat models with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all auto types with aliases for admin panel
  app.get("/api/auto-types-with-aliases", async (req: Request, res: Response) => {
    try {
      const types = await db.select().from(autoTypes).orderBy(autoTypes.sortOrder, autoTypes.displayName);
      
      const typesWithAliases = await Promise.all(
        types.map(async (type) => {
          const aliases = await db
            .select()
            .from(autoTypeAliases)
            .where(eq(autoTypeAliases.autoTypeId, type.id))
            .orderBy(autoTypeAliases.aliasText);
          return { ...type, aliases };
        })
      );

      res.json({ types: typesWithAliases });
    } catch (error) {
      console.error("Get auto types with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all auto makes with aliases for admin panel
  app.get("/api/auto-makes-with-aliases", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(autoMakes).orderBy(autoMakes.sortOrder, autoMakes.displayName);
      
      const makesWithAliases = await Promise.all(
        makes.map(async (make) => {
          const aliases = await db
            .select()
            .from(autoMakeAliases)
            .where(eq(autoMakeAliases.autoMakeId, make.id))
            .orderBy(autoMakeAliases.aliasText);
          
          // Get most common type(s) for this make from vehicles
          const typeInfo = await db
            .select({
              typeId: vehicles.autoTypeId,
              typeName: autoTypes.displayName,
              count: sql<number>`count(*)::int`,
            })
            .from(vehicles)
            .leftJoin(autoTypes, eq(vehicles.autoTypeId, autoTypes.id))
            .where(eq(vehicles.autoMakeId, make.id))
            .groupBy(vehicles.autoTypeId, autoTypes.displayName)
            .orderBy(sql`count(*) DESC`)
            .limit(3);
          
          const typeNames = typeInfo
            .filter(t => t.typeName)
            .map(t => t.typeName);
          
          return { 
            ...make, 
            aliases,
            types: typeNames.length > 0 ? typeNames : null
          };
        })
      );

      res.json({ makes: makesWithAliases });
    } catch (error) {
      console.error("Get auto makes with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all auto models with aliases for admin panel
  app.get("/api/auto-models-with-aliases", async (req: Request, res: Response) => {
    try {
      const makeId = req.query.makeId as string | undefined;
      
      let modelsQuery = db.select().from(autoModels).orderBy(autoModels.sortOrder, autoModels.displayName);
      if (makeId) {
        modelsQuery = modelsQuery.where(eq(autoModels.autoMakeId, makeId)) as any;
      }
      
      const models = await modelsQuery;
      
      const modelsWithAliases = await Promise.all(
        models.map(async (model) => {
          const aliases = await db
            .select()
            .from(autoModelAliases)
            .where(eq(autoModelAliases.autoModelId, model.id))
            .orderBy(autoModelAliases.aliasText);
          return { ...model, aliases };
        })
      );

      res.json({ models: modelsWithAliases });
    } catch (error) {
      console.error("Get auto models with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all cycle types with aliases for admin panel
  app.get("/api/cycle-types-with-aliases", async (req: Request, res: Response) => {
    try {
      const types = await db.select().from(cycleTypes).orderBy(cycleTypes.sortOrder, cycleTypes.displayName);
      
      const typesWithAliases = await Promise.all(
        types.map(async (type) => {
          const aliases = await db
            .select()
            .from(cycleTypeAliases)
            .where(eq(cycleTypeAliases.cycleTypeId, type.id))
            .orderBy(cycleTypeAliases.aliasText);
          return { ...type, aliases };
        })
      );

      res.json({ types: typesWithAliases });
    } catch (error) {
      console.error("Get cycle types with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all cycle makes with aliases for admin panel
  app.get("/api/cycle-makes-with-aliases", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(cycleMakes).orderBy(cycleMakes.sortOrder, cycleMakes.displayName);
      
      const makesWithAliases = await Promise.all(
        makes.map(async (make) => {
          const aliases = await db
            .select()
            .from(cycleMakeAliases)
            .where(eq(cycleMakeAliases.cycleMakeId, make.id))
            .orderBy(cycleMakeAliases.aliasText);
          
          // Get most common type(s) for this make from vehicles
          const typeInfo = await db
            .select({
              typeId: vehicles.cycleTypeId,
              typeName: cycleTypes.displayName,
              count: sql<number>`count(*)::int`,
            })
            .from(vehicles)
            .leftJoin(cycleTypes, eq(vehicles.cycleTypeId, cycleTypes.id))
            .where(eq(vehicles.cycleMakeId, make.id))
            .groupBy(vehicles.cycleTypeId, cycleTypes.displayName)
            .orderBy(sql`count(*) DESC`)
            .limit(3);
          
          const typeNames = typeInfo
            .filter(t => t.typeName)
            .map(t => t.typeName);
          
          return { 
            ...make, 
            aliases,
            types: typeNames.length > 0 ? typeNames : null
          };
        })
      );

      res.json({ makes: makesWithAliases });
    } catch (error) {
      console.error("Get cycle makes with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all cycle models with aliases for admin panel
  app.get("/api/cycle-models-with-aliases", async (req: Request, res: Response) => {
    try {
      const makeId = req.query.makeId as string | undefined;
      
      let modelsQuery = db.select().from(cycleModels).orderBy(cycleModels.sortOrder, cycleModels.displayName);
      if (makeId) {
        modelsQuery = modelsQuery.where(eq(cycleModels.cycleMakeId, makeId)) as any;
      }
      
      const models = await modelsQuery;
      
      const modelsWithAliases = await Promise.all(
        models.map(async (model) => {
          const aliases = await db
            .select()
            .from(cycleModelAliases)
            .where(eq(cycleModelAliases.cycleModelId, model.id))
            .orderBy(cycleModelAliases.aliasText);
          return { ...model, aliases };
        })
      );

      res.json({ models: modelsWithAliases });
    } catch (error) {
      console.error("Get cycle models with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all ATV types with aliases for admin panel
  app.get("/api/atv-types-with-aliases", async (req: Request, res: Response) => {
    try {
      const types = await db.select().from(atvTypes).orderBy(atvTypes.sortOrder, atvTypes.displayName);
      
      const typesWithAliases = await Promise.all(
        types.map(async (type) => {
          const aliases = await db
            .select()
            .from(atvTypeAliases)
            .where(eq(atvTypeAliases.atvTypeId, type.id))
            .orderBy(atvTypeAliases.aliasText);
          return { ...type, aliases };
        })
      );

      res.json({ types: typesWithAliases });
    } catch (error) {
      console.error("Get ATV types with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all ATV makes with aliases for admin panel
  app.get("/api/atv-makes-with-aliases", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(atvMakes).orderBy(atvMakes.sortOrder, atvMakes.displayName);
      
      const makesWithAliases = await Promise.all(
        makes.map(async (make) => {
          const aliases = await db
            .select()
            .from(atvMakeAliases)
            .where(eq(atvMakeAliases.atvMakeId, make.id))
            .orderBy(atvMakeAliases.aliasText);
          
          // Get most common type(s) for this make from vehicles
          const typeInfo = await db
            .select({
              typeId: vehicles.atvTypeId,
              typeName: atvTypes.displayName,
              count: sql<number>`count(*)::int`,
            })
            .from(vehicles)
            .leftJoin(atvTypes, eq(vehicles.atvTypeId, atvTypes.id))
            .where(eq(vehicles.atvMakeId, make.id))
            .groupBy(vehicles.atvTypeId, atvTypes.displayName)
            .orderBy(sql`count(*) DESC`)
            .limit(3);
          
          const typeNames = typeInfo
            .filter(t => t.typeName)
            .map(t => t.typeName);
          
          return { 
            ...make, 
            aliases,
            types: typeNames.length > 0 ? typeNames : null
          };
        })
      );

      res.json({ makes: makesWithAliases });
    } catch (error) {
      console.error("Get ATV makes with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all ATV models with aliases for admin panel
  app.get("/api/atv-models-with-aliases", async (req: Request, res: Response) => {
    try {
      const makeId = req.query.makeId as string | undefined;
      
      let modelsQuery = db.select().from(atvModels).orderBy(atvModels.sortOrder, atvModels.displayName);
      if (makeId) {
        modelsQuery = modelsQuery.where(eq(atvModels.atvMakeId, makeId)) as any;
      }
      
      const models = await modelsQuery;
      
      const modelsWithAliases = await Promise.all(
        models.map(async (model) => {
          const aliases = await db
            .select()
            .from(atvModelAliases)
            .where(eq(atvModelAliases.atvModelId, model.id))
            .orderBy(atvModelAliases.aliasText);
          return { ...model, aliases };
        })
      );

      res.json({ models: modelsWithAliases });
    } catch (error) {
      console.error("Get ATV models with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all snowmobile types with aliases for admin panel
  app.get("/api/snowmobile-types-with-aliases", async (req: Request, res: Response) => {
    try {
      const types = await db.select().from(snowmobileTypes).orderBy(snowmobileTypes.sortOrder, snowmobileTypes.displayName);
      
      const typesWithAliases = await Promise.all(
        types.map(async (type) => {
          const aliases = await db
            .select()
            .from(snowmobileTypeAliases)
            .where(eq(snowmobileTypeAliases.snowmobileTypeId, type.id))
            .orderBy(snowmobileTypeAliases.aliasText);
          return { ...type, aliases };
        })
      );

      res.json({ types: typesWithAliases });
    } catch (error) {
      console.error("Get snowmobile types with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all snowmobile makes with aliases for admin panel
  app.get("/api/snowmobile-makes-with-aliases", async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(snowmobileMakes).orderBy(snowmobileMakes.sortOrder, snowmobileMakes.displayName);
      
      const makesWithAliases = await Promise.all(
        makes.map(async (make) => {
          const aliases = await db
            .select()
            .from(snowmobileMakeAliases)
            .where(eq(snowmobileMakeAliases.snowmobileMakeId, make.id))
            .orderBy(snowmobileMakeAliases.aliasText);
          
          // Get most common type(s) for this make from vehicles
          const typeInfo = await db
            .select({
              typeId: vehicles.snowmobileTypeId,
              typeName: snowmobileTypes.displayName,
              count: sql<number>`count(*)::int`,
            })
            .from(vehicles)
            .leftJoin(snowmobileTypes, eq(vehicles.snowmobileTypeId, snowmobileTypes.id))
            .where(eq(vehicles.snowmobileMakeId, make.id))
            .groupBy(vehicles.snowmobileTypeId, snowmobileTypes.displayName)
            .orderBy(sql`count(*) DESC`)
            .limit(3);
          
          const typeNames = typeInfo
            .filter(t => t.typeName)
            .map(t => t.typeName);
          
          return { 
            ...make, 
            aliases,
            types: typeNames.length > 0 ? typeNames : null
          };
        })
      );

      res.json({ makes: makesWithAliases });
    } catch (error) {
      console.error("Get snowmobile makes with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all snowmobile models with aliases for admin panel
  app.get("/api/snowmobile-models-with-aliases", async (req: Request, res: Response) => {
    try {
      const makeId = req.query.makeId as string | undefined;
      
      let modelsQuery = db.select().from(snowmobileModels).orderBy(snowmobileModels.sortOrder, snowmobileModels.displayName);
      if (makeId) {
        modelsQuery = modelsQuery.where(eq(snowmobileModels.snowmobileMakeId, makeId)) as any;
      }
      
      const models = await modelsQuery;
      
      const modelsWithAliases = await Promise.all(
        models.map(async (model) => {
          const aliases = await db
            .select()
            .from(snowmobileModelAliases)
            .where(eq(snowmobileModelAliases.snowmobileModelId, model.id))
            .orderBy(snowmobileModelAliases.aliasText);
          return { ...model, aliases };
        })
      );

      res.json({ models: modelsWithAliases });
    } catch (error) {
      console.error("Get snowmobile models with aliases error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all filterable attribute definitions for dynamic filters
  app.get("/api/filterable-attributes", async (req: Request, res: Response) => {
    try {
      const attributes = await db
        .select()
        .from(attributeDefinitions)
        .where(eq(attributeDefinitions.isFilterable, true))
        .orderBy(attributeDefinitions.label);
      
      res.json({ attributes });
    } catch (error) {
      console.error("Get filterable attributes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get normalized filter fields for a specific vertical
  app.get("/api/normalized-filters/:vertical", async (req: Request, res: Response) => {
    try {
      const { vertical } = req.params;
      
      // Map vertical to the correct enabled_for column
      const verticalColumnMap: Record<string, any> = {
        rv: fieldVisibility.enabledForRv,
        boat: fieldVisibility.enabledForBoat,
        cycle: fieldVisibility.enabledForCycle,
        atv: fieldVisibility.enabledForAtv,
        auto: fieldVisibility.enabledForAuto,
        snowmobile: fieldVisibility.enabledForSnowmobile,
      };
      
      const enabledColumn = verticalColumnMap[vertical];
      if (!enabledColumn) {
        return res.status(400).json({ error: "Invalid vertical" });
      }
      
      // Get fields that are marked as normalized filters AND enabled for this vertical
      const filters = await db
        .select({
          id: fieldVisibility.id,
          fieldName: fieldVisibility.fieldName,
          displayLabel: fieldVisibility.displayLabel,
          fieldCategory: fieldVisibility.fieldCategory,
          fieldOrder: fieldVisibility.fieldOrder,
          isCustomField: fieldVisibility.isCustomField,
          filterType: fieldVisibility.filterType,
        })
        .from(fieldVisibility)
        .where(and(
          eq(fieldVisibility.isNormalizedFilter, true),
          eq(enabledColumn, true)
        ))
        .orderBy(fieldVisibility.fieldCategory, fieldVisibility.fieldOrder);
      
      res.json({ filters });
    } catch (error) {
      console.error("Get normalized filters error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get filter facet counts
  app.get("/api/filter-counts", async (req: Request, res: Response) => {
    try {
      const parseArray = (param: any): string[] => {
        if (!param) return [];
        if (Array.isArray(param)) return param;
        return param.split(',').filter((v: string) => v.trim());
      };
      
      const vehicleTypes = parseArray(req.query.vehicleTypes);
      const makes = parseArray(req.query.makes);
      const models = parseArray(req.query.models);
      const floorplans = parseArray(req.query.floorplans);
      const condition = parseArray(req.query.condition);
      const fuelType = parseArray(req.query.fuelType);
      
      const minPrice = req.query.minPrice ? parseInt(req.query.minPrice as string) : undefined;
      const maxPrice = req.query.maxPrice ? parseInt(req.query.maxPrice as string) : undefined;
      const minYear = req.query.minYear ? parseInt(req.query.minYear as string) : undefined;
      const maxYear = req.query.maxYear ? parseInt(req.query.maxYear as string) : undefined;
      
      const zipcode = req.query.zipcode as string | undefined;
      const distance = req.query.distance ? parseFloat(req.query.distance as string) : undefined;

      // Get user location for distance filtering if zipcode is provided
      let userLat: number | undefined;
      let userLng: number | undefined;
      
      if (zipcode) {
        try {
          const geocodeResponse = await fetch(`https://api.zippopotam.us/us/${zipcode}`);
          if (geocodeResponse.ok) {
            const geocodeData = await geocodeResponse.json();
            if (geocodeData.places && geocodeData.places.length > 0) {
              userLat = parseFloat(geocodeData.places[0].latitude);
              userLng = parseFloat(geocodeData.places[0].longitude);
            }
          }
        } catch (err) {
          console.error("Geocoding error in filter-counts:", err);
        }
      }

      // Get vertical parameter
      const vertical = req.query.vertical as string | undefined;
      
      // Helper to build base conditions (excluding the facet being counted)
      const buildBaseConditions = (excludeFacet?: string) => {
        const conditions: any[] = [];
        
        // Add vertical filter
        if (vertical) {
          conditions.push(eq(vehicles.vertical, vertical));
        } else {
          conditions.push(eq(vehicles.vertical, 'rv'));
        }
        
        // CRITICAL: Only count vehicles with valid images (matches search query)
        conditions.push(hasValidImages());
        
        // CRITICAL: Only count active vehicles (matches search query)
        conditions.push(eq(vehicles.isActive, true));
        
        // CRITICAL: Only count vehicles with pricing (matches search query)
        conditions.push(
          or(
            sql`${vehicles.advertisedPrice}::numeric > 0`,
            sql`${vehicles.retailPrice}::numeric > 0`
          )
        );
        
        // Show in-stock vehicles and sold vehicles from last 10 days
        conditions.push(
          or(
            eq(vehicles.status, 'In Stock'),
            isNull(vehicles.status),
            and(
              eq(vehicles.status, 'Sold'),
              sql`${vehicles.soldDate} >= NOW() - INTERVAL '10 days'`
            )
          )
        );
        
        // CRITICAL: Require normalized type_id for each vertical (matches /api/vehicles endpoint)
        // RVs also require floorplan_id
        const effectiveVertical = (vertical || 'rv').toLowerCase();
        if (effectiveVertical === 'rv') {
          conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
          conditions.push(sql`${vehicles.rvFloorplanId} IS NOT NULL`);
        } else if (effectiveVertical === 'boat') {
          conditions.push(sql`${vehicles.boatTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'auto') {
          conditions.push(sql`${vehicles.autoTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'cycle') {
          conditions.push(sql`${vehicles.cycleTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'atv') {
          conditions.push(sql`${vehicles.atvTypeId} IS NOT NULL`);
        } else if (effectiveVertical === 'snowmobile') {
          conditions.push(sql`${vehicles.snowmobileTypeId} IS NOT NULL`);
        }
        
        // Type filter - use vertical-specific column
        if (excludeFacet !== 'vehicleTypes' && vehicleTypes.length > 0) {
          if (vertical === 'rv' || !vertical) {
            conditions.push(inArray(vehicles.rvTypeId, vehicleTypes));
          } else if (vertical === 'boat') {
            conditions.push(inArray(vehicles.boatTypeId, vehicleTypes));
          } else if (vertical === 'auto') {
            conditions.push(inArray(vehicles.autoTypeId, vehicleTypes));
          } else if (vertical === 'cycle') {
            conditions.push(inArray(vehicles.cycleTypeId, vehicleTypes));
          } else if (vertical === 'atv') {
            conditions.push(inArray(vehicles.atvTypeId, vehicleTypes));
          } else if (vertical === 'snowmobile') {
            conditions.push(inArray(vehicles.snowmobileTypeId, vehicleTypes));
          }
        }
        
        // Make filter - use vertical-specific column
        if (excludeFacet !== 'makes' && makes.length > 0) {
          if (vertical === 'rv' || !vertical) {
            conditions.push(inArray(vehicles.rvMakeId, makes));
          } else if (vertical === 'boat') {
            conditions.push(inArray(vehicles.boatMakeId, makes));
          } else if (vertical === 'auto') {
            conditions.push(inArray(vehicles.autoMakeId, makes));
          } else if (vertical === 'cycle') {
            conditions.push(inArray(vehicles.cycleMakeId, makes));
          } else if (vertical === 'atv') {
            conditions.push(inArray(vehicles.atvMakeId, makes));
          } else if (vertical === 'snowmobile') {
            conditions.push(inArray(vehicles.snowmobileMakeId, makes));
          }
        }
        
        // Model filter - use vertical-specific column
        if (excludeFacet !== 'models' && models.length > 0) {
          if (vertical === 'rv' || !vertical) {
            conditions.push(inArray(vehicles.rvModelId, models));
          } else if (vertical === 'boat') {
            conditions.push(inArray(vehicles.boatModelId, models));
          } else if (vertical === 'auto') {
            conditions.push(inArray(vehicles.autoModelId, models));
          } else if (vertical === 'cycle') {
            conditions.push(inArray(vehicles.cycleModelId, models));
          } else if (vertical === 'atv') {
            conditions.push(inArray(vehicles.atvModelId, models));
          } else if (vertical === 'snowmobile') {
            conditions.push(inArray(vehicles.snowmobileModelId, models));
          }
        }
        
        // Floorplan filter - only for RV
        if (excludeFacet !== 'floorplans' && floorplans.length > 0 && (vertical === 'rv' || !vertical)) {
          conditions.push(inArray(vehicles.rvFloorplanId, floorplans));
        }
        
        if (excludeFacet !== 'condition' && condition.length > 0) {
          conditions.push(inArray(vehicles.condition, condition));
        }
        if (excludeFacet !== 'fuelType' && fuelType.length > 0) {
          conditions.push(inArray(vehicles.fuelType, fuelType));
        }
        if (minPrice !== undefined) {
          conditions.push(sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric >= ${minPrice}`);
        }
        if (maxPrice !== undefined) {
          conditions.push(sql`COALESCE(${vehicles.advertisedPrice}, ${vehicles.retailPrice})::numeric <= ${maxPrice}`);
        }
        if (minYear !== undefined) {
          conditions.push(gte(vehicles.year, minYear));
        }
        if (maxYear !== undefined) {
          conditions.push(lte(vehicles.year, maxYear));
        }
        
        return conditions;
      };
      
      // Helper to filter results by distance if user location is provided
      const filterByDistance = (results: any[]) => {
        if (!userLat || !userLng || !distance) return results;
        
        return results.filter((item: any) => {
          if (!item.dealerLatitude || !item.dealerLongitude) return false;
          const dealerLat = typeof item.dealerLatitude === 'string' ? parseFloat(item.dealerLatitude) : item.dealerLatitude;
          const dealerLng = typeof item.dealerLongitude === 'string' ? parseFloat(item.dealerLongitude) : item.dealerLongitude;
          const dist = calculateDistance(userLat!, userLng!, dealerLat, dealerLng);
          return dist <= distance;
        });
      };

      // Get vertical-specific column for type counts
      const getTypeColumn = () => {
        if (vertical === 'boat') return vehicles.boatTypeId;
        if (vertical === 'auto') return vehicles.autoTypeId;
        if (vertical === 'cycle') return vehicles.cycleTypeId;
        if (vertical === 'atv') return vehicles.atvTypeId;
        if (vertical === 'snowmobile') return vehicles.snowmobileTypeId;
        return vehicles.rvTypeId;
      };
      
      // Get vertical-specific column for make counts
      const getMakeColumn = () => {
        if (vertical === 'boat') return vehicles.boatMakeId;
        if (vertical === 'auto') return vehicles.autoMakeId;
        if (vertical === 'cycle') return vehicles.cycleMakeId;
        if (vertical === 'atv') return vehicles.atvMakeId;
        if (vertical === 'snowmobile') return vehicles.snowmobileMakeId;
        return vehicles.rvMakeId;
      };
      
      // Get vertical-specific column for model counts
      const getModelColumn = () => {
        if (vertical === 'boat') return vehicles.boatModelId;
        if (vertical === 'auto') return vehicles.autoModelId;
        if (vertical === 'cycle') return vehicles.cycleModelId;
        if (vertical === 'atv') return vehicles.atvModelId;
        if (vertical === 'snowmobile') return vehicles.snowmobileModelId;
        return vehicles.rvModelId;
      };

      const typeColumn = getTypeColumn();
      const makeColumn = getMakeColumn();
      const modelColumn = getModelColumn();

      // Count by Type (vertical-specific)
      const typeCounts = await db
        .select({
          id: typeColumn,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...buildBaseConditions('vehicleTypes')))
        .groupBy(typeColumn);

      // Count by Make (vertical-specific)
      const makeCounts = await db
        .select({
          id: makeColumn,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...buildBaseConditions('makes')))
        .groupBy(makeColumn);

      // Count by Model (vertical-specific)
      const modelCounts = await db
        .select({
          id: modelColumn,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...buildBaseConditions('models')))
        .groupBy(modelColumn);

      // Count by Floorplan
      const floorplanCounts = await db
        .select({
          id: vehicles.rvFloorplanId,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...buildBaseConditions('floorplans')))
        .groupBy(vehicles.rvFloorplanId);

      // Count by Condition
      const conditionCounts = await db
        .select({
          condition: vehicles.condition,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...buildBaseConditions('condition')))
        .groupBy(vehicles.condition);

      // Count by Fuel Type
      const fuelTypeCounts = await db
        .select({
          fuelType: vehicles.fuelType,
          count: sql<number>`count(*)::int`
        })
        .from(vehicles)
        .where(and(...buildBaseConditions('fuelType')))
        .groupBy(vehicles.fuelType);

      res.json({
        vehicleTypes: typeCounts.reduce((acc: Record<string, number>, item) => {
          if (item.id) acc[item.id] = item.count;
          return acc;
        }, {}),
        makes: makeCounts.reduce((acc: Record<string, number>, item) => {
          if (item.id) acc[item.id] = item.count;
          return acc;
        }, {}),
        models: modelCounts.reduce((acc: Record<string, number>, item) => {
          if (item.id) acc[item.id] = item.count;
          return acc;
        }, {}),
        floorplans: floorplanCounts.reduce((acc: Record<string, number>, item) => {
          if (item.id) acc[item.id] = item.count;
          return acc;
        }, {}),
        condition: conditionCounts.reduce((acc: Record<string, number>, item) => {
          if (item.condition) acc[item.condition] = item.count;
          return acc;
        }, {}),
        fuelType: fuelTypeCounts.reduce((acc: Record<string, number>, item) => {
          if (item.fuelType) acc[item.fuelType] = item.count;
          return acc;
        }, {}),
      });
    } catch (error) {
      console.error("Get filter counts error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // ADMIN NORMALIZATION ROUTES
  // ============================================================================

  // One-time migration: Normalize all existing vehicles (TEMP: auth removed for migration)
  app.post("/api/admin/normalize-all-vehicles", async (req: Request, res: Response) => {
    try {
      console.log('Starting normalization of all existing vehicles...');
      
      // Get all vehicles
      const allVehicles = await db.select().from(vehicles);
      console.log(`Found ${allVehicles.length} vehicles to normalize`);
      
      let normalized = 0;
      let skipped = 0;
      
      for (const vehicle of allVehicles) {
        // Normalize type (returns ID string)
        const normalizedTypeId = vehicle.type ? await normalizationService.normalizeType(vehicle.type) : null;
        
        // Normalize make (returns ID string)
        const normalizedMakeId = vehicle.make ? await normalizationService.normalizeMake(vehicle.make) : null;
        
        // Normalize model (needs make ID, returns ID string)
        let normalizedModelId = null;
        if (vehicle.model && normalizedMakeId) {
          normalizedModelId = await normalizationService.normalizeModel(vehicle.model, normalizedMakeId);
        }
        
        // Update vehicle if any normalization occurred
        if (normalizedTypeId || normalizedMakeId || normalizedModelId) {
          await db.update(vehicles)
            .set({
              rvTypeId: normalizedTypeId || vehicle.rvTypeId,
              rvMakeId: normalizedMakeId || vehicle.rvMakeId,
              rvModelId: normalizedModelId || vehicle.rvModelId,
            })
            .where(eq(vehicles.id, vehicle.id));
          
          normalized++;
        } else {
          skipped++;
        }
        
        // Log progress every 100 vehicles
        if ((normalized + skipped) % 100 === 0) {
          console.log(`Progress: ${normalized + skipped}/${allVehicles.length} vehicles processed`);
        }
      }
      
      console.log(`Normalization complete! Normalized: ${normalized}, Skipped: ${skipped}`);
      res.json({ 
        success: true, 
        message: `Normalized ${normalized} vehicles, skipped ${skipped}`,
        normalized,
        skipped,
        total: allVehicles.length
      });
    } catch (error) {
      console.error('Normalize all vehicles error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Migration: Normalize boats from extended attributes (TEMP: auth removed for migration)
  app.post("/api/admin/normalize-boats-from-attributes", async (req: Request, res: Response) => {
    try {
      console.log('[BOAT MIGRATION] Starting boat normalization from extended attributes...');
      
      // Get all boats with their extended attributes
      const boatsWithAttributes = await db
        .select({
          vehicleId: vehicles.id,
          make: vehicles.make,
          model: vehicles.model,
          boatType: vehicleExtendedAttributes.value,
          attributeName: attributeDefinitions.name,
        })
        .from(vehicles)
        .leftJoin(vehicleExtendedAttributes, eq(vehicles.id, vehicleExtendedAttributes.vehicleId))
        .leftJoin(attributeDefinitions, eq(vehicleExtendedAttributes.attributeId, attributeDefinitions.id))
        .where(
          and(
            eq(vehicles.vertical, 'boat'),
            eq(attributeDefinitions.name, 'Boat Type')
          )
        );

      console.log(`[BOAT MIGRATION] Found ${boatsWithAttributes.length} boats with Boat Type attribute`);
      
      let normalized = 0;
      let skipped = 0;
      let errors = 0;
      
      for (const boat of boatsWithAttributes) {
        try {
          // Normalize boat type from extended attribute
          const normalizedTypeId = boat.boatType 
            ? await normalizationService.normalizeBoatType(boat.boatType) 
            : null;
          
          // Normalize make
          const normalizedMakeId = boat.make 
            ? await normalizationService.normalizeBoatMake(boat.make) 
            : null;
          
          // Normalize model
          let normalizedModelId = null;
          if (boat.model && normalizedMakeId) {
            normalizedModelId = await normalizationService.normalizeBoatModel(boat.model, normalizedMakeId);
          }
          
          // Update boat with normalized IDs and fix the core type field
          await db.update(vehicles)
            .set({
              boatTypeId: normalizedTypeId,
              boatMakeId: normalizedMakeId,
              boatModelId: normalizedModelId,
              // Fix the core type field to use the extended attribute value
              type: boat.boatType || vehicles.type,
            })
            .where(eq(vehicles.id, boat.vehicleId));
          
          normalized++;
          
          if (normalized % 50 === 0) {
            console.log(`[BOAT MIGRATION] Progress: ${normalized}/${boatsWithAttributes.length} boats normalized`);
          }
        } catch (error) {
          console.error(`[BOAT MIGRATION] Error normalizing boat ${boat.vehicleId}:`, error);
          errors++;
          skipped++;
        }
      }
      
      console.log(`[BOAT MIGRATION] Complete! Normalized: ${normalized}, Skipped: ${skipped}, Errors: ${errors}`);
      res.json({ 
        success: true, 
        message: `Normalized ${normalized} boats from extended attributes`,
        normalized,
        skipped,
        errors,
        total: boatsWithAttributes.length
      });
    } catch (error) {
      console.error('[BOAT MIGRATION] Fatal error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get unmatched values for admin review
  app.get("/api/admin/unmatched-values", requireAdmin, async (req: Request, res: Response) => {
    try {
      const vertical = req.query.vertical as string | undefined;
      const entityType = req.query.entityType as string | undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      
      // If no vertical specified, fetch from all verticals
      const values = await normalizationService.getUnmatchedValues(vertical, entityType, limit);
      res.json({ values });
    } catch (error) {
      console.error("Get unmatched values error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Resolve an unmatched value
  app.post("/api/admin/unmatched-values/:id/resolve", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { resolvedToId } = req.body;
      
      if (!resolvedToId) {
        return res.status(400).json({ error: "resolvedToId is required" });
      }
      
      await normalizationService.resolveUnmatched(id, resolvedToId);
      
      // Invalidate cache since normalization data changed
      cacheService.invalidateAll();
      console.log('[Cache] Invalidated all cache after resolving unmatched value');
      
      res.json({ message: "Unmatched value resolved successfully" });
    } catch (error) {
      console.error("Resolve unmatched value error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get vehicles by alias value (for viewing records associated with an alias)
  app.get("/api/admin/vehicles-by-alias", requireAdmin, async (req: Request, res: Response) => {
    try {
      const vertical = req.query.vertical as string;
      const entityType = req.query.entityType as string; // 'type', 'make', 'model', 'floorplan'
      const aliasValue = req.query.aliasValue as string;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      
      if (!vertical || !entityType || !aliasValue) {
        return res.status(400).json({ error: "vertical, entityType, and aliasValue are required" });
      }
      
      // Map entity type to the appropriate table and column (using snake_case for DB)
      let tableName: string;
      let aliasTableName: string;
      let columnName: string;
      let foreignKeyColumn: string;
      
      if (entityType === 'type') {
        tableName = `${vertical}_types`;
        aliasTableName = `${vertical}_type_aliases`;
        columnName = 'type';
        foreignKeyColumn = `${vertical}_type_id`;
      } else if (entityType === 'make') {
        tableName = `${vertical}_makes`;
        aliasTableName = `${vertical}_make_aliases`;
        columnName = 'make';
        foreignKeyColumn = `${vertical}_make_id`;
      } else if (entityType === 'model') {
        tableName = `${vertical}_models`;
        aliasTableName = `${vertical}_model_aliases`;
        columnName = 'model';
        foreignKeyColumn = `${vertical}_model_id`;
      } else if (entityType === 'floorplan') {
        tableName = `${vertical}_floorplans`;
        aliasTableName = `${vertical}_floorplan_aliases`;
        columnName = 'floorplan';
        foreignKeyColumn = `${vertical}_floorplan_id`;
      } else {
        return res.status(400).json({ error: "Invalid entityType" });
      }
      
      // First, check if this alias value maps to a normalized entity
      // Try to find the normalized entity by standard_name or display_name
      const normalizedEntity = await db.execute(
        sql`SELECT id, standard_name FROM ${sql.raw(tableName)} WHERE standard_name = ${aliasValue} OR display_name = ${aliasValue} LIMIT 1`
      );
      
      let searchValues = [aliasValue]; // Always include the clicked alias
      
      // If we found a normalized entity, get all its aliases
      if (normalizedEntity.rows && normalizedEntity.rows.length > 0) {
        const entityId = normalizedEntity.rows[0].id;
        
        // Get all aliases for this normalized entity
        const aliasesResult = await db.execute(
          sql`SELECT alias_text FROM ${sql.raw(aliasTableName)} WHERE ${sql.raw(foreignKeyColumn)} = ${entityId}`
        );
        
        // Add all alias texts to our search values
        if (aliasesResult.rows && aliasesResult.rows.length > 0) {
          searchValues = aliasesResult.rows.map((a: any) => a.alias_text);
        }
      }
      
      // Query vehicles where the raw field matches ANY of the alias values
      // Build a SQL array from searchValues
      const lowerSearchValues = searchValues.map(v => v.toLowerCase());
      
      const vehicleRecords = await db
        .select({
          id: vehicles.id,
          title: vehicles.title,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          type: vehicles.type,
          floorplan: vehicles.floorplan,
          condition: vehicles.condition,
          advertisedPrice: vehicles.advertisedPrice,
          retailPrice: vehicles.retailPrice,
          dealerId: vehicles.dealerId,
          vertical: vehicles.vertical,
          location: vehicles.location,
          imageUrls: vehicles.imageUrls,
          mileage: vehicles.mileage,
          stockNumber: vehicles.stockNumber,
          vin: vehicles.vin,
        })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vertical, vertical),
            sql`LOWER(CAST(${vehicles[columnName as keyof typeof vehicles._.columns]} AS TEXT)) IN (${sql.join(lowerSearchValues.map(v => sql`${v}`), sql`, `)})`
          )
        )
        .limit(limit);
      
      res.json({ 
        vehicles: vehicleRecords,
        total: vehicleRecords.length,
        aliasValue,
        searchValues, // Include for debugging
        entityType,
        vertical
      });
    } catch (error) {
      console.error("Get vehicles by alias error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get normalization statistics
  // Cache statistics endpoint for monitoring
  app.get("/api/admin/cache-stats", requireAdmin, async (req: Request, res: Response) => {
    try {
      const stats = cacheService.getCacheStats();
      res.json({ stats });
    } catch (error) {
      console.error("Get cache stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Image Proxy monitoring endpoint - shows cache stats, SSRF blocks, errors
  app.get("/api/admin/image-proxy-stats", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { getImageProxyMetrics, getCacheStats } = await import('./image-proxy.js');
      const proxyMetrics = getImageProxyMetrics();
      const cacheStats = await getCacheStats();
      
      res.json({
        ...proxyMetrics,
        diskCache: {
          fileCount: cacheStats.count,
          sizeMB: Math.round(cacheStats.sizeBytes / (1024 * 1024) * 100) / 100,
        }
      });
    } catch (error) {
      console.error("Get image proxy stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Get caching recommendations based on performance monitoring
  app.get("/api/admin/caching-recommendations", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { getCachingRecommendations, getAllEndpointMetrics } = await import('./performance-monitor');
      const recommendations = getCachingRecommendations();
      const allMetrics = getAllEndpointMetrics();
      res.json({ 
        recommendations,
        totalEndpoints: allMetrics.length,
        monitoredSince: allMetrics.length > 0 ? allMetrics[0].lastCalled : new Date()
      });
    } catch (error) {
      console.error("Get caching recommendations error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Get API health metrics
  app.get("/api/admin/api-health", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { getAPIHealthMetrics, getServiceSummary } = await import('./api-health-monitor');
      const metrics = getAPIHealthMetrics();
      const summary = getServiceSummary();
      res.json({ metrics, summary });
    } catch (error) {
      console.error("Get API health metrics error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Get search analytics
  app.get("/api/admin/search-analytics", requireAdmin, async (req: Request, res: Response) => {
    try {
      const timeRange = (req.query.timeRange as 'hour' | 'day' | 'week' | 'month') || 'day';
      const { getSearchAnalytics } = await import('./search-analytics');
      const analytics = getSearchAnalytics(timeRange);
      res.json(analytics);
    } catch (error) {
      console.error("Get search analytics error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get raw search query log (paginated, with filters)
  app.get("/api/admin/search-queries", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const vertical = req.query.vertical as string | undefined;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
      const hasQuery = req.query.hasQuery === 'true' ? true : req.query.hasQuery === 'false' ? false : undefined;
      const zeroResults = req.query.zeroResults === 'true' ? true : undefined;
      
      const result = await storage.getSearchQueries({
        limit,
        offset,
        vertical,
        startDate,
        endDate,
        hasQuery,
        zeroResults,
      });
      
      res.json(result);
    } catch (error) {
      console.error("Get search queries error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get database health metrics
  app.get("/api/admin/database-health", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { getDatabaseHealthMetrics } = await import('./database-health-monitor');
      const metrics = await getDatabaseHealthMetrics();
      res.json(metrics);
    } catch (error) {
      console.error("Get database health error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get inventory health metrics
  app.get("/api/admin/inventory-health", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { getInventoryHealthMetrics } = await import('./inventory-health-monitor');
      const metrics = await getInventoryHealthMetrics();
      res.json(metrics);
    } catch (error) {
      console.error("Get inventory health error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get user activity metrics
  app.get("/api/admin/user-activity", requireAdmin, async (req: Request, res: Response) => {
    try {
      const timeRange = (req.query.timeRange as 'hour' | 'day' | 'week' | 'month') || 'day';
      const { getUserActivityMetrics } = await import('./user-activity-monitor');
      const metrics = getUserActivityMetrics(timeRange);
      res.json(metrics);
    } catch (error) {
      console.error("Get user activity error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get email delivery metrics
  app.get("/api/admin/email-metrics", requireAdmin, async (req: Request, res: Response) => {
    try {
      const timeRange = (req.query.timeRange as 'hour' | 'day' | 'week' | 'month') || 'day';
      const { getEmailMetrics } = await import('./email-monitor');
      const metrics = getEmailMetrics(timeRange);
      res.json(metrics);
    } catch (error) {
      console.error("Get email metrics error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get error tracking metrics
  app.get("/api/admin/error-tracking", requireAdmin, async (req: Request, res: Response) => {
    try {
      const timeRange = (req.query.timeRange as 'hour' | 'day' | 'week' | 'month') || 'day';
      const { getErrorMetrics } = await import('./error-tracking');
      const metrics = getErrorMetrics(timeRange);
      res.json(metrics);
    } catch (error) {
      console.error("Get error tracking metrics error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get asset loading metrics (404s for images, CSS, JS, Vite chunks)
  app.get("/api/admin/asset-loading", requireAdmin, async (req: Request, res: Response) => {
    try {
      const timeRange = (req.query.timeRange as 'hour' | 'day' | 'week') || 'day';
      const { getAssetLoadingMetrics } = await import('./asset-loading-monitor');
      const metrics = getAssetLoadingMetrics(timeRange);
      res.json(metrics);
    } catch (error) {
      console.error("Get asset loading metrics error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Clear asset 404 history
  app.post("/api/admin/asset-loading/clear", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { clearAsset404History } = await import('./asset-loading-monitor');
      clearAsset404History();
      res.json({ success: true, message: "Asset 404 history cleared" });
    } catch (error) {
      console.error("Clear asset 404 history error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Clear rate limit blocks (admin-only emergency fix)
  app.post("/api/admin/rate-limit/clear", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { apiLimiter, authLimiter } = await import('./index');
      
      let clearedCount = 0;
      
      // Reset auth rate limiter (login/signup)
      if (authLimiter && authLimiter.resetKey) {
        // Clear all IP blocks from auth limiter
        authLimiter.resetKey();
        clearedCount++;
      }
      
      // Reset API rate limiter
      if (apiLimiter && apiLimiter.resetKey) {
        apiLimiter.resetKey();
        clearedCount++;
      }
      
      if (clearedCount === 0) {
        return res.json({ 
          success: true, 
          message: "Rate limiting not active (development mode)" 
        });
      }
      
      res.json({ 
        success: true, 
        message: `Cleared ${clearedCount} rate limiter(s)`,
        cleared: clearedCount
      });
    } catch (error) {
      console.error("Clear rate limits error:", error);
      res.status(500).json({ error: "Failed to clear rate limits" });
    }
  });

  // Get slow query log
  app.get("/api/admin/slow-queries", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const { getSlowQueryLog, getSlowQueryStats } = await import('./slowQueryLogger');
      res.json({
        stats: getSlowQueryStats(),
        queries: getSlowQueryLog()
      });
    } catch (error) {
      console.error("Get slow queries error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Clear slow query log
  app.post("/api/admin/slow-queries/clear", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const { clearSlowQueryLog } = await import('./slowQueryLogger');
      clearSlowQueryLog();
      res.json({ success: true, message: "Slow query log cleared" });
    } catch (error) {
      console.error("Clear slow query log error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get security metrics
  app.get("/api/admin/security-metrics", requireAdmin, async (req: Request, res: Response) => {
    try {
      const timeRange = (req.query.timeRange as 'hour' | 'day' | 'week' | 'month') || 'day';
      const { getSecurityMetrics } = await import('./security-monitor');
      const metrics = getSecurityMetrics(timeRange);
      res.json(metrics);
    } catch (error) {
      console.error("Get security metrics error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.get("/api/admin/normalization-stats", requireAdmin, async (req: Request, res: Response) => {
    // Disable caching to ensure fresh counts during re-normalization
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    
    try {
      const vertical = (req.query.vertical as string) || 'rv';
      
      // Get total vehicle count for this vertical
      const vehiclesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
      const totalVehicles = vehiclesResult[0]?.count || 0;
      
      // Get count of vehicles from feeds (dealer feeds)
      // Feeds are identified by having a dealerId and no scraperName
      const feedVehiclesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`${vehicles.dealerId} IS NOT NULL`,
          or(
            sql`${vehicles.scraperName} IS NULL`,
            sql`${vehicles.scraperName} = ''`
          )
        ));
      const feedVehicles = feedVehiclesResult[0]?.count || 0;
      
      // Get count of vehicles from scraper (only active vehicles)
      const scraperVehiclesResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.scraperName} != ''`,
          eq(vehicles.isActive, true)
        ));
      const scraperVehicles = scraperVehiclesResult[0]?.count || 0;

      // Determine which columns to check based on vertical
      const typeColumn = vertical === 'rv' ? 'rv_type_id' :
                        vertical === 'boat' ? 'boat_type_id' :
                        vertical === 'cycle' ? 'cycle_type_id' :
                        vertical === 'atv' ? 'atv_type_id' :
                        vertical === 'auto' ? 'auto_type_id' :
                        vertical === 'snowmobile' ? 'snowmobile_type_id' : 'rv_type_id';

      const makeColumn = vertical === 'rv' ? 'rv_make_id' :
                        vertical === 'boat' ? 'boat_make_id' :
                        vertical === 'cycle' ? 'cycle_make_id' :
                        vertical === 'atv' ? 'atv_make_id' :
                        vertical === 'auto' ? 'auto_make_id' :
                        vertical === 'snowmobile' ? 'snowmobile_make_id' : 'rv_make_id';

      const modelColumn = vertical === 'rv' ? 'rv_model_id' :
                         vertical === 'boat' ? 'boat_model_id' :
                         vertical === 'cycle' ? 'cycle_model_id' :
                         vertical === 'atv' ? 'atv_model_id' :
                         vertical === 'auto' ? 'auto_model_id' :
                         vertical === 'snowmobile' ? 'snowmobile_model_id' : 'rv_model_id';

      // Count unique types/makes/models (not vehicle records)
      // Total unique types
      const totalTypesResult = await db
        .select({ count: sql<number>`count(DISTINCT type)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`type IS NOT NULL AND type != ''`
        ));
      const totalTypes = totalTypesResult[0]?.count || 0;

      // Normalized unique types
      const normalizedTypesResult = await db
        .select({ count: sql<number>`count(DISTINCT type)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`type IS NOT NULL AND type != ''`,
          sql.raw(`${typeColumn} IS NOT NULL`)
        ));
      const normalizedTypes = normalizedTypesResult[0]?.count || 0;

      // Total unique makes
      const totalMakesResult = await db
        .select({ count: sql<number>`count(DISTINCT make)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`make IS NOT NULL AND make != ''`
        ));
      const totalMakes = totalMakesResult[0]?.count || 0;

      // Normalized unique makes
      const normalizedMakesResult = await db
        .select({ count: sql<number>`count(DISTINCT make)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`make IS NOT NULL AND make != ''`,
          sql.raw(`${makeColumn} IS NOT NULL`)
        ));
      const normalizedMakes = normalizedMakesResult[0]?.count || 0;

      // Total unique models
      const totalModelsResult = await db
        .select({ count: sql<number>`count(DISTINCT model)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`model IS NOT NULL AND model != ''`
        ));
      const totalModels = totalModelsResult[0]?.count || 0;

      // Normalized unique models - count DISTINCT model IDs (not text values)
      const normalizedModelsResult = await db
        .select({ count: sql<number>`count(DISTINCT ${sql.raw(modelColumn)})::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`model IS NOT NULL AND model != ''`,
          sql.raw(`${modelColumn} IS NOT NULL`)
        ));
      const normalizedModels = normalizedModelsResult[0]?.count || 0;

      // For RV: count vehicles with floorplan_id (normalized) vs total RVs
      const normalizedFloorplansResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          sql`${vehicles.rvFloorplanId} IS NOT NULL`
        ));
      const normalizedFloorplans = normalizedFloorplansResult[0]?.count || 0;
      
      // Total floorplans = total RVs (every RV should have a floorplan)
      const totalFloorplans = vertical === 'rv' ? totalVehicles : 0;

      // Get unmatched counts by entity type for this vertical
      const unmatchedTypeResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.vertical, vertical),
          eq(unmatchedValues.entityType, "type"),
          eq(unmatchedValues.resolved, false)
        ));
      
      const unmatchedMakeResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.vertical, vertical),
          eq(unmatchedValues.entityType, "make"),
          eq(unmatchedValues.resolved, false)
        ));
      
      const unmatchedModelResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.vertical, vertical),
          eq(unmatchedValues.entityType, "model"),
          eq(unmatchedValues.resolved, false)
        ));
      
      const unmatchedFloorplanResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(unmatchedValues)
        .where(and(
          eq(unmatchedValues.vertical, vertical),
          eq(unmatchedValues.entityType, "floorplan"),
          eq(unmatchedValues.resolved, false)
        ));

      res.json({
        totalVehicles,
        feedVehicles,
        scraperVehicles,
        totalTypes,
        totalMakes,
        totalModels,
        totalFloorplans,
        normalizedTypes,
        normalizedMakes,
        normalizedModels,
        normalizedFloorplans,
        unmatchedCounts: {
          type: unmatchedTypeResult[0]?.count || 0,
          make: unmatchedMakeResult[0]?.count || 0,
          model: unmatchedModelResult[0]?.count || 0,
          floorplan: unmatchedFloorplanResult[0]?.count || 0,
        },
      });
    } catch (error) {
      console.error("Get normalization stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get normalization overview - all verticals at once
  app.get("/api/admin/normalization-overview", requireAdmin, async (req: Request, res: Response) => {
    // Disable caching to ensure fresh counts
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    
    try {
      const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      const overview: Record<string, { 
        total: number; 
        feedVehicles: number;
        scraperVehicles: number;
        normalized: number; 
        percentage: number;
        breakdown: {
          type: { count: number; percentage: number };
          make: { count: number; percentage: number };
          model: { count: number; percentage: number };
          floorplan?: { count: number; percentage: number };
        };
        marketplace: {
          total: number;
          marketplaceReady: number;
          marketplaceReadyFeeds: number;
          marketplaceReadyScraper: number;
          hidden: number;
          hiddenReasons: {
            missingImages: number;
            missingPricing: number;
            missingStockNumber: number;
            missingYear: number;
            missingMake: number;
            missingModel: number;
            missingType: number;
            missingFloorplan: number;
            sold: number;
            pending: number;
            pendingScraper: number;
            pendingOther: number;
            inactive: number;
          };
        };
      }> = {};

      for (const vertical of verticals) {
        // Column mapping for each vertical
        const typeColumn = `${vertical}_type_id`;
        const makeColumn = `${vertical}_make_id`;
        const modelColumn = `${vertical}_model_id`;

        // Get total vehicles for this vertical
        const totalResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
        const total = totalResult[0]?.count || 0;

        // Get count of vehicles from feeds (dealer feeds)
        const feedVehiclesResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`${vehicles.dealerId} IS NOT NULL`,
            or(
              sql`${vehicles.scraperName} IS NULL`,
              sql`${vehicles.scraperName} = ''`
            )
          ));
        const feedVehicles = feedVehiclesResult[0]?.count || 0;
        
        // Get count of vehicles from scraper (only active vehicles)
        const scraperVehiclesResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.scraperName} != ''`,
            eq(vehicles.isActive, true)
          ));
        const scraperVehicles = scraperVehiclesResult[0]?.count || 0;
        console.log(`[NORMALIZATION-OVERVIEW] ${vertical}: scraperVehicles = ${scraperVehicles}, total = ${total}, feedVehicles = ${feedVehicles}`);

        // Marketplace statistics
        // Count marketplace-ready vehicles - MUST match /api/vehicles endpoint exactly
        // Required: valid images (2+), active, in stock, has pricing
        // For RVs only: Also requires type_id and floorplan_id (normalized)
        // Other verticals: No normalization requirement
        const marketplaceConditions = [
          sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
          or(
            eq(vehicles.status, 'In Stock'),
            sql`${vehicles.status} IS NULL`
          ),
          eq(vehicles.isActive, true),
          // Use same image validation as hasValidImages() for accurate count
          sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
          sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`,
          sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%placeholder%'`,
          sql`LOWER(${vehicles.imageUrls}[1]) NOT LIKE '%via.placeholder.com%'`,
          sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming-soon%'`,
          sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%coming_soon%'`,
          sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no-image%'`,
          sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%no_image%'`,
          sql`LOWER(SPLIT_PART(${vehicles.imageUrls}[1], '?', 1)) NOT LIKE '%noimage%'`,
          or(
            sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
            sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
          )
        ];

        // Require normalized type_id for each vertical (ensures type filters work)
        // RVs also require floorplan_id
        if (vertical === 'rv') {
          marketplaceConditions.push(
            sql`rv_type_id IS NOT NULL`,
            sql`rv_floorplan_id IS NOT NULL`
          );
        } else if (vertical === 'boat') {
          marketplaceConditions.push(sql`boat_type_id IS NOT NULL`);
        } else if (vertical === 'auto') {
          marketplaceConditions.push(sql`auto_type_id IS NOT NULL`);
        } else if (vertical === 'cycle') {
          marketplaceConditions.push(sql`cycle_type_id IS NOT NULL`);
        } else if (vertical === 'atv') {
          marketplaceConditions.push(sql`atv_type_id IS NOT NULL`);
        } else if (vertical === 'snowmobile') {
          marketplaceConditions.push(sql`snowmobile_type_id IS NOT NULL`);
        }

        const marketplaceReadyResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(...marketplaceConditions));
        const marketplaceReady = marketplaceReadyResult[0]?.count || 0;
        console.log(`[NORMALIZATION-OVERVIEW] ${vertical}: marketplaceReady = ${marketplaceReady}`);

        // Get marketplace-ready vehicles from feeds
        const marketplaceReadyFeedsResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            ...marketplaceConditions,
            sql`${vehicles.dealerId} IS NOT NULL`,
            or(
              sql`${vehicles.scraperName} IS NULL`,
              sql`${vehicles.scraperName} = ''`
            )
          ));
        const marketplaceReadyFeeds = marketplaceReadyFeedsResult[0]?.count || 0;

        // Get marketplace-ready vehicles from scraper
        const marketplaceReadyScraperResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            ...marketplaceConditions,
            sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.scraperName} != ''`
          ));
        const marketplaceReadyScraper = marketplaceReadyScraperResult[0]?.count || 0;

        // Count vehicles hidden due to missing images
        const missingImagesResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            or(
              sql`${vehicles.imageUrls} IS NULL`,
              sql`array_length(${vehicles.imageUrls}, 1) < 2`
            )
          ));
        const missingImages = missingImagesResult[0]?.count || 0;

        // Count vehicles hidden due to missing pricing
        const missingPricingResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            sql`(${vehicles.advertisedPrice} IS NULL OR ${vehicles.advertisedPrice}::numeric <= 0)`,
            sql`(${vehicles.retailPrice} IS NULL OR ${vehicles.retailPrice}::numeric <= 0)`
          ));
        const missingPricing = missingPricingResult[0]?.count || 0;

        // Count sold vehicles
        const soldResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            eq(vehicles.status, 'Sold')
          ));
        const sold = soldResult[0]?.count || 0;

        // Count pending vehicles (broken down by source)
        const pendingScraperResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            eq(vehicles.status, 'pending'),
            sql`${vehicles.scraperName} IS NOT NULL`
          ));
        const pendingScraper = pendingScraperResult[0]?.count || 0;

        const pendingOtherResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            eq(vehicles.status, 'pending'),
            sql`${vehicles.scraperName} IS NULL`
          ));
        const pendingOther = pendingOtherResult[0]?.count || 0;

        const pending = pendingScraper + pendingOther;

        // Count inactive vehicles
        const inactiveResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            eq(vehicles.isActive, false)
          ));
        const inactive = inactiveResult[0]?.count || 0;

        // Count vehicles hidden due to missing stock number
        const missingStockNumberResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            or(
              sql`${vehicles.stockNumber} IS NULL`,
              sql`${vehicles.stockNumber} = ''`
            )
          ));
        const missingStockNumber = missingStockNumberResult[0]?.count || 0;

        // Count vehicles hidden due to missing year
        const missingYearResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            sql`${vehicles.year} IS NULL`
          ));
        const missingYear = missingYearResult[0]?.count || 0;

        // Count vehicles hidden due to missing make
        const missingMakeResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            or(
              sql`${vehicles.make} IS NULL`,
              sql`${vehicles.make} = ''`
            )
          ));
        const missingMake = missingMakeResult[0]?.count || 0;

        // Count vehicles hidden due to missing model
        const missingModelResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            or(
              sql`${vehicles.model} IS NULL`,
              sql`${vehicles.model} = ''`
            )
          ));
        const missingModel = missingModelResult[0]?.count || 0;

        // Count vehicles hidden due to missing type (text value or normalization)
        const missingTypeResult = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            or(
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.status} IS NULL`
            ),
            or(
              sql`${vehicles.type} IS NULL`,
              sql`${vehicles.type} = ''`,
              sql.raw(`${typeColumn} IS NULL`)
            )
          ));
        const missingType = missingTypeResult[0]?.count || 0;

        // Count vehicles hidden due to missing floorplan (RV only - normalized floorplan ID)
        let missingFloorplan = 0;
        if (vertical === 'rv') {
          const missingFloorplanResult = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(vehicles)
            .where(and(
              sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
              or(
                eq(vehicles.status, 'In Stock'),
                sql`${vehicles.status} IS NULL`
              ),
              sql`rv_floorplan_id IS NULL`
            ));
          missingFloorplan = missingFloorplanResult[0]?.count || 0;
        }

        // Count UNIQUE types
        const totalTypesResult = await db
          .select({ count: sql<number>`count(DISTINCT type)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`type IS NOT NULL AND type != ''`
          ));
        const totalTypes = totalTypesResult[0]?.count || 0;

        const normalizedTypesResult = await db
          .select({ count: sql<number>`count(DISTINCT type)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`type IS NOT NULL AND type != ''`,
            sql.raw(`${typeColumn} IS NOT NULL`)
          ));
        const normalizedTypes = normalizedTypesResult[0]?.count || 0;

        // Count UNIQUE makes
        const totalMakesResult = await db
          .select({ count: sql<number>`count(DISTINCT make)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`make IS NOT NULL AND make != ''`
          ));
        const totalMakes = totalMakesResult[0]?.count || 0;

        const normalizedMakesResult = await db
          .select({ count: sql<number>`count(DISTINCT make)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`make IS NOT NULL AND make != ''`,
            sql.raw(`${makeColumn} IS NOT NULL`)
          ));
        const normalizedMakes = normalizedMakesResult[0]?.count || 0;

        // Count UNIQUE models
        const totalModelsResult = await db
          .select({ count: sql<number>`count(DISTINCT model)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`model IS NOT NULL AND model != ''`
          ));
        const totalModels = totalModelsResult[0]?.count || 0;

        const normalizedModelsResult = await db
          .select({ count: sql<number>`count(DISTINCT model)::int` })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql`model IS NOT NULL AND model != ''`,
            sql.raw(`${modelColumn} IS NOT NULL`)
          ));
        const normalizedModels = normalizedModelsResult[0]?.count || 0;

        // Count UNIQUE floorplans (RV only)
        let totalFloorplans = 0;
        let normalizedFloorplans = 0;
        if (vertical === 'rv') {
          const totalFloorplansResult = await db
            .select({ count: sql<number>`count(DISTINCT floorplan)::int` })
            .from(vehicles)
            .where(and(
              sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
              sql`floorplan IS NOT NULL AND floorplan != ''`
            ));
          totalFloorplans = totalFloorplansResult[0]?.count || 0;

          const normalizedFloorplansResult = await db
            .select({ count: sql<number>`count(DISTINCT floorplan)::int` })
            .from(vehicles)
            .where(and(
              sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
              sql`floorplan IS NOT NULL AND floorplan != ''`,
              sql`rv_floorplan_id IS NOT NULL`
            ));
          normalizedFloorplans = normalizedFloorplansResult[0]?.count || 0;
        }

        // Calculate individual percentages based on UNIQUE values
        const typePercentage = totalTypes > 0 ? Math.round((normalizedTypes / totalTypes) * 100) : 0;
        const makePercentage = totalMakes > 0 ? Math.round((normalizedMakes / totalMakes) * 100) : 0;
        const modelPercentage = totalModels > 0 ? Math.round((normalizedModels / totalModels) * 100) : 0;
        const floorplanPercentage = (vertical === 'rv' && totalFloorplans > 0) ? Math.round((normalizedFloorplans / totalFloorplans) * 100) : 0;

        // Calculate average normalization percentage
        const averagePercentage = vertical === 'rv'
          ? (typePercentage + makePercentage + modelPercentage + floorplanPercentage) / 4
          : (typePercentage + makePercentage + modelPercentage) / 3;
        const percentage = Math.round(averagePercentage);

        // Calculate normalized count (average of normalized unique values)
        const normalized = vertical === 'rv'
          ? Math.round((normalizedTypes + normalizedMakes + normalizedModels + normalizedFloorplans) / 4)
          : Math.round((normalizedTypes + normalizedMakes + normalizedModels) / 3);

        const breakdown: any = {
          type: { count: normalizedTypes, percentage: typePercentage },
          make: { count: normalizedMakes, percentage: makePercentage },
          model: { count: normalizedModels, percentage: modelPercentage }
        };

        // Add floorplan for RV only
        if (vertical === 'rv') {
          breakdown.floorplan = { count: normalizedFloorplans, percentage: floorplanPercentage };
        }

        overview[vertical] = { 
          total, 
          feedVehicles,
          scraperVehicles,
          normalized, 
          percentage,
          breakdown,
          marketplace: {
            total,
            marketplaceReady,
            marketplaceReadyFeeds,
            marketplaceReadyScraper,
            hidden: total - marketplaceReady,
            hiddenReasons: {
              missingImages,
              missingPricing,
              missingStockNumber,
              missingYear,
              missingMake,
              missingModel,
              missingType,
              missingFloorplan,
              sold,
              pending,
              pendingScraper,
              pendingOther,
              inactive
            }
          }
        };
      }

      // LOG: What's being sent in the response
      console.log('[NORMALIZATION-OVERVIEW RESPONSE] RV data:', JSON.stringify({
        total: overview.rv?.total,
        feedVehicles: overview.rv?.feedVehicles,
        scraperVehicles: overview.rv?.scraperVehicles
      }));
      
      res.json(overview);
    } catch (error) {
      console.error("Get normalization overview error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Backfill unmatched values from existing data across all verticals
  app.post("/api/admin/normalization/backfill", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical: verticalFilter } = req.body;
      
      // Determine which verticals to process
      const allVerticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      const verticals = (verticalFilter && verticalFilter !== 'all') 
        ? [verticalFilter] 
        : allVerticals;
      
      const results: Record<string, { types: number; makes: number; models: number; floorplans?: number }> = {};
      let totalCount = 0;

      for (const vertical of verticals) {
        const typeColumn = `${vertical}_type_id`;
        const makeColumn = `${vertical}_make_id`;
        const modelColumn = `${vertical}_model_id`;
        let typeCount = 0;
        let makeCount = 0;
        let modelCount = 0;
        let floorplanCount = 0;

        // Backfill missing types
        const missingTypes = await db
          .select({ 
            type: vehicles.type,
            count: sql<number>`count(*)::int` 
          })
          .from(vehicles)
          .where(and(
            sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`,
            sql.raw(`${typeColumn} IS NULL`),
            isNotNull(vehicles.type),
            sql`${vehicles.type} != ''`
          ))
          .groupBy(vehicles.type);

        for (const { type, count } of missingTypes) {
          if (type) {
            await db.insert(unmatchedValues).values({
              vertical,
              entityType: 'type',
              rawValue: type,
              frequency: count,
              resolved: false
            }).onConflictDoNothing();
            typeCount++;
          }
        }

        // Backfill missing makes
        const missingMakes = await db
          .select({ 
            make: vehicles.make,
            count: sql<number>`count(*)::int` 
          })
          .from(vehicles)
          .where(and(
            eq(vehicles.vertical, vertical),
            sql.raw(`${makeColumn} IS NULL`),
            isNotNull(vehicles.make),
            sql`${vehicles.make} != ''`
          ))
          .groupBy(vehicles.make);

        for (const { make, count } of missingMakes) {
          if (make) {
            await db.insert(unmatchedValues).values({
              vertical,
              entityType: 'make',
              rawValue: make,
              frequency: count,
              resolved: false
            }).onConflictDoNothing();
            makeCount++;
          }
        }

        // Backfill missing models
        const missingModels = await db
          .select({ 
            model: vehicles.model,
            count: sql<number>`count(*)::int` 
          })
          .from(vehicles)
          .where(and(
            eq(vehicles.vertical, vertical),
            sql.raw(`${modelColumn} IS NULL`),
            isNotNull(vehicles.model),
            sql`${vehicles.model} != ''`
          ))
          .groupBy(vehicles.model);

        for (const { model, count } of missingModels) {
          if (model) {
            await db.insert(unmatchedValues).values({
              vertical,
              entityType: 'model',
              rawValue: model,
              frequency: count,
              resolved: false
            }).onConflictDoNothing();
            modelCount++;
          }
        }

        // Backfill missing floorplans (RV only)
        if (vertical === 'rv') {
          // First, backfill RVs with raw floorplan text that failed to normalize
          const missingFloorplans = await db
            .select({ 
              floorplan: vehicles.floorplan,
              count: sql<number>`count(*)::int` 
            })
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, 'rv'),
              isNull(vehicles.rvFloorplanId),
              isNotNull(vehicles.floorplan),
              sql`${vehicles.floorplan} != ''`
            ))
            .groupBy(vehicles.floorplan);

          for (const { floorplan, count } of missingFloorplans) {
            if (floorplan) {
              await db.insert(unmatchedValues).values({
                vertical: 'rv',
                entityType: 'floorplan',
                rawValue: floorplan,
                frequency: count,
                resolved: false
              }).onConflictDoNothing();
              floorplanCount++;
            }
          }

          // Second, backfill RVs with blank/missing floorplan data
          const blankFloorplans = await db
            .select({ 
              count: sql<number>`count(*)::int` 
            })
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, 'rv'),
              isNull(vehicles.rvFloorplanId),
              or(
                isNull(vehicles.floorplan),
                sql`${vehicles.floorplan} = ''`
              )
            ));

          const blankCount = blankFloorplans[0]?.count || 0;
          if (blankCount > 0) {
            await db.insert(unmatchedValues).values({
              vertical: 'rv',
              entityType: 'floorplan',
              rawValue: '(blank)',
              frequency: blankCount,
              resolved: false
            }).onConflictDoNothing();
            floorplanCount++;
          }
        }

        const verticalTotal = typeCount + makeCount + modelCount + floorplanCount;
        totalCount += verticalTotal;

        results[vertical] = {
          types: typeCount,
          makes: makeCount,
          models: modelCount,
          ...(vertical === 'rv' ? { floorplans: floorplanCount } : {})
        };

        console.log(`[Backfill] ${vertical.toUpperCase()}: Added ${typeCount} types, ${makeCount} makes, ${modelCount} models${vertical === 'rv' ? `, ${floorplanCount} floorplans` : ''}`);
      }

      console.log(`[Backfill] Total: Added ${totalCount} unmatched values across all verticals`);

      res.json({ 
        success: true,
        totalBackfilled: totalCount,
        byVertical: results
      });
    } catch (error) {
      console.error("Backfill unmatched values error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get last market data calculation time
  app.get("/api/admin/market-data-status", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Get the most recent marketCalculatedAt timestamp
      const result = await db
        .select({ lastCalculated: vehicles.marketCalculatedAt })
        .from(vehicles)
        .where(isNotNull(vehicles.marketCalculatedAt))
        .orderBy(sql`${vehicles.marketCalculatedAt} DESC NULLS LAST`)
        .limit(1);

      const lastCalculated = result[0]?.lastCalculated || null;

      res.json({ lastCalculated });
    } catch (error) {
      console.error("Get market data status error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get field completeness statistics for vehicles table
  app.get("/api/admin/field-completeness", requireAdmin, async (req: Request, res: Response) => {
    try {
      const vertical = (req.query.vertical as string) || 'rv';
      
      // Get total vehicle count and all field counts in a single query
      const result = await db.select({
        totalVehicles: sql<number>`count(*)::int`,
        // Text fields - check for NOT NULL and not empty string (use NULLIF to treat empty strings as NULL)
        title: sql<number>`count(NULLIF(title, ''))::int`,
        make: sql<number>`count(NULLIF(make, ''))::int`,
        model: sql<number>`count(NULLIF(model, ''))::int`,
        type: sql<number>`count(NULLIF(type, ''))::int`,
        condition: sql<number>`count(NULLIF(condition, ''))::int`,
        stockNumber: sql<number>`count(NULLIF(stock_number, ''))::int`,
        vin: sql<number>`count(NULLIF(vin, ''))::int`,
        trim: sql<number>`count(NULLIF(trim, ''))::int`,
        fuelType: sql<number>`count(NULLIF(fuel_type, ''))::int`,
        engine: sql<number>`count(NULLIF(engine, ''))::int`,
        engineType: sql<number>`count(NULLIF(engine_type, ''))::int`,
        transmission: sql<number>`count(NULLIF(transmission, ''))::int`,
        driveTrain: sql<number>`count(NULLIF(drive_train, ''))::int`,
        interiorColor: sql<number>`count(NULLIF(interior_color, ''))::int`,
        exteriorColor: sql<number>`count(NULLIF(exterior_color, ''))::int`,
        description: sql<number>`count(NULLIF(description, ''))::int`,
        videoLink: sql<number>`count(NULLIF(video_link, ''))::int`,
        location: sql<number>`count(NULLIF(location, ''))::int`,
        // Numeric fields - count meaningful values (> 0, since 0 is often a placeholder)
        year: sql<number>`count(CASE WHEN year > 1900 THEN 1 END)::int`,
        // Mileage/hours - vertical-specific logic
        mileage: vertical === 'rv' 
          ? sql<number>`count(CASE WHEN mileage > 0 AND EXISTS (
              SELECT 1 FROM rv_types rt WHERE rt.id = vehicles.rv_type_id AND rt.category = 'motorhome'
            ) THEN 1 END)::int`
          : sql<number>`count(CASE WHEN mileage > 0 THEN 1 END)::int`,
        mileageTotal: vertical === 'rv'
          ? sql<number>`count(CASE WHEN EXISTS (
              SELECT 1 FROM rv_types rt WHERE rt.id = vehicles.rv_type_id AND rt.category = 'motorhome'
            ) THEN 1 END)::int`
          : sql<number>`count(*)::int`,
        length: sql<number>`count(CASE WHEN length > 0 THEN 1 END)::int`,
        width: sql<number>`count(CASE WHEN width > 0 THEN 1 END)::int`,
        interiorHeight: sql<number>`count(CASE WHEN interior_height > 0 THEN 1 END)::int`,
        exteriorHeight: sql<number>`count(CASE WHEN exterior_height > 0 THEN 1 END)::int`,
        weight: sql<number>`count(CASE WHEN weight > 0 THEN 1 END)::int`,
        sleeps: sql<number>`count(CASE WHEN sleeps > 0 THEN 1 END)::int`,
        doors: sql<number>`count(CASE WHEN doors > 0 THEN 1 END)::int`,
        horsepower: sql<number>`count(CASE WHEN horsepower > 0 THEN 1 END)::int`,
        // Decimal/price fields - count meaningful values (> 0, since 0 is often a placeholder)
        advertisedPrice: sql<number>`count(CASE WHEN advertised_price::numeric > 0 THEN 1 END)::int`,
        retailPrice: sql<number>`count(CASE WHEN retail_price::numeric > 0 THEN 1 END)::int`,
        // Array fields - check for NOT NULL and has elements
        features: sql<number>`count(CASE WHEN features IS NOT NULL AND cardinality(features) > 0 THEN 1 END)::int`,
        imageUrls: sql<number>`count(CASE WHEN image_urls IS NOT NULL AND cardinality(image_urls) > 0 THEN 1 END)::int`,
      }).from(vehicles).where(eq(vehicles.vertical, vertical));

      const data = result[0];
      const totalVehicles = data?.totalVehicles || 0;

      if (totalVehicles === 0) {
        return res.json({ totalVehicles: 0, fields: [] });
      }

      // Build field statistics array with metadata
      const getMileageLabel = () => {
        if (vertical === 'boat') return 'Engine Hours';
        if (vertical === 'rv') return 'Mileage (Motorhomes Only)';
        return 'Mileage/Hours';
      };

      const fieldsToTrack = [
        { key: 'title', label: 'Title', category: 'Basic', count: data.title, total: totalVehicles },
        { key: 'year', label: 'Year', category: 'Basic', count: data.year, total: totalVehicles },
        { key: 'make', label: 'Make', category: 'Basic', count: data.make, total: totalVehicles },
        { key: 'model', label: 'Model', category: 'Basic', count: data.model, total: totalVehicles },
        { key: 'type', label: 'Type', category: 'Basic', count: data.type, total: totalVehicles },
        { key: 'condition', label: 'Condition', category: 'Basic', count: data.condition, total: totalVehicles },
        { key: 'mileage', label: getMileageLabel(), category: 'Basic', count: data.mileage, total: data.mileageTotal },
        { key: 'location', label: 'Location', category: 'Basic', count: data.location, total: totalVehicles },
        { key: 'advertisedPrice', label: 'Advertised Price', category: 'Pricing', count: data.advertisedPrice, total: totalVehicles },
        { key: 'retailPrice', label: 'Retail Price (MSRP)', category: 'Pricing', count: data.retailPrice, total: totalVehicles },
        { key: 'stockNumber', label: 'Stock Number', category: 'Identification', count: data.stockNumber, total: totalVehicles },
        { key: 'vin', label: 'VIN', category: 'Identification', count: data.vin, total: totalVehicles },
        { key: 'trim', label: 'Trim', category: 'Specifications', count: data.trim, total: totalVehicles },
        { key: 'length', label: 'Length', category: 'Dimensions', count: data.length, total: totalVehicles },
        { key: 'width', label: 'Width', category: 'Dimensions', count: data.width, total: totalVehicles },
        { key: 'interiorHeight', label: 'Interior Height', category: 'Dimensions', count: data.interiorHeight, total: totalVehicles },
        { key: 'exteriorHeight', label: 'Exterior Height', category: 'Dimensions', count: data.exteriorHeight, total: totalVehicles },
        { key: 'weight', label: 'Weight', category: 'Dimensions', count: data.weight, total: totalVehicles },
        { key: 'sleeps', label: 'Sleeps', category: 'Capacity', count: data.sleeps, total: totalVehicles },
        { key: 'doors', label: 'Doors', category: 'Capacity', count: data.doors, total: totalVehicles },
        { key: 'fuelType', label: 'Fuel Type', category: 'Engine', count: data.fuelType, total: totalVehicles },
        { key: 'engine', label: 'Engine', category: 'Engine', count: data.engine, total: totalVehicles },
        { key: 'engineType', label: 'Engine Type', category: 'Engine', count: data.engineType, total: totalVehicles },
        { key: 'horsepower', label: 'Horsepower', category: 'Engine', count: data.horsepower, total: totalVehicles },
        { key: 'transmission', label: 'Transmission', category: 'Engine', count: data.transmission, total: totalVehicles },
        { key: 'driveTrain', label: 'Drive Train', category: 'Engine', count: data.driveTrain, total: totalVehicles },
        { key: 'interiorColor', label: 'Interior Color', category: 'Colors', count: data.interiorColor, total: totalVehicles },
        { key: 'exteriorColor', label: 'Exterior Color', category: 'Colors', count: data.exteriorColor, total: totalVehicles },
        { key: 'description', label: 'Description', category: 'Content', count: data.description, total: totalVehicles },
        { key: 'features', label: 'Features', category: 'Content', count: data.features, total: totalVehicles },
        { key: 'imageUrls', label: 'Images', category: 'Media', count: data.imageUrls, total: totalVehicles },
        { key: 'videoLink', label: 'Video Link', category: 'Media', count: data.videoLink, total: totalVehicles },
      ];

      // Calculate percentages and format response
      const fieldStats = fieldsToTrack.map(field => ({
        name: field.key,
        label: field.label,
        category: field.category,
        count: field.count || 0,
        total: field.total || totalVehicles,
        percentage: field.total > 0 ? Math.round(((field.count || 0) / field.total) * 100) : 0,
      }));

      // Sort by percentage descending
      fieldStats.sort((a, b) => b.percentage - a.percentage);

      res.json({ 
        totalVehicles, 
        fields: fieldStats 
      });
    } catch (error) {
      console.error("Get field completeness stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get vehicles with or without specific field data (for drill-down)
  app.get("/api/admin/field-completeness/:fieldName", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { fieldName } = req.params;
      const { hasData } = req.query; // "true" or "false"
      const limit = 100; // Limit results for performance

      const fieldMap: Record<string, { condition: SQL<unknown>, motorhomeOnly?: boolean }> = {
        title: { condition: hasData === "true" ? sql`title IS NOT NULL AND title != ''` : sql`title IS NULL OR title = ''` },
        year: { condition: hasData === "true" ? sql`year > 1900` : sql`year IS NULL OR year <= 1900` },
        make: { condition: hasData === "true" ? sql`make IS NOT NULL AND make != ''` : sql`make IS NULL OR make = ''` },
        model: { condition: hasData === "true" ? sql`model IS NOT NULL AND model != ''` : sql`model IS NULL OR model = ''` },
        type: { condition: hasData === "true" ? sql`type IS NOT NULL AND type != ''` : sql`type IS NULL OR type = ''` },
        condition: { condition: hasData === "true" ? sql`condition IS NOT NULL AND condition != ''` : sql`condition IS NULL OR condition = ''` },
        mileage: {
          condition: hasData === "true" 
            ? sql`mileage > 0 AND EXISTS (SELECT 1 FROM rv_types rt WHERE rt.id = vehicles.rv_type_id AND rt.category = 'motorhome')`
            : sql`(mileage = 0 OR mileage IS NULL) AND EXISTS (SELECT 1 FROM rv_types rt WHERE rt.id = vehicles.rv_type_id AND rt.category = 'motorhome')`,
          motorhomeOnly: true
        },
        location: { condition: hasData === "true" ? sql`location IS NOT NULL AND location != ''` : sql`location IS NULL OR location = ''` },
        price: { condition: hasData === "true" ? sql`price::numeric > 0` : sql`price::numeric = 0 OR price IS NULL` },
        retailPrice: { condition: hasData === "true" ? sql`retail_price::numeric > 0` : sql`retail_price::numeric = 0 OR retail_price IS NULL` },
        msrp: { condition: hasData === "true" ? sql`msrp::numeric > 0` : sql`msrp::numeric = 0 OR msrp IS NULL` },
        stockNumber: { condition: hasData === "true" ? sql`stock_number IS NOT NULL AND stock_number != ''` : sql`stock_number IS NULL OR stock_number = ''` },
        vin: { condition: hasData === "true" ? sql`vin IS NOT NULL AND vin != ''` : sql`vin IS NULL OR vin = ''` },
        trim: { condition: hasData === "true" ? sql`trim IS NOT NULL AND trim != ''` : sql`trim IS NULL OR trim = ''` },
        length: { condition: hasData === "true" ? sql`length > 0` : sql`length = 0 OR length IS NULL` },
        width: { condition: hasData === "true" ? sql`width > 0` : sql`width = 0 OR width IS NULL` },
        interiorHeight: { condition: hasData === "true" ? sql`interior_height > 0` : sql`interior_height = 0 OR interior_height IS NULL` },
        exteriorHeight: { condition: hasData === "true" ? sql`exterior_height > 0` : sql`exterior_height = 0 OR exterior_height IS NULL` },
        weight: { condition: hasData === "true" ? sql`weight > 0` : sql`weight = 0 OR weight IS NULL` },
        sleeps: { condition: hasData === "true" ? sql`sleeps > 0` : sql`sleeps = 0 OR sleeps IS NULL` },
        doors: { condition: hasData === "true" ? sql`doors > 0` : sql`doors = 0 OR doors IS NULL` },
        fuelType: { condition: hasData === "true" ? sql`fuel_type IS NOT NULL AND fuel_type != ''` : sql`fuel_type IS NULL OR fuel_type = ''` },
        engine: { condition: hasData === "true" ? sql`engine IS NOT NULL AND engine != ''` : sql`engine IS NULL OR engine = ''` },
        engineType: { condition: hasData === "true" ? sql`engine_type IS NOT NULL AND engine_type != ''` : sql`engine_type IS NULL OR engine_type = ''` },
        horsepower: { condition: hasData === "true" ? sql`horsepower > 0` : sql`horsepower = 0 OR horsepower IS NULL` },
        transmission: { condition: hasData === "true" ? sql`transmission IS NOT NULL AND transmission != ''` : sql`transmission IS NULL OR transmission = ''` },
        driveTrain: { condition: hasData === "true" ? sql`drive_train IS NOT NULL AND drive_train != ''` : sql`drive_train IS NULL OR drive_train = ''` },
        interiorColor: { condition: hasData === "true" ? sql`interior_color IS NOT NULL AND interior_color != ''` : sql`interior_color IS NULL OR interior_color = ''` },
        exteriorColor: { condition: hasData === "true" ? sql`exterior_color IS NOT NULL AND exterior_color != ''` : sql`exterior_color IS NULL OR exterior_color = ''` },
        description: { condition: hasData === "true" ? sql`description IS NOT NULL AND description != ''` : sql`description IS NULL OR description = ''` },
        features: { condition: hasData === "true" ? sql`features IS NOT NULL AND cardinality(features) > 0` : sql`features IS NULL OR cardinality(features) = 0` },
        imageUrls: { condition: hasData === "true" ? sql`image_urls IS NOT NULL AND cardinality(image_urls) > 0` : sql`image_urls IS NULL OR cardinality(image_urls) = 0` },
        videoLink: { condition: hasData === "true" ? sql`video_link IS NOT NULL AND video_link != ''` : sql`video_link IS NULL OR video_link = ''` },
      };

      const fieldConfig = fieldMap[fieldName];
      if (!fieldConfig) {
        return res.status(400).json({ error: "Invalid field name" });
      }

      // Fetch vehicles matching the condition
      const vehiclesData = await db
        .select()
        .from(vehicles)
        .where(fieldConfig.condition)
        .limit(limit);

      // Get dealer names if we have vehicles
      let dealerMap = new Map<string, string>();
      if (vehiclesData.length > 0) {
        const dealerIds = Array.from(new Set(vehiclesData.map(v => v.dealerId).filter((id): id is string => id !== null)));
        if (dealerIds.length > 0) {
          const dealersData = await db
            .select({ id: dealers.id, name: dealers.name })
            .from(dealers)
            .where(inArray(dealers.id, dealerIds));
          
          dealerMap = new Map(dealersData.map(d => [d.id, d.name]));
        }
      }

      const vehiclesWithDealer = vehiclesData.map(v => ({
        ...v,
        dealerName: v.dealerId ? dealerMap.get(v.dealerId) || 'Unknown' : 'Unknown',
      }));

      res.json({ 
        vehicles: vehiclesWithDealer,
        total: vehiclesData.length,
        limit,
        hasMore: vehiclesData.length === limit,
      });
    } catch (error) {
      console.error("Get field completeness details error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get vehicles grouped by make/model for model review (shows years column)
  app.get("/api/admin/model-review", requireAdmin, async (req: Request, res: Response) => {
    try {
      const shopType = req.query.shopType as string | undefined;
      const search = req.query.search as string | undefined;
      const limit = parseInt(req.query.limit as string) || 25;
      const offset = parseInt(req.query.offset as string) || 0;

      // Build search condition
      const searchCondition = search 
        ? sql`AND (LOWER(make) LIKE ${`%${search.toLowerCase()}%`} OR LOWER(model) LIKE ${`%${search.toLowerCase()}%`} OR LOWER(type) LIKE ${`%${search.toLowerCase()}%`})`
        : sql``;

      // First get total count - grouped by make/model only
      const countResult = await db.execute<{ total: number }>(
        shopType
          ? sql`
            SELECT COUNT(*) as total FROM (
              SELECT DISTINCT v.make, v.model
              FROM vehicles v
              INNER JOIN dealers d ON v.dealer_id = d.id
              WHERE ${sql.raw(`'${shopType}'`)} = ANY(d.shop_types)
                AND v.status IN ('In Stock', 'Sold')
                AND v.rv_type_id IS NOT NULL
                AND v.rv_make_id IS NOT NULL
                AND v.rv_model_id IS NOT NULL
                ${searchCondition}
            ) subq
          `
          : sql`
            SELECT COUNT(*) as total FROM (
              SELECT DISTINCT make, model
              FROM vehicles
              WHERE status IN ('In Stock', 'Sold')
                AND rv_type_id IS NOT NULL
                AND rv_make_id IS NOT NULL
                AND rv_model_id IS NOT NULL
                ${searchCondition}
            ) subq
          `
      );
      
      const total = countResult.rows[0]?.total || 0;

      // Group by make/model and aggregate years and floorplans
      const groupedVehicles = await db.execute<{
        make: string;
        model: string;
        type: string | null;
        rv_type_id: string | null;
        rv_make_id: string | null;
        rv_model_id: string | null;
        years: number[];
        floorplan_ids: string[];
        count: number;
        avg_price: string | null;
        min_price: string | null;
        max_price: string | null;
        min_year: number;
        max_year: number;
        new_count: number;
        used_count: number;
        avg_mileage: string | null;
        min_mileage: number | null;
        max_mileage: number | null;
        avg_length: string | null;
        sleeps_min: number | null;
        sleeps_max: number | null;
        total_views: number;
        total_saves: number;
        with_images: number;
        with_vin: number;
      }>(
        shopType
          ? sql`
            SELECT 
              v.make,
              v.model,
              MAX(v.type) as type,
              MAX(v.rv_type_id) as rv_type_id,
              MAX(v.rv_make_id) as rv_make_id,
              MAX(v.rv_model_id) as rv_model_id,
              array_agg(DISTINCT v.year ORDER BY v.year DESC) as years,
              array_agg(DISTINCT v.rv_floorplan_id) FILTER (WHERE v.rv_floorplan_id IS NOT NULL) as floorplan_ids,
              count(*)::int as count,
              avg(CASE WHEN v.advertised_price::numeric > 0 THEN v.advertised_price::numeric ELSE NULL END) as avg_price,
              min(CASE WHEN v.advertised_price::numeric > 0 THEN v.advertised_price::numeric ELSE NULL END) as min_price,
              max(CASE WHEN v.advertised_price::numeric > 0 THEN v.advertised_price::numeric ELSE NULL END) as max_price,
              min(v.year) as min_year,
              max(v.year) as max_year,
              count(*) FILTER (WHERE v.condition = 'new')::int as new_count,
              count(*) FILTER (WHERE v.condition = 'used')::int as used_count,
              avg(CASE WHEN v.mileage::numeric > 0 THEN v.mileage::numeric ELSE NULL END) as avg_mileage,
              min(CASE WHEN v.mileage::numeric > 0 THEN v.mileage::numeric ELSE NULL END) as min_mileage,
              max(CASE WHEN v.mileage::numeric > 0 THEN v.mileage::numeric ELSE NULL END) as max_mileage,
              avg(CASE WHEN v.length::numeric > 0 THEN v.length::numeric ELSE NULL END) as avg_length,
              min(CASE WHEN v.sleeps::int > 0 THEN v.sleeps::int ELSE NULL END) as sleeps_min,
              max(CASE WHEN v.sleeps::int > 0 THEN v.sleeps::int ELSE NULL END) as sleeps_max,
              sum(COALESCE(v.views, 0))::int as total_views,
              sum(COALESCE(v.saves, 0))::int as total_saves,
              count(*) FILTER (WHERE v.image_urls IS NOT NULL AND array_length(v.image_urls, 1) > 0)::int as with_images,
              count(*) FILTER (WHERE v.vin IS NOT NULL AND v.vin != '')::int as with_vin
            FROM vehicles v
            INNER JOIN dealers d ON v.dealer_id = d.id
            WHERE ${sql.raw(`'${shopType}'`)} = ANY(d.shop_types)
              AND v.status IN ('In Stock', 'Sold')
              AND v.rv_type_id IS NOT NULL
              AND v.rv_make_id IS NOT NULL
              AND v.rv_model_id IS NOT NULL
              ${searchCondition}
            GROUP BY v.make, v.model
            ORDER BY count DESC, v.make, v.model
            LIMIT ${limit} OFFSET ${offset}
          `
          : sql`
            SELECT 
              make,
              model,
              MAX(type) as type,
              MAX(rv_type_id) as rv_type_id,
              MAX(rv_make_id) as rv_make_id,
              MAX(rv_model_id) as rv_model_id,
              array_agg(DISTINCT year ORDER BY year DESC) as years,
              array_agg(DISTINCT rv_floorplan_id) FILTER (WHERE rv_floorplan_id IS NOT NULL) as floorplan_ids,
              count(*)::int as count,
              avg(CASE WHEN advertised_price::numeric > 0 THEN advertised_price::numeric ELSE NULL END) as avg_price,
              min(CASE WHEN advertised_price::numeric > 0 THEN advertised_price::numeric ELSE NULL END) as min_price,
              max(CASE WHEN advertised_price::numeric > 0 THEN advertised_price::numeric ELSE NULL END) as max_price,
              min(year) as min_year,
              max(year) as max_year,
              count(*) FILTER (WHERE condition = 'new')::int as new_count,
              count(*) FILTER (WHERE condition = 'used')::int as used_count,
              avg(CASE WHEN mileage::numeric > 0 THEN mileage::numeric ELSE NULL END) as avg_mileage,
              min(CASE WHEN mileage::numeric > 0 THEN mileage::numeric ELSE NULL END) as min_mileage,
              max(CASE WHEN mileage::numeric > 0 THEN mileage::numeric ELSE NULL END) as max_mileage,
              avg(CASE WHEN length::numeric > 0 THEN length::numeric ELSE NULL END) as avg_length,
              min(CASE WHEN sleeps::int > 0 THEN sleeps::int ELSE NULL END) as sleeps_min,
              max(CASE WHEN sleeps::int > 0 THEN sleeps::int ELSE NULL END) as sleeps_max,
              sum(COALESCE(views, 0))::int as total_views,
              sum(COALESCE(saves, 0))::int as total_saves,
              count(*) FILTER (WHERE image_urls IS NOT NULL AND array_length(image_urls, 1) > 0)::int as with_images,
              count(*) FILTER (WHERE vin IS NOT NULL AND vin != '')::int as with_vin
            FROM vehicles
            WHERE status IN ('In Stock', 'Sold')
              AND rv_type_id IS NOT NULL
              AND rv_make_id IS NOT NULL
              AND rv_model_id IS NOT NULL
              ${searchCondition}
            GROUP BY make, model
            ORDER BY count DESC, make, model
            LIMIT ${limit} OFFSET ${offset}
          `
      );

      const sortedVehicles = groupedVehicles.rows;

      // Get normalized names for better display
      const result = await Promise.all(
        sortedVehicles.map(async (group) => {
          let normalizedMake = null;
          let normalizedModel = null;
          let normalizedType = null;
          let floorplanNames: string[] = [];

          if (group.rv_make_id) {
            const make = await db
              .select({ displayName: rvMakes.displayName })
              .from(rvMakes)
              .where(eq(rvMakes.id, group.rv_make_id))
              .limit(1);
            normalizedMake = make[0]?.displayName || null;
          }

          if (group.rv_model_id) {
            const model = await db
              .select({ displayName: rvModels.displayName })
              .from(rvModels)
              .where(eq(rvModels.id, group.rv_model_id))
              .limit(1);
            normalizedModel = model[0]?.displayName || null;
          }

          if (group.rv_type_id) {
            const type = await db
              .select({ displayName: rvTypes.displayName })
              .from(rvTypes)
              .where(eq(rvTypes.id, group.rv_type_id))
              .limit(1);
            normalizedType = type[0]?.displayName || null;
          }

          // Get floorplan names
          if (group.floorplan_ids && group.floorplan_ids.length > 0) {
            const floorplans = await db
              .select({ displayName: rvFloorplans.displayName })
              .from(rvFloorplans)
              .where(inArray(rvFloorplans.id, group.floorplan_ids));
            floorplanNames = floorplans.map(f => f.displayName?.toUpperCase() || '').filter(Boolean).sort();
          }

          return {
            make: group.make || '',
            model: group.model || '',
            type: group.type || '',
            years: group.years || [],
            floorplans: floorplanNames,
            normalizedMake,
            normalizedModel,
            normalizedType,
            count: group.count,
            avgPrice: group.avg_price ? parseFloat(group.avg_price) : null,
            minPrice: group.min_price ? parseFloat(group.min_price) : null,
            maxPrice: group.max_price ? parseFloat(group.max_price) : null,
            minYear: group.min_year,
            maxYear: group.max_year,
            newCount: group.new_count,
            usedCount: group.used_count,
            avgMileage: group.avg_mileage ? parseFloat(group.avg_mileage) : null,
            minMileage: group.min_mileage,
            maxMileage: group.max_mileage,
            avgLength: group.avg_length ? parseFloat(group.avg_length) : null,
            sleepsMin: group.sleeps_min,
            sleepsMax: group.sleeps_max,
            totalViews: group.total_views,
            totalSaves: group.total_saves,
            withImages: group.with_images,
            withVin: group.with_vin,
          };
        })
      );

      res.json({ groups: result, total });
    } catch (error) {
      console.error("Get model review error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get dealer summary stats (active, sold, excluded vehicles by dealer)
  app.get("/api/admin/dealer-summary", requireAdmin, async (req: Request, res: Response) => {
    try {
      const verticalFilter = req.query.vertical as string | undefined;
      const sourceFilter = req.query.source as string | undefined;

      // Build WHERE clause for vertical filter
      const verticalCondition = verticalFilter 
        ? sql`AND v.vertical = ${verticalFilter}`
        : sql``;

      // Get only dealers that have vehicles in the marketplace (much faster)
      const dealerStats = await db.execute<{
        dealer_id: string;
        dealer_name: string;
        vertical: string;
        active_count: number;
        sold_count: number;
        excluded_count: number;
        total_count: number;
        has_feeds: boolean;
      }>(sql`
        SELECT 
          d.id as dealer_id,
          d.name as dealer_name,
          COALESCE(v.vertical, 'rv') as vertical,
          COUNT(*) FILTER (WHERE v.status = 'In Stock')::int as active_count,
          COUNT(*) FILTER (WHERE v.status = 'Sold')::int as sold_count,
          COUNT(*) FILTER (
            WHERE v.status NOT IN ('In Stock', 'Sold')
            OR v.rv_type_id IS NULL
            OR v.rv_make_id IS NULL
            OR v.rv_model_id IS NULL
            OR v.rv_floorplan_id IS NULL
          )::int as excluded_count,
          COUNT(v.id)::int as total_count,
          bool_or(fc.id IS NOT NULL) as has_feeds
        FROM dealers d
        INNER JOIN vehicles v ON v.dealer_id = d.id ${verticalCondition}
        LEFT JOIN feed_configs fc ON fc.dealer_id = d.id AND fc.status = 'active'
        GROUP BY d.id, d.name, v.vertical
        HAVING COUNT(v.id) > 0
        ORDER BY total_count DESC, d.name ASC
      `);

      let dealers = dealerStats.rows.map(dealer => ({
        id: dealer.dealer_id,
        name: dealer.dealer_name,
        vertical: dealer.vertical,
        activeCount: dealer.active_count,
        soldCount: dealer.sold_count,
        excludedCount: dealer.excluded_count,
        totalCount: dealer.total_count,
        source: dealer.has_feeds ? 'feed' : 'scraper',
      }));

      // Apply source filter if provided
      if (sourceFilter) {
        dealers = dealers.filter(d => d.source === sourceFilter);
      }

      // Calculate totals from the filtered dealers list
      const totals = {
        totalDealers: dealers.length,
        totalActive: dealers.reduce((sum, d) => sum + d.activeCount, 0),
        totalSold: dealers.reduce((sum, d) => sum + d.soldCount, 0),
        totalExcluded: dealers.reduce((sum, d) => sum + d.excludedCount, 0),
        totalVehicles: dealers.reduce((sum, d) => sum + d.totalCount, 0),
      };

      res.json({ dealers, totals });
    } catch (error) {
      console.error("Get dealer summary error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all normalized types with their aliases
  app.get("/api/admin/normalized-types", requireAdmin, async (req: Request, res: Response) => {
    try {
      const types = await db.select().from(rvTypes).orderBy(rvTypes.sortOrder, rvTypes.displayName);
      
      // Get aliases for each type
      const typesWithAliases = await Promise.all(
        types.map(async (type) => {
          const aliases = await db
            .select()
            .from(rvTypeAliases)
            .where(eq(rvTypeAliases.rvTypeId, type.id))
            .orderBy(rvTypeAliases.aliasText);
          return { ...type, aliases };
        })
      );

      res.json({ types: typesWithAliases });
    } catch (error) {
      console.error("Get normalized types error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all normalized makes with their aliases
  app.get("/api/admin/normalized-makes", requireAdmin, async (req: Request, res: Response) => {
    try {
      const makes = await db.select().from(rvMakes).orderBy(rvMakes.sortOrder, rvMakes.displayName);
      
      // Get aliases and type information for each make
      const makesWithAliases = await Promise.all(
        makes.map(async (make) => {
          const aliases = await db
            .select()
            .from(rvMakeAliases)
            .where(eq(rvMakeAliases.rvMakeId, make.id))
            .orderBy(rvMakeAliases.aliasText);
          
          // Get most common type(s) for this make from vehicles
          const typeInfo = await db
            .select({
              typeId: vehicles.rvTypeId,
              typeName: rvTypes.displayName,
              count: sql<number>`count(*)::int`,
            })
            .from(vehicles)
            .leftJoin(rvTypes, eq(vehicles.rvTypeId, rvTypes.id))
            .where(eq(vehicles.rvMakeId, make.id))
            .groupBy(vehicles.rvTypeId, rvTypes.displayName)
            .orderBy(sql`count(*) DESC`)
            .limit(3);
          
          const typeNames = typeInfo
            .filter(t => t.typeName)
            .map(t => t.typeName);
          
          return { 
            ...make, 
            aliases,
            types: typeNames.length > 0 ? typeNames : null
          };
        })
      );

      res.json({ makes: makesWithAliases });
    } catch (error) {
      console.error("Get normalized makes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all normalized models with their aliases (optionally filtered by make)
  app.get("/api/admin/normalized-models", requireAdmin, async (req: Request, res: Response) => {
    try {
      const makeId = req.query.makeId as string | undefined;
      
      // Join with makes table to get parent make displayName
      let modelsQuery = db
        .select({
          id: rvModels.id,
          rvMakeId: rvModels.rvMakeId,
          standardName: rvModels.standardName,
          displayName: rvModels.displayName,
          searchSlug: rvModels.searchSlug,
          sortOrder: rvModels.sortOrder,
          createdAt: rvModels.createdAt,
          makeDisplayName: rvMakes.displayName,
        })
        .from(rvModels)
        .leftJoin(rvMakes, eq(rvModels.rvMakeId, rvMakes.id))
        .orderBy(rvModels.sortOrder, rvModels.displayName);
        
      if (makeId) {
        modelsQuery = modelsQuery.where(eq(rvModels.rvMakeId, makeId)) as any;
      }
      
      const models = await modelsQuery;
      
      // Optimization: Fetch all aliases in a single query instead of N queries
      const modelIds = models.map(m => m.id);
      const allAliases = modelIds.length > 0 
        ? await db
            .select()
            .from(rvModelAliases)
            .where(inArray(rvModelAliases.rvModelId, modelIds))
            .orderBy(rvModelAliases.aliasText)
        : [];
      
      // Group aliases by model ID
      const aliasesByModelId = new Map<string, typeof allAliases>();
      for (const alias of allAliases) {
        if (!aliasesByModelId.has(alias.rvModelId)) {
          aliasesByModelId.set(alias.rvModelId, []);
        }
        aliasesByModelId.get(alias.rvModelId)!.push(alias);
      }
      
      // Combine models with their aliases and parent make name
      const modelsWithAliases = models.map(model => ({
        ...model,
        aliases: aliasesByModelId.get(model.id) || []
      }));

      res.json({ models: modelsWithAliases });
    } catch (error) {
      console.error("Get normalized models error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update normalized entity (with merge support)
  app.patch("/api/admin/normalized/:vertical/:entityType/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType, id } = req.params;
      const { displayName } = req.body;
      
      if (!displayName || typeof displayName !== 'string') {
        return res.status(400).json({ error: "displayName is required" });
      }
      
      const trimmedName = displayName.trim();
      
      // Determine which table to update based on vertical and entityType
      let table: any;
      let aliasTable: any;
      let idField: string = '';
      
      if (entityType === 'type') {
        if (vertical === 'rv') { table = rvTypes; aliasTable = rvTypeAliases; idField = 'rvTypeId'; }
        else if (vertical === 'boat') { table = boatTypes; aliasTable = boatTypeAliases; idField = 'boatTypeId'; }
        else if (vertical === 'cycle') { table = cycleTypes; aliasTable = cycleTypeAliases; idField = 'cycleTypeId'; }
        else if (vertical === 'atv') { table = atvTypes; aliasTable = atvTypeAliases; idField = 'atvTypeId'; }
        else if (vertical === 'auto') { table = autoTypes; aliasTable = autoTypeAliases; idField = 'autoTypeId'; }
        else if (vertical === 'snowmobile') { table = snowmobileTypes; aliasTable = snowmobileTypeAliases; idField = 'snowmobileTypeId'; }
      } else if (entityType === 'make') {
        if (vertical === 'rv') { table = rvMakes; aliasTable = rvMakeAliases; idField = 'rvMakeId'; }
        else if (vertical === 'boat') { table = boatMakes; aliasTable = boatMakeAliases; idField = 'boatMakeId'; }
        else if (vertical === 'cycle') { table = cycleMakes; aliasTable = cycleMakeAliases; idField = 'cycleMakeId'; }
        else if (vertical === 'atv') { table = atvMakes; aliasTable = atvMakeAliases; idField = 'atvMakeId'; }
        else if (vertical === 'auto') { table = autoMakes; aliasTable = autoMakeAliases; idField = 'autoMakeId'; }
        else if (vertical === 'snowmobile') { table = snowmobileMakes; aliasTable = snowmobileMakeAliases; idField = 'snowmobileMakeId'; }
      } else if (entityType === 'model' && vertical === 'rv') {
        table = rvModels; aliasTable = rvModelAliases; idField = 'rvModelId';
      } else if (entityType === 'floorplan' && vertical === 'rv') {
        table = rvFloorplans; aliasTable = rvFloorplanAliases; idField = 'rvFloorplanId';
      }
      
      if (!table) {
        return res.status(400).json({ error: "Invalid vertical/entityType combination" });
      }
      
      // Check if an entity with the new name already exists
      const existing = await db.select().from(table).where(eq(table.displayName, trimmedName)).limit(1);
      
      if (existing.length > 0 && existing[0].id !== id) {
        // Entity with this name exists - need to merge
        const targetId = existing[0].id;
        
        // 1. Move all aliases from source to target
        await db.update(aliasTable)
          .set({ [idField]: targetId })
          .where(eq(aliasTable[idField], id));
        
        // 2. CASCADE: For makes, also move all related models and their floorplans
        if (entityType === 'make') {
          let modelTable: any, modelAliasTable: any, modelIdField: string = '', floorplanTable: any = null, floorplanAliasTable: any = null;
          
          // Determine model and floorplan tables based on vertical
          if (vertical === 'rv') {
            modelTable = rvModels;
            modelAliasTable = rvModelAliases;
            modelIdField = 'rvModelId';
            floorplanTable = rvFloorplans;
            floorplanAliasTable = rvFloorplanAliases;
          }
          // Add other verticals as needed...
          
          if (modelTable && modelIdField) {
            // Get all models under source make
            const sourceModels = await db.select().from(modelTable).where(eq(modelTable.rvMakeId, id));
            
            for (const sourceModel of sourceModels) {
              // Check if model already exists under target make
              const [existingModel] = await db.select().from(modelTable)
                .where(and(
                  eq(modelTable.standardName, sourceModel.standardName),
                  eq(modelTable.rvMakeId, targetId)
                ))
                .limit(1);
              
              if (existingModel) {
                // Model exists - merge by moving aliases and vehicles
                await db.update(modelAliasTable)
                  .set({ [modelIdField]: existingModel.id })
                  .where(eq(modelAliasTable[modelIdField], sourceModel.id));
                
                await db.update(vehicles)
                  .set({ rvModelId: existingModel.id })
                  .where(eq(vehicles.rvModelId, sourceModel.id));
                
                // Handle floorplans if RV
                if (floorplanTable && floorplanAliasTable) {
                  const sourceFloorplans = await db.select().from(floorplanTable).where(eq(floorplanTable.rvModelId, sourceModel.id));
                  for (const fp of sourceFloorplans) {
                    const [existingFp] = await db.select().from(floorplanTable)
                      .where(and(eq(floorplanTable.standardName, fp.standardName), eq(floorplanTable.rvModelId, existingModel.id)))
                      .limit(1);
                    
                    if (existingFp) {
                      await db.update(floorplanAliasTable).set({ rvFloorplanId: existingFp.id }).where(eq(floorplanAliasTable.rvFloorplanId, fp.id));
                      await db.update(vehicles).set({ rvFloorplanId: existingFp.id }).where(eq(vehicles.rvFloorplanId, fp.id));
                      await db.delete(floorplanAliasTable).where(eq(floorplanAliasTable.rvFloorplanId, fp.id));
                      await db.delete(floorplanTable).where(eq(floorplanTable.id, fp.id));
                    } else {
                      await db.update(floorplanTable).set({ rvModelId: existingModel.id }).where(eq(floorplanTable.id, fp.id));
                    }
                  }
                }
                
                // Delete source model and aliases
                await db.delete(modelAliasTable).where(eq(modelAliasTable[modelIdField], sourceModel.id));
                await db.delete(modelTable).where(eq(modelTable.id, sourceModel.id));
              } else {
                // Model doesn't exist - just move it to target make
                await db.update(modelTable)
                  .set({ rvMakeId: targetId })
                  .where(eq(modelTable.id, sourceModel.id));
              }
            }
          }
        }
        
        // 3. Update vehicle references to point to target
        const vehicleUpdateField = entityType === 'type' ? `${vertical}TypeId` :
                                    entityType === 'make' ? `${vertical}MakeId` :
                                    entityType === 'model' ? `${vertical}ModelId` :
                                    `${vertical}FloorplanId`;
        
        await db.update(vehicles)
          .set({ [vehicleUpdateField]: targetId })
          .where(eq((vehicles as any)[vehicleUpdateField], id));
        
        // 4. Delete the source entity
        await db.delete(table).where(eq(table.id, id));
        
        // Invalidate cache
        cacheService.invalidateAll();
        
        return res.json({ 
          merged: true, 
          targetId, 
          message: `Merged into existing ${entityType}: ${trimmedName}` 
        });
      }
      
      // No merge needed - just update the name
      await db.update(table)
        .set({ displayName: trimmedName })
        .where(eq(table.id, id));
      
      // Invalidate cache
      cacheService.invalidateAll();
      
      res.json({ merged: false, message: "Updated successfully" });
    } catch (error) {
      console.error("Update normalized entity error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete normalized entity
  app.delete("/api/admin/normalized/:vertical/:entityType/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType, id } = req.params;
      
      // Determine which table to delete from based on vertical and entityType
      let table: any;
      let aliasTable: any;
      let idField: string = '';
      
      if (entityType === 'type') {
        if (vertical === 'rv') { table = rvTypes; aliasTable = rvTypeAliases; idField = 'rvTypeId'; }
        else if (vertical === 'boat') { table = boatTypes; aliasTable = boatTypeAliases; idField = 'boatTypeId'; }
        else if (vertical === 'cycle') { table = cycleTypes; aliasTable = cycleTypeAliases; idField = 'cycleTypeId'; }
        else if (vertical === 'atv') { table = atvTypes; aliasTable = atvTypeAliases; idField = 'atvTypeId'; }
        else if (vertical === 'auto') { table = autoTypes; aliasTable = autoTypeAliases; idField = 'autoTypeId'; }
        else if (vertical === 'snowmobile') { table = snowmobileTypes; aliasTable = snowmobileTypeAliases; idField = 'snowmobileTypeId'; }
      } else if (entityType === 'make') {
        if (vertical === 'rv') { table = rvMakes; aliasTable = rvMakeAliases; idField = 'rvMakeId'; }
        else if (vertical === 'boat') { table = boatMakes; aliasTable = boatMakeAliases; idField = 'boatMakeId'; }
        else if (vertical === 'cycle') { table = cycleMakes; aliasTable = cycleMakeAliases; idField = 'cycleMakeId'; }
        else if (vertical === 'atv') { table = atvMakes; aliasTable = atvMakeAliases; idField = 'atvMakeId'; }
        else if (vertical === 'auto') { table = autoMakes; aliasTable = autoMakeAliases; idField = 'autoMakeId'; }
        else if (vertical === 'snowmobile') { table = snowmobileMakes; aliasTable = snowmobileMakeAliases; idField = 'snowmobileMakeId'; }
      } else if (entityType === 'model' && vertical === 'rv') {
        table = rvModels; aliasTable = rvModelAliases; idField = 'rvModelId';
      } else if (entityType === 'floorplan' && vertical === 'rv') {
        table = rvFloorplans; aliasTable = rvFloorplanAliases; idField = 'rvFloorplanId';
      }
      
      if (!table || !idField) {
        return res.status(400).json({ error: "Invalid vertical/entityType combination" });
      }
      
      // Get the entity name before deleting
      const entity = await db.select().from(table).where(eq(table.id, id)).limit(1);
      
      if (entity.length === 0) {
        return res.status(404).json({ error: "Entity not found" });
      }
      
      const deletedName = entity[0].displayName;
      
      // Delete all aliases first
      await db.delete(aliasTable).where(eq(aliasTable[idField as keyof typeof aliasTable], id));
      
      // Set vehicle references to null based on vertical and entityType
      if (entityType === 'type') {
        if (vertical === 'rv') await db.update(vehicles).set({ rvTypeId: null }).where(eq(vehicles.rvTypeId, id));
        else if (vertical === 'boat') await db.update(vehicles).set({ boatTypeId: null }).where(eq(vehicles.boatTypeId, id));
        else if (vertical === 'cycle') await db.update(vehicles).set({ cycleTypeId: null }).where(eq(vehicles.cycleTypeId, id));
        else if (vertical === 'atv') await db.update(vehicles).set({ atvTypeId: null }).where(eq(vehicles.atvTypeId, id));
        else if (vertical === 'auto') await db.update(vehicles).set({ autoTypeId: null }).where(eq(vehicles.autoTypeId, id));
        else if (vertical === 'snowmobile') await db.update(vehicles).set({ snowmobileTypeId: null }).where(eq(vehicles.snowmobileTypeId, id));
      } else if (entityType === 'make') {
        if (vertical === 'rv') await db.update(vehicles).set({ rvMakeId: null }).where(eq(vehicles.rvMakeId, id));
        else if (vertical === 'boat') await db.update(vehicles).set({ boatMakeId: null }).where(eq(vehicles.boatMakeId, id));
        else if (vertical === 'cycle') await db.update(vehicles).set({ cycleMakeId: null }).where(eq(vehicles.cycleMakeId, id));
        else if (vertical === 'atv') await db.update(vehicles).set({ atvMakeId: null }).where(eq(vehicles.atvMakeId, id));
        else if (vertical === 'auto') await db.update(vehicles).set({ autoMakeId: null }).where(eq(vehicles.autoMakeId, id));
        else if (vertical === 'snowmobile') await db.update(vehicles).set({ snowmobileMakeId: null }).where(eq(vehicles.snowmobileMakeId, id));
      } else if (entityType === 'model' && vertical === 'rv') {
        await db.update(vehicles).set({ rvModelId: null }).where(eq(vehicles.rvModelId, id));
      } else if (entityType === 'floorplan' && vertical === 'rv') {
        await db.update(vehicles).set({ rvFloorplanId: null }).where(eq(vehicles.rvFloorplanId, id));
      }
      
      // Delete the normalized entity
      await db.delete(table).where(eq(table.id, id));
      
      // Invalidate cache
      cacheService.invalidateAll();
      
      res.json({ 
        success: true, 
        deletedName,
        message: `Deleted ${entityType}: ${deletedName}. Associated vehicle values are now unmatched.` 
      });
    } catch (error) {
      console.error("Delete normalized entity error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Change vertical of normalized entity
  app.post("/api/admin/normalized/:vertical/:entityType/:id/change-vertical", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType, id } = req.params;
      const { newVertical } = req.body;

      if (!newVertical || !['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'].includes(newVertical)) {
        return res.status(400).json({ error: "Invalid newVertical value" });
      }

      if (vertical === newVertical) {
        return res.status(400).json({ error: "Entity is already in the target vertical" });
      }

      // Get source tables
      let sourceTable: any, sourceAliasTable: any, sourceIdField: string = '';
      if (entityType === 'type') {
        if (vertical === 'rv') { sourceTable = rvTypes; sourceAliasTable = rvTypeAliases; sourceIdField = 'rvTypeId'; }
        else if (vertical === 'boat') { sourceTable = boatTypes; sourceAliasTable = boatTypeAliases; sourceIdField = 'boatTypeId'; }
        else if (vertical === 'cycle') { sourceTable = cycleTypes; sourceAliasTable = cycleTypeAliases; sourceIdField = 'cycleTypeId'; }
        else if (vertical === 'atv') { sourceTable = atvTypes; sourceAliasTable = atvTypeAliases; sourceIdField = 'atvTypeId'; }
        else if (vertical === 'auto') { sourceTable = autoTypes; sourceAliasTable = autoTypeAliases; sourceIdField = 'autoTypeId'; }
        else if (vertical === 'snowmobile') { sourceTable = snowmobileTypes; sourceAliasTable = snowmobileTypeAliases; sourceIdField = 'snowmobileTypeId'; }
      } else if (entityType === 'make') {
        if (vertical === 'rv') { sourceTable = rvMakes; sourceAliasTable = rvMakeAliases; sourceIdField = 'rvMakeId'; }
        else if (vertical === 'boat') { sourceTable = boatMakes; sourceAliasTable = boatMakeAliases; sourceIdField = 'boatMakeId'; }
        else if (vertical === 'cycle') { sourceTable = cycleMakes; sourceAliasTable = cycleMakeAliases; sourceIdField = 'cycleMakeId'; }
        else if (vertical === 'atv') { sourceTable = atvMakes; sourceAliasTable = atvMakeAliases; sourceIdField = 'atvMakeId'; }
        else if (vertical === 'auto') { sourceTable = autoMakes; sourceAliasTable = autoMakeAliases; sourceIdField = 'autoMakeId'; }
        else if (vertical === 'snowmobile') { sourceTable = snowmobileMakes; sourceAliasTable = snowmobileMakeAliases; sourceIdField = 'snowmobileMakeId'; }
      }

      // Get target tables
      let targetTable: any, targetAliasTable: any, targetIdField: string = '';
      if (entityType === 'type') {
        if (newVertical === 'rv') { targetTable = rvTypes; targetAliasTable = rvTypeAliases; targetIdField = 'rvTypeId'; }
        else if (newVertical === 'boat') { targetTable = boatTypes; targetAliasTable = boatTypeAliases; targetIdField = 'boatTypeId'; }
        else if (newVertical === 'cycle') { targetTable = cycleTypes; targetAliasTable = cycleTypeAliases; targetIdField = 'cycleTypeId'; }
        else if (newVertical === 'atv') { targetTable = atvTypes; targetAliasTable = atvTypeAliases; targetIdField = 'atvTypeId'; }
        else if (newVertical === 'auto') { targetTable = autoTypes; targetAliasTable = autoTypeAliases; targetIdField = 'autoTypeId'; }
        else if (newVertical === 'snowmobile') { targetTable = snowmobileTypes; targetAliasTable = snowmobileTypeAliases; targetIdField = 'snowmobileTypeId'; }
      } else if (entityType === 'make') {
        if (newVertical === 'rv') { targetTable = rvMakes; targetAliasTable = rvMakeAliases; targetIdField = 'rvMakeId'; }
        else if (newVertical === 'boat') { targetTable = boatMakes; targetAliasTable = boatMakeAliases; targetIdField = 'boatMakeId'; }
        else if (newVertical === 'cycle') { targetTable = cycleMakes; targetAliasTable = cycleMakeAliases; targetIdField = 'cycleMakeId'; }
        else if (newVertical === 'atv') { targetTable = atvMakes; targetAliasTable = atvMakeAliases; targetIdField = 'atvMakeId'; }
        else if (newVertical === 'auto') { targetTable = autoMakes; targetAliasTable = autoMakeAliases; targetIdField = 'autoMakeId'; }
        else if (newVertical === 'snowmobile') { targetTable = snowmobileMakes; targetAliasTable = snowmobileMakeAliases; targetIdField = 'snowmobileMakeId'; }
      }

      if (!sourceTable || !targetTable || !sourceIdField || !targetIdField) {
        return res.status(400).json({ error: "Invalid vertical/entityType combination" });
      }

      // Get the source entity
      const [sourceEntity] = await db.select().from(sourceTable).where(eq(sourceTable.id, id)).limit(1);
      if (!sourceEntity) {
        return res.status(404).json({ error: "Entity not found" });
      }

      // Get all aliases from source
      const sourceAliases = await db.select().from(sourceAliasTable).where(eq(sourceAliasTable[sourceIdField as keyof typeof sourceAliasTable], id));

      // Check if entity already exists in target vertical (merge scenario)
      const [existingEntity] = await db.select().from(targetTable).where(eq(targetTable.standardName, sourceEntity.standardName)).limit(1);
      
      let newId: string;
      let isMerge = false;

      if (existingEntity) {
        // MERGE: Entity already exists in target vertical
        newId = existingEntity.id;
        isMerge = true;

        // Get existing aliases in target to avoid duplicates
        const existingAliases = await db.select().from(targetAliasTable).where(eq(targetAliasTable[targetIdField as keyof typeof targetAliasTable], newId));
        const existingAliasTexts = new Set(existingAliases.map(a => a.aliasText.toLowerCase()));

        // Copy only new aliases (avoid duplicates)
        for (const alias of sourceAliases) {
          if (!existingAliasTexts.has(alias.aliasText.toLowerCase())) {
            await db.insert(targetAliasTable).values({
              id: crypto.randomUUID(),
              [targetIdField]: newId,
              aliasText: alias.aliasText,
              source: alias.source,
            });
          }
        }
      } else {
        // MOVE: Create new entity in target vertical
        newId = crypto.randomUUID();
        await db.insert(targetTable).values({
          id: newId,
          standardName: sourceEntity.standardName,
          displayName: sourceEntity.displayName,
          searchSlug: sourceEntity.searchSlug,
          sortOrder: sourceEntity.sortOrder || 0,
        });

        // Copy all aliases to target vertical
        for (const alias of sourceAliases) {
          await db.insert(targetAliasTable).values({
            id: crypto.randomUUID(),
            [targetIdField]: newId,
            aliasText: alias.aliasText,
            source: alias.source,
          });
        }
      }

      // CASCADE: Handle related models if this is a make
      if (entityType === 'make') {
        // Get source and target model tables
        let sourceModelTable: any, targetModelTable: any, sourceModelAliasTable: any, targetModelAliasTable: any;
        let sourceMakeIdField: string = '', targetMakeIdField: string = '', sourceModelIdField: string = '', targetModelIdField: string = '';

        if (vertical === 'rv') { 
          sourceModelTable = rvModels; 
          sourceModelAliasTable = rvModelAliases;
          sourceMakeIdField = 'rvMakeId'; 
          sourceModelIdField = 'rvModelId';
        } else if (vertical === 'auto') { 
          sourceModelTable = autoModels; 
          sourceModelAliasTable = autoModelAliases;
          sourceMakeIdField = 'autoMakeId'; 
          sourceModelIdField = 'autoModelId';
        }

        if (newVertical === 'rv') { 
          targetModelTable = rvModels; 
          targetModelAliasTable = rvModelAliases;
          targetMakeIdField = 'rvMakeId'; 
          targetModelIdField = 'rvModelId';
        } else if (newVertical === 'auto') { 
          targetModelTable = autoModels; 
          targetModelAliasTable = autoModelAliases;
          targetMakeIdField = 'autoMakeId'; 
          targetModelIdField = 'autoModelId';
        }

        if (sourceModelTable && targetModelTable && sourceMakeIdField && targetMakeIdField) {
          // Get all models under this make
          const sourceModels = await db.select().from(sourceModelTable).where(eq(sourceModelTable[sourceMakeIdField as keyof typeof sourceModelTable], id));

          // Process each model
          for (const sourceModel of sourceModels) {
            // Check if model exists in target
            const [existingTargetModel] = await db.select().from(targetModelTable)
              .where(and(
                eq(targetModelTable.standardName, sourceModel.standardName),
                eq(targetModelTable[targetMakeIdField as keyof typeof targetModelTable], newId)
              ))
              .limit(1);

            let targetModelId: string;

            if (existingTargetModel) {
              // MERGE: Use existing model
              targetModelId = existingTargetModel.id;

              // Get existing aliases to avoid duplicates
              const existingModelAliases = await db.select().from(targetModelAliasTable)
                .where(eq(targetModelAliasTable[targetModelIdField as keyof typeof targetModelAliasTable], targetModelId));
              const existingAliasTexts = new Set(existingModelAliases.map(a => a.aliasText.toLowerCase()));

              // Copy only new aliases
              const modelAliases = await db.select().from(sourceModelAliasTable)
                .where(eq(sourceModelAliasTable[sourceModelIdField as keyof typeof sourceModelAliasTable], sourceModel.id));
              
              for (const alias of modelAliases) {
                if (!existingAliasTexts.has(alias.aliasText.toLowerCase())) {
                  await db.insert(targetModelAliasTable).values({
                    id: crypto.randomUUID(),
                    [targetModelIdField]: targetModelId,
                    aliasText: alias.aliasText,
                    source: alias.source,
                  });
                }
              }
            } else {
              // MOVE: Create new model
              targetModelId = crypto.randomUUID();
              await db.insert(targetModelTable).values({
                id: targetModelId,
                [targetMakeIdField]: newId,
                standardName: sourceModel.standardName,
                displayName: sourceModel.displayName,
                searchSlug: sourceModel.searchSlug,
                sortOrder: sourceModel.sortOrder || 0,
              });

              // Copy all aliases
              const modelAliases = await db.select().from(sourceModelAliasTable)
                .where(eq(sourceModelAliasTable[sourceModelIdField as keyof typeof sourceModelAliasTable], sourceModel.id));
              
              for (const alias of modelAliases) {
                await db.insert(targetModelAliasTable).values({
                  id: crypto.randomUUID(),
                  [targetModelIdField]: targetModelId,
                  aliasText: alias.aliasText,
                  source: alias.source,
                });
              }
            }

            // CASCADE DEEPER: Handle floorplans for this model (RV only)
            if (vertical === 'rv' || newVertical === 'rv') {
              let sourceFloorplanTable: any, targetFloorplanTable: any;
              let sourceFloorplanAliasTable: any, targetFloorplanAliasTable: any;
              let sourceFloorplanModelIdField: string = '', targetFloorplanModelIdField: string = '';
              let sourceFloorplanIdField: string = '', targetFloorplanIdField: string = '';

              if (vertical === 'rv') {
                sourceFloorplanTable = rvFloorplans;
                sourceFloorplanAliasTable = rvFloorplanAliases;
                sourceFloorplanModelIdField = 'rvModelId';
                sourceFloorplanIdField = 'rvFloorplanId';
              }

              if (newVertical === 'rv') {
                targetFloorplanTable = rvFloorplans;
                targetFloorplanAliasTable = rvFloorplanAliases;
                targetFloorplanModelIdField = 'rvModelId';
                targetFloorplanIdField = 'rvFloorplanId';
              }

              if (sourceFloorplanTable && sourceFloorplanModelIdField) {
                // Get all floorplans under this model
                const sourceFloorplans = await db.select().from(sourceFloorplanTable)
                  .where(eq(sourceFloorplanTable[sourceFloorplanModelIdField as keyof typeof sourceFloorplanTable], sourceModel.id));

                for (const sourceFloorplan of sourceFloorplans) {
                  let targetFloorplanId: string | null = null;

                  // Only create target floorplan if target vertical is also RV
                  if (targetFloorplanTable && targetFloorplanModelIdField) {
                    // Check if floorplan exists in target
                    const [existingTargetFloorplan] = await db.select().from(targetFloorplanTable)
                      .where(and(
                        eq(targetFloorplanTable.standardName, sourceFloorplan.standardName),
                        eq(targetFloorplanTable[targetFloorplanModelIdField as keyof typeof targetFloorplanTable], targetModelId)
                      ))
                      .limit(1);

                    if (existingTargetFloorplan) {
                      targetFloorplanId = existingTargetFloorplan.id;
                    } else {
                      // Create new floorplan in target
                      targetFloorplanId = crypto.randomUUID();
                      await db.insert(targetFloorplanTable).values({
                        id: targetFloorplanId,
                        [targetFloorplanModelIdField]: targetModelId,
                        standardName: sourceFloorplan.standardName,
                        displayName: sourceFloorplan.displayName,
                        searchSlug: sourceFloorplan.searchSlug,
                        description: sourceFloorplan.description,
                        sortOrder: sourceFloorplan.sortOrder || 0,
                      });

                      // Copy floorplan aliases
                      const floorplanAliases = await db.select().from(sourceFloorplanAliasTable)
                        .where(eq(sourceFloorplanAliasTable[sourceFloorplanIdField as keyof typeof sourceFloorplanAliasTable], sourceFloorplan.id));
                      
                      for (const alias of floorplanAliases) {
                        await db.insert(targetFloorplanAliasTable).values({
                          id: crypto.randomUUID(),
                          [targetFloorplanIdField]: targetFloorplanId,
                          aliasText: alias.aliasText,
                          source: alias.source,
                        });
                      }
                    }

                    // Update vehicles that reference this floorplan
                    if (vertical === 'rv' && newVertical === 'rv') {
                      await db.update(vehicles).set({
                        rvFloorplanId: targetFloorplanId,
                      }).where(eq(vehicles.rvFloorplanId, sourceFloorplan.id));
                    }
                  } else {
                    // Target is not RV, clear floorplan reference
                    const clearFloorplanFields: any = {
                      vertical: newVertical,
                      rvMakeId: null, rvModelId: null, rvTypeId: null, rvFloorplanId: null,
                      autoMakeId: null, autoModelId: null, autoTypeId: null,
                      boatMakeId: null, boatModelId: null, boatTypeId: null,
                      cycleMakeId: null, cycleModelId: null, cycleTypeId: null,
                      atvMakeId: null, atvModelId: null, atvTypeId: null,
                      snowmobileMakeId: null, snowmobileModelId: null, snowmobileTypeId: null,
                    };

                    // Set target vertical fields
                    if (newVertical === 'auto') {
                      clearFloorplanFields.autoMakeId = newId;
                      clearFloorplanFields.autoModelId = targetModelId;
                    } else if (newVertical === 'boat') {
                      clearFloorplanFields.boatMakeId = newId;
                      clearFloorplanFields.boatModelId = targetModelId;
                    } else if (newVertical === 'cycle') {
                      clearFloorplanFields.cycleMakeId = newId;
                      clearFloorplanFields.cycleModelId = targetModelId;
                    } else if (newVertical === 'atv') {
                      clearFloorplanFields.atvMakeId = newId;
                      clearFloorplanFields.atvModelId = targetModelId;
                    } else if (newVertical === 'snowmobile') {
                      clearFloorplanFields.snowmobileMakeId = newId;
                      clearFloorplanFields.snowmobileModelId = targetModelId;
                    }

                    await db.update(vehicles).set(clearFloorplanFields).where(eq(vehicles.rvFloorplanId, sourceFloorplan.id));
                  }

                  // Delete source floorplan aliases and floorplan
                  if (sourceFloorplanAliasTable && sourceFloorplanIdField) {
                    await db.delete(sourceFloorplanAliasTable).where(eq(sourceFloorplanAliasTable[sourceFloorplanIdField as keyof typeof sourceFloorplanAliasTable], sourceFloorplan.id));
                  }
                  await db.delete(sourceFloorplanTable).where(eq(sourceFloorplanTable.id, sourceFloorplan.id));
                }
              }
            }

            // Update vehicles that reference this model (but not via floorplan)
            // Clear all make/model/type fields for other verticals
            const clearFields: any = {
              vertical: newVertical,
              rvMakeId: null, rvModelId: null, rvTypeId: null, rvFloorplanId: null,
              autoMakeId: null, autoModelId: null, autoTypeId: null,
              boatMakeId: null, boatModelId: null, boatTypeId: null,
              cycleMakeId: null, cycleModelId: null, cycleTypeId: null,
              atvMakeId: null, atvModelId: null, atvTypeId: null,
              snowmobileMakeId: null, snowmobileModelId: null, snowmobileTypeId: null,
            };

            // Set the target vertical's fields
            if (newVertical === 'rv') {
              clearFields.rvMakeId = newId;
              clearFields.rvModelId = targetModelId;
            } else if (newVertical === 'auto') {
              clearFields.autoMakeId = newId;
              clearFields.autoModelId = targetModelId;
            } else if (newVertical === 'boat') {
              clearFields.boatMakeId = newId;
              clearFields.boatModelId = targetModelId;
            } else if (newVertical === 'cycle') {
              clearFields.cycleMakeId = newId;
              clearFields.cycleModelId = targetModelId;
            } else if (newVertical === 'atv') {
              clearFields.atvMakeId = newId;
              clearFields.atvModelId = targetModelId;
            } else if (newVertical === 'snowmobile') {
              clearFields.snowmobileMakeId = newId;
              clearFields.snowmobileModelId = targetModelId;
            }

            // Apply update based on source vertical
            if (vertical === 'rv') {
              await db.update(vehicles).set(clearFields).where(and(eq(vehicles.rvModelId, sourceModel.id), isNull(vehicles.rvFloorplanId)));
            } else if (vertical === 'auto') {
              await db.update(vehicles).set(clearFields).where(eq(vehicles.autoModelId, sourceModel.id));
            } else if (vertical === 'boat') {
              await db.update(vehicles).set(clearFields).where(eq(vehicles.boatModelId, sourceModel.id));
            } else if (vertical === 'cycle') {
              await db.update(vehicles).set(clearFields).where(eq(vehicles.cycleModelId, sourceModel.id));
            } else if (vertical === 'atv') {
              await db.update(vehicles).set(clearFields).where(eq(vehicles.atvModelId, sourceModel.id));
            } else if (vertical === 'snowmobile') {
              await db.update(vehicles).set(clearFields).where(eq(vehicles.snowmobileModelId, sourceModel.id));
            }

            // Delete source model aliases and model
            await db.delete(sourceModelAliasTable).where(eq(sourceModelAliasTable[sourceModelIdField as keyof typeof sourceModelAliasTable], sourceModel.id));
            await db.delete(sourceModelTable).where(eq(sourceModelTable.id, sourceModel.id));
          }
        }
      }

      // Update vehicles: change vertical and update reference ID
      if (entityType === 'type') {
        if (vertical === 'rv' && newVertical === 'auto') {
          await db.update(vehicles).set({ vertical: 'auto', autoTypeId: newId, rvTypeId: null }).where(eq(vehicles.rvTypeId, id));
        } else if (vertical === 'rv' && newVertical === 'boat') {
          await db.update(vehicles).set({ vertical: 'boat', boatTypeId: newId, rvTypeId: null }).where(eq(vehicles.rvTypeId, id));
        } else if (vertical === 'rv' && newVertical === 'cycle') {
          await db.update(vehicles).set({ vertical: 'cycle', cycleTypeId: newId, rvTypeId: null }).where(eq(vehicles.rvTypeId, id));
        } else if (vertical === 'rv' && newVertical === 'atv') {
          await db.update(vehicles).set({ vertical: 'atv', atvTypeId: newId, rvTypeId: null }).where(eq(vehicles.rvTypeId, id));
        } else if (vertical === 'rv' && newVertical === 'snowmobile') {
          await db.update(vehicles).set({ vertical: 'snowmobile', snowmobileTypeId: newId, rvTypeId: null }).where(eq(vehicles.rvTypeId, id));
        }
        // Add more combinations as needed...
      } else if (entityType === 'make') {
        // For makes, we already handled vehicle updates in the model cascade above
        // Only handle vehicles that are directly linked to make (without model)
        const makeClearFields: any = {
          vertical: newVertical,
          rvMakeId: null, rvModelId: null, rvTypeId: null, rvFloorplanId: null,
          autoMakeId: null, autoModelId: null, autoTypeId: null,
          boatMakeId: null, boatModelId: null, boatTypeId: null,
          cycleMakeId: null, cycleModelId: null, cycleTypeId: null,
          atvMakeId: null, atvModelId: null, atvTypeId: null,
          snowmobileMakeId: null, snowmobileModelId: null, snowmobileTypeId: null,
        };

        // Set target vertical's make field
        if (newVertical === 'rv') makeClearFields.rvMakeId = newId;
        else if (newVertical === 'auto') makeClearFields.autoMakeId = newId;
        else if (newVertical === 'boat') makeClearFields.boatMakeId = newId;
        else if (newVertical === 'cycle') makeClearFields.cycleMakeId = newId;
        else if (newVertical === 'atv') makeClearFields.atvMakeId = newId;
        else if (newVertical === 'snowmobile') makeClearFields.snowmobileMakeId = newId;

        // Apply update based on source vertical (for make-only vehicles)
        if (vertical === 'rv') {
          await db.update(vehicles).set(makeClearFields).where(and(eq(vehicles.rvMakeId, id), isNull(vehicles.rvModelId)));
        } else if (vertical === 'auto') {
          await db.update(vehicles).set(makeClearFields).where(and(eq(vehicles.autoMakeId, id), isNull(vehicles.autoModelId)));
        } else if (vertical === 'boat') {
          await db.update(vehicles).set(makeClearFields).where(and(eq(vehicles.boatMakeId, id), isNull(vehicles.boatModelId)));
        } else if (vertical === 'cycle') {
          await db.update(vehicles).set(makeClearFields).where(and(eq(vehicles.cycleMakeId, id), isNull(vehicles.cycleModelId)));
        } else if (vertical === 'atv') {
          await db.update(vehicles).set(makeClearFields).where(and(eq(vehicles.atvMakeId, id), isNull(vehicles.atvModelId)));
        } else if (vertical === 'snowmobile') {
          await db.update(vehicles).set(makeClearFields).where(and(eq(vehicles.snowmobileMakeId, id), isNull(vehicles.snowmobileModelId)));
        }
      }

      // Count affected vehicles
      const [vehicleCount] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.vertical, newVertical));

      // Delete source entity and aliases
      await db.delete(sourceAliasTable).where(eq(sourceAliasTable[sourceIdField as keyof typeof sourceAliasTable], id));
      await db.delete(sourceTable).where(eq(sourceTable.id, id));

      // Invalidate cache
      cacheService.invalidateAll();

      const action = isMerge ? 'Merged' : 'Moved';
      const detail = isMerge 
        ? `Merged "${sourceEntity.displayName}" from ${vertical.toUpperCase()} into existing ${newVertical.toUpperCase()} entity.`
        : `Moved "${sourceEntity.displayName}" from ${vertical.toUpperCase()} to ${newVertical.toUpperCase()}. ${sourceAliases.length} aliases copied.`;

      res.json({
        success: true,
        message: detail,
        vehiclesUpdated: vehicleCount.count,
        isMerge,
      });
    } catch (error) {
      console.error("Change vertical error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all normalized floorplans with their aliases (optionally filtered by model)
  app.get("/api/admin/normalized-floorplans", requireAdmin, async (req: Request, res: Response) => {
    try {
      const modelId = req.query.modelId as string | undefined;
      
      // Join with models and makes tables to get parent model and make displayNames
      let floorplansQuery = db
        .select({
          id: rvFloorplans.id,
          rvModelId: rvFloorplans.rvModelId,
          standardName: rvFloorplans.standardName,
          displayName: rvFloorplans.displayName,
          searchSlug: rvFloorplans.searchSlug,
          description: rvFloorplans.description,
          sortOrder: rvFloorplans.sortOrder,
          createdAt: rvFloorplans.createdAt,
          modelDisplayName: rvModels.displayName,
          makeDisplayName: rvMakes.displayName,
        })
        .from(rvFloorplans)
        .leftJoin(rvModels, eq(rvFloorplans.rvModelId, rvModels.id))
        .leftJoin(rvMakes, eq(rvModels.rvMakeId, rvMakes.id))
        .orderBy(rvFloorplans.sortOrder, rvFloorplans.displayName);
        
      if (modelId) {
        floorplansQuery = floorplansQuery.where(eq(rvFloorplans.rvModelId, modelId)) as any;
      }
      
      const floorplans = await floorplansQuery;
      
      // Optimization: Fetch all aliases in a single query instead of N queries
      const floorplanIds = floorplans.map(f => f.id);
      const allAliases = floorplanIds.length > 0
        ? await db
            .select()
            .from(rvFloorplanAliases)
            .where(inArray(rvFloorplanAliases.rvFloorplanId, floorplanIds))
            .orderBy(rvFloorplanAliases.aliasText)
        : [];
      
      // Group aliases by floorplan ID
      const aliasesByFloorplanId = new Map<string, typeof allAliases>();
      for (const alias of allAliases) {
        if (!aliasesByFloorplanId.has(alias.rvFloorplanId)) {
          aliasesByFloorplanId.set(alias.rvFloorplanId, []);
        }
        aliasesByFloorplanId.get(alias.rvFloorplanId)!.push(alias);
      }
      
      // Combine floorplans with their aliases and parent model/make names
      const floorplansWithAliases = floorplans.map(floorplan => ({
        ...floorplan,
        aliases: aliasesByFloorplanId.get(floorplan.id) || []
      }));

      res.json({ floorplans: floorplansWithAliases });
    } catch (error) {
      console.error("Get normalized floorplans error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Lead Routes
  app.post("/api/leads", async (req: Request, res: Response) => {
    try {
      const validatedData = insertLeadSchema.parse({
        ...req.body,
        userId: req.session.userId || null,
      });

      const lead = await storage.createLead(validatedData);
      res.status(201).json({ lead });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create lead error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/leads/dealer/:dealerId", async (req: Request, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Check role
      if (req.session.role !== "dealer_user" && req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Dealer access required" });
      }

      const { dealerId } = req.params;

      // Dealer users can ONLY see their own dealer's leads
      if (req.session.role === "dealer_user") {
        const user = await storage.getUser(req.session.userId);
        if (!user || user.dealerId !== dealerId) {
          return res.status(403).json({ error: "Forbidden - Can only access your own dealer's leads" });
        }
      }

      // Admin can access any dealer's leads
      const leads = await storage.getLeadsByDealer(dealerId);
      res.json({ leads });
    } catch (error) {
      console.error("Get dealer leads error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Contact Unlock Routes
  app.post("/api/contact-unlock", async (req: Request, res: Response) => {
    try {
      const validatedData = insertContactUnlockSchema.parse({
        ...req.body,
        userId: req.session.userId || null,
        sessionId: req.sessionID || null,
        ipAddress: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress) || null,
        userAgent: req.headers['user-agent'] || null,
      });

      const unlock = await storage.createContactUnlock(validatedData);
      res.status(201).json({ unlock });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create contact unlock error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/contact-unlock/:dealerId", async (req: Request, res: Response) => {
    try {
      const { dealerId } = req.params;
      const userId = req.session.userId || null;
      const sessionId = req.sessionID || null;

      const unlocks = await storage.getContactUnlocksByDealerAndUser(dealerId, userId, sessionId);
      res.json({ unlocks });
    } catch (error) {
      console.error("Get contact unlocks error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Contact Submission Routes (general inquiries, advertising, support)
  app.post("/api/contact-submissions", async (req: Request, res: Response) => {
    try {
      const validatedData = insertContactSubmissionSchema.parse(req.body);
      
      const [submission] = await db
        .insert(contactSubmissions)
        .values(validatedData)
        .returning();

      // Also create a lead for tracking in admin leads section
      const leadData = {
        userId: req.session.userId || null,
        name: validatedData.name,
        email: validatedData.email,
        phone: validatedData.phone || null,
        message: `${validatedData.subject}\n\n${validatedData.message}`,
        leadType: "general_inquiry",
        status: "new" as const,
        notes: JSON.stringify({
          inquiryType: validatedData.inquiryType,
          company: validatedData.company,
          contactSubmissionId: submission.id,
        }),
      };

      await db.insert(leads).values(leadData);

      res.status(201).json({ submission });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create contact submission error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Admin: Get all contact submissions
  app.get("/api/admin/contact-submissions", async (req: Request, res: Response) => {
    try {
      // Check authentication
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Check if user is admin
      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      const { status, inquiryType, limit = "50", offset = "0" } = req.query;
      
      let query = db.select().from(contactSubmissions);
      
      const conditions = [];
      if (status && typeof status === 'string') {
        conditions.push(eq(contactSubmissions.status, status));
      }
      if (inquiryType && typeof inquiryType === 'string') {
        conditions.push(eq(contactSubmissions.inquiryType, inquiryType));
      }
      
      if (conditions.length > 0) {
        query = query.where(and(...conditions)) as any;
      }
      
      const submissions = await query
        .orderBy(desc(contactSubmissions.createdAt))
        .limit(parseInt(limit as string))
        .offset(parseInt(offset as string));

      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(contactSubmissions)
        .where(conditions.length > 0 ? and(...conditions) : undefined);

      res.json({ submissions, total: count });
    } catch (error) {
      console.error("Get contact submissions error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Admin-only endpoints
  app.get("/api/admin/users", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      // Fetch users with their role information
      const usersWithRoles = await db.query.users.findMany({
        with: {
          roleAssignment: true,
        },
      });

      // Remove passwords from response
      const usersWithoutPasswords = usersWithRoles.map(({ password, ...user }) => user);
      res.json({ users: usersWithoutPasswords });
    } catch (error) {
      console.error("Get all users error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all available roles with their permissions
  app.get("/api/admin/roles", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      const rolesWithPermissions = await db.query.roles.findMany({
        with: {
          rolePermissions: {
            with: {
              permission: true,
            },
          },
        },
        orderBy: (roles, { asc }) => [asc(roles.name)],
      });

      res.json({ roles: rolesWithPermissions });
    } catch (error) {
      console.error("Get roles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update user's role
  app.patch("/api/admin/users/:userId/role", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      const { userId } = req.params;
      const { roleId } = req.body;

      // Validate roleId (can be null to remove role assignment)
      if (roleId !== null && roleId !== undefined) {
        const role = await db.query.roles.findFirst({
          where: eq(roles.id, roleId),
        });

        if (!role) {
          return res.status(400).json({ error: "Invalid role ID" });
        }
      }

      // Update user's role
      await db.update(users)
        .set({ roleId: roleId || null })
        .where(eq(users.id, userId));

      // Fetch updated user with role
      const updatedUser = await db.query.users.findFirst({
        where: eq(users.id, userId),
        with: {
          roleAssignment: true,
        },
      });

      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }

      const { password, ...userWithoutPassword } = updatedUser;
      res.json({ user: userWithoutPassword });
    } catch (error) {
      console.error("Update user role error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ==================== SEO MODULE ROUTES ====================

  // Get all SEO meta tag templates
  app.get("/api/admin/seo/meta-tags", requireAdmin, async (req: Request, res: Response) => {
    try {
      const metaTags = await db.query.seoMetaTags.findMany({
        orderBy: (seoMetaTags, { desc }) => [desc(seoMetaTags.priority), desc(seoMetaTags.createdAt)],
      });
      res.json({ metaTags });
    } catch (error) {
      console.error("Get SEO meta tags error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create new SEO meta tag template
  app.post("/api/admin/seo/meta-tags", requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertSeoMetaTagSchema.parse(req.body);
      const [metaTag] = await db.insert(seoMetaTags).values(data).returning();
      res.json({ metaTag });
    } catch (error) {
      console.error("Create SEO meta tag error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update SEO meta tag template
  app.patch("/api/admin/seo/meta-tags/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const data = insertSeoMetaTagSchema.partial().parse(req.body);
      
      const [metaTag] = await db
        .update(seoMetaTags)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(seoMetaTags.id, id))
        .returning();

      if (!metaTag) {
        return res.status(404).json({ error: "Meta tag template not found" });
      }

      res.json({ metaTag });
    } catch (error) {
      console.error("Update SEO meta tag error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete SEO meta tag template
  app.delete("/api/admin/seo/meta-tags/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await db.delete(seoMetaTags).where(eq(seoMetaTags.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Delete SEO meta tag error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all SEO settings
  app.get("/api/admin/seo/settings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const settings = await db.query.seoSettings.findMany({
        orderBy: (seoSettings, { asc }) => [asc(seoSettings.settingKey)],
      });
      res.json({ settings });
    } catch (error) {
      console.error("Get SEO settings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update SEO setting
  app.patch("/api/admin/seo/settings/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { settingValue } = req.body;

      if (settingValue === undefined) {
        return res.status(400).json({ error: "settingValue is required" });
      }

      const [setting] = await db
        .update(seoSettings)
        .set({ settingValue, updatedAt: new Date() })
        .where(eq(seoSettings.id, id))
        .returning();

      if (!setting) {
        return res.status(404).json({ error: "Setting not found" });
      }

      res.json({ setting });
    } catch (error) {
      console.error("Update SEO setting error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Generate and serve XML sitemap
  app.get("/sitemap.xml", async (req: Request, res: Response) => {
    try {
      // Check if sitemap is enabled
      const sitemapSetting = await db.query.seoSettings.findFirst({
        where: eq(seoSettings.settingKey, 'sitemap_enabled'),
      });

      if (sitemapSetting?.settingValue !== 'true') {
        return res.status(404).send('Sitemap disabled');
      }

      // Get all active vehicles with valid images
      const activeVehicles = await db.query.vehicles.findMany({
        where: eq(vehicles.isActive, true),
        columns: {
          id: true,
          vertical: true,
          year: true,
          make: true,
          model: true,
          updatedAt: true,
          // @ts-expect-error - primaryImageUrl exists in database but not in type
          primaryImageUrl: true,
        },
        limit: 50000, // Google sitemap limit
      });

      // Filter out vehicles without images
      // @ts-ignore - primaryImageUrl exists in database
      const vehiclesWithImages = activeVehicles.filter(v => v.primaryImageUrl);

      // Build XML sitemap
      const baseUrl = req.protocol + '://' + req.get('host');
      let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
      xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

      // Add homepage
      xml += '  <url>\n';
      xml += `    <loc>${baseUrl}/</loc>\n`;
      xml += '    <changefreq>daily</changefreq>\n';
      xml += '    <priority>1.0</priority>\n';
      xml += '  </url>\n';

      // Add vertical search pages
      const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      for (const vertical of verticals) {
        xml += '  <url>\n';
        xml += `    <loc>${baseUrl}/${vertical}/search</loc>\n`;
        xml += '    <changefreq>hourly</changefreq>\n';
        xml += '    <priority>0.9</priority>\n';
        xml += '  </url>\n';
      }

      // Add vehicle detail pages
      for (const vehicle of vehiclesWithImages) {
        const slug = `${vehicle.year}-${vehicle.make}-${vehicle.model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        xml += '  <url>\n';
        xml += `    <loc>${baseUrl}/${vehicle.vertical}/${vehicle.id}/${slug}</loc>\n`;
        xml += `    <lastmod>${vehicle.updatedAt.toISOString().split('T')[0]}</lastmod>\n`;
        xml += '    <changefreq>weekly</changefreq>\n';
        xml += '    <priority>0.7</priority>\n';
        xml += '  </url>\n';
      }

      xml += '</urlset>';

      res.header('Content-Type', 'application/xml');
      res.send(xml);
    } catch (error) {
      console.error("Generate sitemap error:", error);
      res.status(500).send('Error generating sitemap');
    }
  });

  // Serve robots.txt
  app.get("/robots.txt", async (req: Request, res: Response) => {
    try {
      const robotsSetting = await db.query.seoSettings.findFirst({
        where: eq(seoSettings.settingKey, 'robots_txt'),
      });

      if (!robotsSetting) {
        return res.status(404).send('Not found');
      }

      res.header('Content-Type', 'text/plain');
      res.send(robotsSetting.settingValue || '');
    } catch (error) {
      console.error("Serve robots.txt error:", error);
      res.status(500).send('Error serving robots.txt');
    }
  });

  // Get all SEO redirects
  app.get("/api/admin/seo/redirects", requireAdmin, async (req: Request, res: Response) => {
    try {
      const redirects = await db.query.seoRedirects.findMany({
        orderBy: (seoRedirects, { desc }) => [desc(seoRedirects.createdAt)],
      });
      res.json({ redirects });
    } catch (error) {
      console.error("Get SEO redirects error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create new SEO redirect
  app.post("/api/admin/seo/redirects", requireAdmin, async (req: Request, res: Response) => {
    try {
      const data = insertSeoRedirectSchema.parse(req.body);
      const [redirect] = await db.insert(seoRedirects).values(data).returning();
      
      // Refresh redirect cache
      await refreshRedirectCache();
      
      res.json({ redirect });
    } catch (error) {
      console.error("Create SEO redirect error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update SEO redirect
  app.patch("/api/admin/seo/redirects/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const data = insertSeoRedirectSchema.partial().parse(req.body);
      
      const [redirect] = await db
        .update(seoRedirects)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(seoRedirects.id, id))
        .returning();

      if (!redirect) {
        return res.status(404).json({ error: "Redirect not found" });
      }

      // Refresh redirect cache
      await refreshRedirectCache();

      res.json({ redirect });
    } catch (error) {
      console.error("Update SEO redirect error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete SEO redirect
  app.delete("/api/admin/seo/redirects/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id} = req.params;
      await db.delete(seoRedirects).where(eq(seoRedirects.id, id));
      
      // Refresh redirect cache
      await refreshRedirectCache();
      
      res.json({ success: true });
    } catch (error) {
      console.error("Delete SEO redirect error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all 404 errors
  app.get("/api/admin/seo/404-errors", requireAdmin, async (req: Request, res: Response) => {
    try {
      const errors = await db.query.seo404Errors.findMany({
        orderBy: (seo404Errors, { desc }) => [desc(seo404Errors.lastSeenAt)],
        limit: 100, // Limit to most recent 100
      });
      res.json({ errors });
    } catch (error) {
      console.error("Get 404 errors error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Mark 404 error as resolved
  app.patch("/api/admin/seo/404-errors/:id/resolve", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const [error] = await db
        .update(seo404Errors)
        .set({ isResolved: true })
        .where(eq(seo404Errors.id, id))
        .returning();

      if (!error) {
        return res.status(404).json({ error: "404 error not found" });
      }

      res.json({ error });
    } catch (error) {
      console.error("Resolve 404 error error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete 404 error record
  app.delete("/api/admin/seo/404-errors/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await db.delete(seo404Errors).where(eq(seo404Errors.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Delete 404 error error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // AI-Powered Content Analysis with Gemini
  app.post("/api/admin/seo/analyze-content-ai", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { content, title, description, keywords } = req.body;

      if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
        return res.status(400).json({ error: "Gemini AI API key not configured" });
      }

      // Import Gemini
      // @ts-ignore - GoogleGenAI API works at runtime
      const { GoogleGenAI } = await import("@google/genai");
      // @ts-ignore - GoogleGenAI API works at runtime
      const genai = new GoogleGenAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY);

      const prompt = `You are an SEO expert. Analyze the following content and provide specific, actionable recommendations to improve its SEO performance.

Title: ${title || 'Not provided'}
Meta Description: ${description || 'Not provided'}
Keywords: ${keywords || 'Not provided'}
Content Preview: ${content?.substring(0, 1000) || 'Not provided'}

Please provide:
1. 3-5 specific recommendations to improve SEO
2. Content quality assessment (1-10 score)
3. Keyword optimization suggestions
4. Title and description improvements
5. Overall content strategy advice

Format your response as JSON with this structure:
{
  "score": <number 1-10>,
  "recommendations": ["rec1", "rec2", ...],
  "keywordSuggestions": ["keyword1", "keyword2", ...],
  "titleSuggestion": "improved title",
  "descriptionSuggestion": "improved description",
  "contentStrategy": "overall strategy advice"
}`;

      // @ts-ignore - GoogleGenAI API works at runtime
      const result = await genai.generateContent({
        model: "gemini-1.5-flash",
        prompt,
      });

      const aiResponse = result.text;
      
      // Try to parse JSON from AI response
      let analysis;
      try {
        // Extract JSON from markdown code blocks if present
        const jsonMatch = aiResponse.match(/```json\n?([\s\S]*?)\n?```/) || aiResponse.match(/\{[\s\S]*\}/);
        const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : aiResponse;
        analysis = JSON.parse(jsonStr);
      } catch (parseError) {
        // Fallback if JSON parsing fails
        analysis = {
          score: 7,
          recommendations: [aiResponse],
          keywordSuggestions: [],
          titleSuggestion: title,
          descriptionSuggestion: description,
          contentStrategy: "AI analysis available but formatting issue occurred"
        };
      }

      res.json(analysis);
    } catch (error) {
      console.error("AI content analysis error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Content Optimization Analyzer
  app.post("/api/admin/seo/analyze-content", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { content, title, description, keywords } = req.body;

      // Strip HTML tags for text analysis
      const stripHtml = (html: string): string => {
        return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      };

      // Extract headings from HTML
      const extractHeadings = (html: string) => {
        const h1s = (html.match(/<h1[^>]*>.*?<\/h1>/gi) || []).length;
        const h2s = (html.match(/<h2[^>]*>.*?<\/h2>/gi) || []).length;
        const h3s = (html.match(/<h3[^>]*>.*?<\/h3>/gi) || []).length;
        return { h1: h1s, h2: h2s, h3: h3s };
      };

      // Extract links from HTML
      const extractLinks = (html: string) => {
        const allLinks = html.match(/<a[^>]*href=["'][^"']*["'][^>]*>/gi) || [];
        const internalLinks = allLinks.filter(link => link.includes(process.env.REPLIT_DEV_DOMAIN || 'localhost'));
        const externalLinks = allLinks.filter(link => !link.includes(process.env.REPLIT_DEV_DOMAIN || 'localhost'));
        return { 
          total: allLinks.length, 
          internal: internalLinks.length, 
          external: externalLinks.length 
        };
      };

      const textContent = stripHtml(content || '');
      const words = textContent.split(/\s+/).filter(w => w.length > 0);
      const wordCount = words.length;
      const readingTime = Math.ceil(wordCount / 200); // Average reading speed: 200 words/min

      const headings = extractHeadings(content || '');
      const links = extractLinks(content || '');

      // Calculate SEO Score (0-100)
      let score = 0;
      const recommendations: string[] = [];

      // Title analysis (15 points)
      if (title) {
        const titleLength = title.length;
        if (titleLength >= 50 && titleLength <= 60) {
          score += 15;
        } else if (titleLength >= 40 && titleLength <= 70) {
          score += 10;
          recommendations.push('Title length is acceptable but could be optimized (50-60 characters is ideal)');
        } else if (titleLength < 40) {
          score += 5;
          recommendations.push('Title is too short. Aim for 50-60 characters for better SEO');
        } else {
          score += 5;
          recommendations.push('Title is too long. Keep it under 60 characters to avoid truncation in search results');
        }
      } else {
        recommendations.push('Missing title tag - this is critical for SEO');
      }

      // Description analysis (15 points)
      if (description) {
        const descLength = description.length;
        if (descLength >= 150 && descLength <= 160) {
          score += 15;
        } else if (descLength >= 120 && descLength <= 180) {
          score += 10;
          recommendations.push('Meta description length is acceptable but could be optimized (150-160 characters is ideal)');
        } else if (descLength < 120) {
          score += 5;
          recommendations.push('Meta description is too short. Aim for 150-160 characters');
        } else {
          score += 5;
          recommendations.push('Meta description is too long. Keep it under 160 characters to avoid truncation');
        }
      } else {
        recommendations.push('Missing meta description - this helps search engines understand your page');
      }

      // Content length analysis (20 points)
      if (wordCount >= 1500) {
        score += 20;
      } else if (wordCount >= 800) {
        score += 15;
        recommendations.push('Good content length, but consider expanding to 1500+ words for better SEO');
      } else if (wordCount >= 300) {
        score += 10;
        recommendations.push('Content is a bit short. Aim for at least 800-1500 words for comprehensive coverage');
      } else {
        score += 5;
        recommendations.push('Content is too short. Search engines prefer comprehensive content (800+ words)');
      }

      // Heading structure analysis (20 points)
      if (headings.h1 === 1) {
        score += 10;
      } else if (headings.h1 === 0) {
        recommendations.push('Missing H1 tag - every page should have exactly one H1');
      } else {
        score += 5;
        recommendations.push('Multiple H1 tags detected - use only one H1 per page');
      }

      if (headings.h2 >= 2) {
        score += 10;
      } else if (headings.h2 === 1) {
        score += 5;
        recommendations.push('Add more H2 headings to improve content structure');
      } else {
        recommendations.push('No H2 headings found - use subheadings to organize content');
      }

      // Keyword analysis (15 points)
      if (keywords && keywords.length > 0) {
        const keywordArray = Array.isArray(keywords) ? keywords : keywords.split(',').map((k: string) => k.trim());
        if (keywordArray.length >= 3 && keywordArray.length <= 10) {
          score += 15;
        } else if (keywordArray.length < 3) {
          score += 8;
          recommendations.push('Add more keywords (3-10 is optimal) to improve search visibility');
        } else {
          score += 8;
          recommendations.push('Too many keywords - focus on 3-10 most relevant keywords');
        }
      } else {
        recommendations.push('No keywords specified - add 3-10 relevant keywords');
      }

      // Link analysis (15 points)
      if (links.internal >= 2 && links.external >= 1) {
        score += 15;
      } else if (links.internal >= 1) {
        score += 10;
        recommendations.push('Add more internal links to improve site navigation and SEO');
      } else {
        score += 5;
        recommendations.push('Add internal links to related content and external links to authoritative sources');
      }

      // Overall recommendations
      if (score < 60) {
        recommendations.unshift('Content needs significant SEO improvements');
      } else if (score < 80) {
        recommendations.unshift('Good SEO foundation - a few improvements could boost your ranking');
      } else {
        recommendations.unshift('Excellent SEO optimization!');
      }

      res.json({
        wordCount,
        readingTime,
        score: Math.min(100, score),
        headings,
        links,
        recommendations
      });
    } catch (error) {
      console.error("Content analysis error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Custom Scripts Management Routes
  app.get("/api/admin/seo/scripts", requireAdmin, async (req: Request, res: Response) => {
    try {
      const scripts = await db.select().from(customScripts).orderBy(customScripts.priority, customScripts.createdAt);
      res.json(scripts);
    } catch (error) {
      console.error("Get custom scripts error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/seo/scripts", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertCustomScriptSchema.parse(req.body);
      const [script] = await db.insert(customScripts).values({
        ...validatedData,
        updatedAt: new Date()
      }).returning();
      res.json(script);
    } catch (error) {
      console.error("Create custom script error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/seo/scripts/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const validatedData = insertCustomScriptSchema.partial().parse(req.body);
      
      const [script] = await db
        .update(customScripts)
        .set({
          ...validatedData,
          updatedAt: new Date()
        })
        .where(eq(customScripts.id, id))
        .returning();

      if (!script) {
        return res.status(404).json({ error: "Script not found" });
      }

      res.json(script);
    } catch (error) {
      console.error("Update custom script error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/seo/scripts/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await db.delete(customScripts).where(eq(customScripts.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Delete custom script error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Public endpoint to fetch active scripts for injection
  app.get("/api/scripts/active", async (req: Request, res: Response) => {
    try {
      const scripts = await db
        .select()
        .from(customScripts)
        .where(eq(customScripts.isActive, true))
        .orderBy(customScripts.priority);
      
      res.json(scripts);
    } catch (error) {
      console.error("Get active scripts error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/leads", async (req: Request, res: Response) => {
    try {
      // Check authentication and admin role
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.session.role !== "admin") {
        return res.status(403).json({ error: "Forbidden - Admin access required" });
      }

      const leads = await storage.getAllLeads();
      res.json({ leads });
    } catch (error) {
      console.error("Get all leads error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/contact-unlocks", requireAdmin, async (req: Request, res: Response) => {
    try {
      const unlocks = await storage.getAllContactUnlocks();
      res.json({ unlocks });
    } catch (error) {
      console.error("Get all contact unlocks error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Feed Configuration Routes
  app.get("/api/admin/feeds", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feeds = await storage.getAllFeedConfigs();
      
      // Add mapping statistics and last import job stats for each feed
      const feedsWithStats = await Promise.all(feeds.map(async (feed) => {
        const mappings = await storage.getColumnMappingsByFeedConfig(feed.id);
        const totalColumns = mappings.length; // All columns including ignored
        // Only count confirmed (green) mappings - exclude auto-suggested and ignored
        const mappedColumns = mappings.filter(m => 
          !m.isAutoSuggested && 
          m.targetField && 
          m.targetField !== "__IGNORE__"
        ).length;
        const mappingPercentage = totalColumns > 0 ? Math.round((mappedColumns / totalColumns) * 100) : 0;
        
        // Get the most recent completed import job for this feed
        const importJobs = await storage.getImportJobsByFeedConfig(feed.id);
        const lastCompletedJob = importJobs
          .filter(job => job.status === 'completed')
          .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime())[0];
        
        // Check for required field mappings (data quality)
        const requiredFields = ['make', 'model', 'year'];
        const mappedFields = mappings.map(m => m.targetField);
        const missingRequiredFields = requiredFields.filter(field => !mappedFields.includes(field));
        
        // Check for vehicles with Unknown make/model (data quality issue)
        const [unknownVehiclesResult] = await db
          .select({ count: sql<number>`count(*)` })
          .from(vehicles)
          .where(and(
            eq(vehicles.dealerId, feed.dealerId),
            eq(vehicles.make, 'Unknown')
          ));
        const unknownVehicleCount = Number(unknownVehiclesResult?.count || 0);
        
        // Data quality warnings
        const dataQualityWarnings: string[] = [];
        if (missingRequiredFields.length > 0) {
          dataQualityWarnings.push(`Missing required field mappings: ${missingRequiredFields.join(', ')}`);
        }
        if (unknownVehicleCount > 0) {
          dataQualityWarnings.push(`${unknownVehicleCount} vehicles with missing make/model data`);
        }
        
        return {
          ...feed,
          mappingStats: {
            totalColumns,
            mappedColumns,
            mappingPercentage
          },
          lastImportStats: lastCompletedJob ? {
            successfulRecords: lastCompletedJob.successfulRecords || 0,
            totalRecords: lastCompletedJob.totalRecords || 0,
            completedAt: lastCompletedJob.completedAt
          } : null,
          dataQuality: {
            missingRequiredFields,
            unknownVehicleCount,
            warnings: dataQualityWarnings,
            hasIssues: dataQualityWarnings.length > 0
          }
        };
      }));
      
      // Debug: Log data quality info
      const feedsWithIssues = feedsWithStats.filter(f => f.dataQuality.hasIssues);
      if (feedsWithIssues.length > 0) {
        console.log(`[DATA QUALITY] Found ${feedsWithIssues.length} feeds with data quality issues`);
        feedsWithIssues.slice(0, 3).forEach(f => {
          console.log(`  - Feed ${f.id}: ${f.dataQuality.warnings.join(', ')}`);
        });
      }
      
      // Disable caching to ensure fresh data quality info
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.json({ feeds: feedsWithStats });
    } catch (error) {
      console.error("Get all feeds error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Batch endpoint to get all feed IDs with running imports (performance optimization)
  // MUST come before /:id route to avoid matching "running-imports" as an ID
  app.get("/api/admin/feeds/running-imports", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Query all import jobs with running status
      const runningJobs = await db
        .select({ feedConfigId: importJobs.feedConfigId })
        .from(importJobs)
        .where(eq(importJobs.status, 'running'));
      
      // Extract unique feed IDs
      const uniqueFeedIds = new Set(runningJobs.map(job => job.feedConfigId));
      const feedIds = Array.from(uniqueFeedIds);
      
      res.json({ feedIds });
    } catch (error) {
      console.error("Get running imports error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Populate unmatched values table with all currently unmatched values from database
  app.post("/api/admin/unmatched-values/populate", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("[Unmatched Values] Starting population from current database state...");
      
      const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      const entityTypes = ['type', 'make', 'model', 'floorplan'];
      
      let added = 0;
      let skipped = 0;
      
      for (const vertical of verticals) {
        for (const entityType of entityTypes) {
          // Skip floorplan for non-RV verticals
          if (entityType === 'floorplan' && vertical !== 'rv') continue;
          
          // Determine the FK column and raw column based on vertical and entity type
          const columnMap: Record<string, Record<string, { fk: string; raw: string }>> = {
            rv: {
              type: { fk: 'rv_type_id', raw: 'type' },
              make: { fk: 'rv_make_id', raw: 'make' },
              model: { fk: 'rv_model_id', raw: 'model' },
              floorplan: { fk: 'rv_floorplan_id', raw: 'floorplan' }
            },
            boat: {
              type: { fk: 'boat_type_id', raw: 'type' },
              make: { fk: 'boat_make_id', raw: 'make' },
              model: { fk: 'boat_model_id', raw: 'model' }
            },
            cycle: {
              type: { fk: 'cycle_type_id', raw: 'type' },
              make: { fk: 'cycle_make_id', raw: 'make' },
              model: { fk: 'cycle_model_id', raw: 'model' }
            },
            atv: {
              type: { fk: 'atv_type_id', raw: 'type' },
              make: { fk: 'atv_make_id', raw: 'make' },
              model: { fk: 'atv_model_id', raw: 'model' }
            },
            auto: {
              type: { fk: 'auto_type_id', raw: 'type' },
              make: { fk: 'auto_make_id', raw: 'make' },
              model: { fk: 'auto_model_id', raw: 'model' }
            },
            snowmobile: {
              type: { fk: 'snowmobile_type_id', raw: 'type' },
              make: { fk: 'snowmobile_make_id', raw: 'make' },
              model: { fk: 'snowmobile_model_id', raw: 'model' }
            }
          };
          
          const columns = columnMap[vertical][entityType];
          if (!columns) continue;
          
          // Get all unmatched values with their frequencies
          const unmatchedResults = await db.execute(sql.raw(`
            SELECT ${columns.raw} as raw_value, COUNT(*) as frequency
            FROM vehicles
            WHERE vertical = '${vertical}'
              AND ${columns.fk} IS NULL
              AND ${columns.raw} IS NOT NULL
              AND ${columns.raw} != ''
            GROUP BY ${columns.raw}
          `));
          
          // Insert each unmatched value into unmatchedValues table
          for (const row of unmatchedResults.rows) {
            const rawValue = row.raw_value as string;
            const frequency = parseInt(row.frequency as string);
            
            // Check if it already exists
            const existing = await db
              .select()
              .from(unmatchedValues)
              .where(and(
                eq(unmatchedValues.vertical, vertical),
                eq(unmatchedValues.entityType, entityType),
                eq(unmatchedValues.rawValue, rawValue)
              ))
              .limit(1);
            
            if (existing.length === 0) {
              // Insert new unmatched value
              await db.insert(unmatchedValues).values({
                vertical,
                entityType,
                rawValue,
                frequency,
                lastSeenAt: new Date(),
                resolved: false
              });
              added++;
              console.log(`[Unmatched Values] Added ${vertical} ${entityType}: "${rawValue}" (${frequency}x)`);
            } else {
              // Already exists, update frequency if different
              if (existing[0].frequency !== frequency) {
                await db
                  .update(unmatchedValues)
                  .set({ 
                    frequency,
                    lastSeenAt: new Date()
                  })
                  .where(eq(unmatchedValues.id, existing[0].id));
                console.log(`[Unmatched Values] Updated ${vertical} ${entityType}: "${rawValue}" from ${existing[0].frequency}x to ${frequency}x`);
              }
              skipped++;
            }
          }
        }
      }
      
      console.log(`[Unmatched Values] Population complete: ${added} added, ${skipped} skipped (already existed)`);
      
      res.json({
        success: true,
        added,
        skipped,
        message: `Populated unmatched values: ${added} added, ${skipped} already existed`
      });
    } catch (error) {
      console.error("Populate unmatched values error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Recalculate unmatched values frequencies based on current database state
  // This ensures frequencies reflect current reality, not historical cumulative counts
  app.post("/api/admin/unmatched-values/recalculate", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("[Unmatched Values] Starting frequency recalculation...");
      
      // Get all unmatched values
      const allUnmatched = await db.select().from(unmatchedValues);
      
      let updated = 0;
      let removed = 0;
      
      for (const unmatched of allUnmatched) {
        const { vertical, entityType, rawValue } = unmatched;
        
        // Build the query to count current occurrences
        let currentCount = 0;
        
        // Map entity types to the appropriate foreign key column and raw value column
        const fieldMapping: Record<string, { fkColumn: string; rawColumn: string }> = {
          // RV
          'rv_type': { fkColumn: 'rv_type_id', rawColumn: 'type' },
          'type': { fkColumn: 'rv_type_id', rawColumn: 'type' }, // Legacy support
          'rv_make': { fkColumn: 'rv_make_id', rawColumn: 'make' },
          'rv_model': { fkColumn: 'rv_model_id', rawColumn: 'model' },
          'rv_floorplan': { fkColumn: 'rv_floorplan_id', rawColumn: 'floorplan' },
          // Boat
          'boat_type': { fkColumn: 'boat_type_id', rawColumn: 'type' },
          'boat_make': { fkColumn: 'boat_make_id', rawColumn: 'make' },
          'boat_model': { fkColumn: 'boat_model_id', rawColumn: 'model' },
          // Cycle
          'cycle_type': { fkColumn: 'cycle_type_id', rawColumn: 'type' },
          'cycle_make': { fkColumn: 'cycle_make_id', rawColumn: 'make' },
          'cycle_model': { fkColumn: 'cycle_model_id', rawColumn: 'model' },
          // ATV
          'atv_type': { fkColumn: 'atv_type_id', rawColumn: 'type' },
          'atv_make': { fkColumn: 'atv_make_id', rawColumn: 'make' },
          'atv_model': { fkColumn: 'atv_model_id', rawColumn: 'model' },
          // Auto
          'auto_type': { fkColumn: 'auto_type_id', rawColumn: 'type' },
          'auto_make': { fkColumn: 'auto_make_id', rawColumn: 'make' },
          'auto_model': { fkColumn: 'auto_model_id', rawColumn: 'model' },
          // Snowmobile
          'snowmobile_type': { fkColumn: 'snowmobile_type_id', rawColumn: 'type' },
          'snowmobile_make': { fkColumn: 'snowmobile_make_id', rawColumn: 'make' },
          'snowmobile_model': { fkColumn: 'snowmobile_model_id', rawColumn: 'model' },
        };
        
        const mapping = fieldMapping[entityType];
        
        if (mapping) {
          // Count vehicles where the FK is NULL and the raw value matches
          const [result] = await db
            .select({ count: sql<number>`count(*)` })
            .from(vehicles)
            .where(
              and(
                vertical ? eq(vehicles.vertical, vertical) : undefined,
                isNull(sql.raw(`${mapping.fkColumn}`)),
                eq(sql.raw(mapping.rawColumn), rawValue)
              )
            );
          
          currentCount = Number(result?.count || 0);
        }
        
        // Update or delete the unmatched value based on current count
        if (currentCount === 0) {
          // No longer exists in database - delete the unmatched value entry
          await db.delete(unmatchedValues).where(eq(unmatchedValues.id, unmatched.id));
          removed++;
          console.log(`[Unmatched Values] Removed ${entityType}:"${rawValue}" (no longer exists)`);
        } else if (currentCount !== unmatched.frequency) {
          // Update to current count
          await db
            .update(unmatchedValues)
            .set({ 
              frequency: currentCount,
              lastSeenAt: new Date()
            })
            .where(eq(unmatchedValues.id, unmatched.id));
          updated++;
          console.log(`[Unmatched Values] Updated ${entityType}:"${rawValue}" from ${unmatched.frequency}x to ${currentCount}x`);
        }
      }
      
      console.log(`[Unmatched Values] Recalculation phase 1 complete: ${updated} updated, ${removed} removed`);
      
      // PHASE 2: Discover and add NEW unmatched values that aren't in the table yet
      let added = 0;
      const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      const entityTypes = ['type', 'make', 'model', 'floorplan'];
      
      for (const vertical of verticals) {
        for (const entityType of entityTypes) {
          // Skip floorplan for non-RV
          if (entityType === 'floorplan' && vertical !== 'rv') continue;
          
          // Map to correct FK and raw columns
          const columnMap: Record<string, Record<string, { fk: string; raw: string }>> = {
            rv: {
              type: { fk: 'rv_type_id', raw: 'type' },
              make: { fk: 'rv_make_id', raw: 'make' },
              model: { fk: 'rv_model_id', raw: 'model' },
              floorplan: { fk: 'rv_floorplan_id', raw: 'floorplan' },
            },
            boat: {
              type: { fk: 'boat_type_id', raw: 'type' },
              make: { fk: 'boat_make_id', raw: 'make' },
              model: { fk: 'boat_model_id', raw: 'model' },
            },
            cycle: {
              type: { fk: 'cycle_type_id', raw: 'type' },
              make: { fk: 'cycle_make_id', raw: 'make' },
              model: { fk: 'cycle_model_id', raw: 'model' },
            },
            atv: {
              type: { fk: 'atv_type_id', raw: 'type' },
              make: { fk: 'atv_make_id', raw: 'make' },
              model: { fk: 'atv_model_id', raw: 'model' },
            },
            auto: {
              type: { fk: 'auto_type_id', raw: 'type' },
              make: { fk: 'auto_make_id', raw: 'make' },
              model: { fk: 'auto_model_id', raw: 'model' },
            },
            snowmobile: {
              type: { fk: 'snowmobile_type_id', raw: 'type' },
              make: { fk: 'snowmobile_make_id', raw: 'make' },
              model: { fk: 'snowmobile_model_id', raw: 'model' },
            },
          };
          
          const mapping = columnMap[vertical]?.[entityType];
          if (!mapping) continue;
          
          // Find all distinct raw values where FK is NULL (unmatched)
          const unmatchedInDb = await db
            .select({
              rawValue: sql.raw(mapping.raw),
              count: sql<number>`count(*)`
            })
            .from(vehicles)
            .where(
              and(
                eq(vehicles.vertical, vertical),
                isNull(sql.raw(mapping.fk)),
                isNotNull(sql.raw(mapping.raw)),
                ne(sql.raw(mapping.raw), '')
              )
            )
            .groupBy(sql.raw(mapping.raw));
          
          // Insert any that don't already exist in unmatched_values
          for (const item of unmatchedInDb) {
            const rawValue = item.rawValue as string;
            const frequency = Number(item.count);
            
            if (!rawValue) continue;
            
            // Check if it already exists
            const existing = await db
              .select()
              .from(unmatchedValues)
              .where(
                and(
                  eq(unmatchedValues.vertical, vertical),
                  eq(unmatchedValues.entityType, entityType),
                  eq(unmatchedValues.rawValue, rawValue)
                )
              );
            
            if (existing.length === 0) {
              // Insert new unmatched value
              await db.insert(unmatchedValues).values({
                vertical,
                entityType,
                rawValue,
                frequency,
                lastSeenAt: new Date(),
                resolved: false
              });
              added++;
              console.log(`[Unmatched Values] Discovered new ${vertical} ${entityType}: "${rawValue}" (${frequency}x)`);
            }
          }
        }
      }
      
      console.log(`[Unmatched Values] Recalculation complete: ${updated} updated, ${removed} removed, ${added} added`);
      
      res.json({ 
        success: true,
        updated,
        removed,
        added,
        message: `Recalculated unmatched values: ${updated} updated, ${removed} removed, ${added} newly discovered`
      });
    } catch (error) {
      console.error("Recalculate unmatched values error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // AI-powered auto-resolve: Analyzes unmatched values and automatically creates aliases
  app.post("/api/admin/unmatched-values/ai-auto-resolve", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType } = req.body;
      
      if (!vertical || !entityType) {
        return res.status(400).json({ error: "Vertical and entity type required" });
      }
      
      console.log(`[AI Auto-Resolve] Starting AI analysis for ${vertical} ${entityType}...`);
      
      // Import AI
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
        httpOptions: {
          apiVersion: "",
          baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
        },
      });
      
      // Get all unmatched values for this vertical/entity
      const unmatchedList = await db
        .select()
        .from(unmatchedValues)
        .where(
          and(
            eq(unmatchedValues.vertical, vertical),
            eq(unmatchedValues.entityType, entityType),
            eq(unmatchedValues.resolved, false)
          )
        )
        .orderBy(desc(unmatchedValues.frequency));
      
      if (unmatchedList.length === 0) {
        return res.json({ success: true, message: "No unmatched values to resolve", aliasesCreated: 0, vehiclesNormalized: 0 });
      }
      
      // Get all canonical entities for this vertical/type combination
      let canonicalEntities: Array<{ id: string; standardName: string; displayName?: string }> = [];
      
      // Types
      if (entityType === 'type') {
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvTypes.id, standardName: rvTypes.standardName, displayName: rvTypes.displayName }).from(rvTypes);
        else if (vertical === 'boat') canonicalEntities = await db.select({ id: boatTypes.id, standardName: boatTypes.standardName, displayName: boatTypes.displayName }).from(boatTypes);
        else if (vertical === 'cycle') canonicalEntities = await db.select({ id: cycleTypes.id, standardName: cycleTypes.standardName, displayName: cycleTypes.displayName }).from(cycleTypes);
        else if (vertical === 'atv') canonicalEntities = await db.select({ id: atvTypes.id, standardName: atvTypes.standardName, displayName: atvTypes.displayName }).from(atvTypes);
        else if (vertical === 'auto') canonicalEntities = await db.select({ id: autoTypes.id, standardName: autoTypes.standardName, displayName: autoTypes.displayName }).from(autoTypes);
        else if (vertical === 'snowmobile') canonicalEntities = await db.select({ id: snowmobileTypes.id, standardName: snowmobileTypes.standardName, displayName: snowmobileTypes.displayName }).from(snowmobileTypes);
      }
      // Makes
      else if (entityType === 'make') {
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvMakes.id, standardName: rvMakes.standardName, displayName: rvMakes.displayName }).from(rvMakes);
        else if (vertical === 'boat') canonicalEntities = await db.select({ id: boatMakes.id, standardName: boatMakes.standardName, displayName: boatMakes.displayName }).from(boatMakes);
        else if (vertical === 'cycle') canonicalEntities = await db.select({ id: cycleMakes.id, standardName: cycleMakes.standardName, displayName: cycleMakes.displayName }).from(cycleMakes);
        else if (vertical === 'atv') canonicalEntities = await db.select({ id: atvMakes.id, standardName: atvMakes.standardName, displayName: atvMakes.displayName }).from(atvMakes);
        else if (vertical === 'auto') canonicalEntities = await db.select({ id: autoMakes.id, standardName: autoMakes.standardName, displayName: autoMakes.displayName }).from(autoMakes);
        else if (vertical === 'snowmobile') canonicalEntities = await db.select({ id: snowmobileMakes.id, standardName: snowmobileMakes.standardName, displayName: snowmobileMakes.displayName }).from(snowmobileMakes);
      }
      // Models
      else if (entityType === 'model') {
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvModels.id, standardName: rvModels.standardName, displayName: rvModels.displayName }).from(rvModels);
        else if (vertical === 'boat') canonicalEntities = await db.select({ id: boatModels.id, standardName: boatModels.standardName, displayName: boatModels.displayName }).from(boatModels);
        else if (vertical === 'cycle') canonicalEntities = await db.select({ id: cycleModels.id, standardName: cycleModels.standardName, displayName: cycleModels.displayName }).from(cycleModels);
        else if (vertical === 'atv') canonicalEntities = await db.select({ id: atvModels.id, standardName: atvModels.standardName, displayName: atvModels.displayName }).from(atvModels);
        else if (vertical === 'auto') canonicalEntities = await db.select({ id: autoModels.id, standardName: autoModels.standardName, displayName: autoModels.displayName }).from(autoModels);
        else if (vertical === 'snowmobile') canonicalEntities = await db.select({ id: snowmobileModels.id, standardName: snowmobileModels.standardName, displayName: snowmobileModels.displayName }).from(snowmobileModels);
      }
      // Floorplans (RV only)
      else if (entityType === 'floorplan') {
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvFloorplans.id, standardName: rvFloorplans.standardName, displayName: rvFloorplans.displayName }).from(rvFloorplans);
        else return res.status(400).json({ error: "Floorplans are only supported for RVs" });
      }
      else {
        return res.status(400).json({ error: "Unsupported entity type. Must be: type, make, model, or floorplan" });
      }
      
      if (canonicalEntities.length === 0) {
        return res.status(400).json({ error: `No canonical ${entityType}s found for ${vertical}` });
      }
      
      // Limit to first 10 unmatched values to avoid token limits and ensure complete JSON responses
      const limitedUnmatchedList = unmatchedList.slice(0, 10);
      console.log(`[AI Auto-Resolve] Processing ${limitedUnmatchedList.length} of ${unmatchedList.length} unmatched values`);
      
      // Build entity-specific skip instructions
      let skipInstructions = '';
      let skipExamples = '';
      
      if (entityType === 'make' || entityType === 'type') {
        // For makes/types, skip model names
        skipInstructions = `   - Clearly a model name with numbers/series (e.g., "Catalina Summit Series 7", "Reflection 100", "Model G")`;
        skipExamples = `EXAMPLES OF WHAT TO SKIP:
✗ "Catalina Summit Series 7" (model name with number)
✗ "Reflection 100 Series" (model name with number)
✗ "Model G" (explicitly says "model")
✗ "Lineage Series M" (model name)`;
      } else if (entityType === 'model' || entityType === 'floorplan') {
        // For models/floorplans, skip obvious junk or mismatched categories
        skipInstructions = `   - Completely unrelated text (e.g., a dealer business name, contact info)`;
        skipExamples = `EXAMPLES OF WHAT TO SKIP:
✗ "N/A" (junk data)
✗ "TBD" (placeholder)
✗ "Camping World of Tampa" (dealer name, not a ${entityType})
✗ "555-1234" (phone number)`;
      }

      // Build AI prompt
      const prompt = `You are a data normalization expert for vehicle inventory systems. Your job is to be AGGRESSIVE about matching unmatched ${entityType} values to canonical names. Match ANY reasonable variation.

UNMATCHED VALUES (with frequency):
${limitedUnmatchedList.map(u => `"${u.rawValue}" (${u.frequency}x)`).join('\n')}

CANONICAL ${entityType.toUpperCase()} NAMES:
${canonicalEntities.map(e => e.standardName).join(', ')}

CRITICAL INSTRUCTIONS:
1. **MATCH AGGRESSIVELY** - Match ANY variation of a canonical ${entityType}, including:
   - Case differences: "gulfstream" → "Gulf Stream" or "CATALINA" → "Catalina"
   - Spacing: "gulfstream" → "Gulf Stream" or "Gulf Stream" → "GulfStream"
   - Extra words: "CrossRoads RV" → "CrossRoads", "Catalina Legacy Edition" → "Catalina"
   - Common typos: "DUTHMEN" → "Dutchmen", "Tiffen" → "Tiffin"
   - Abbreviations: "Chev" → "Chevrolet"
   - Partial matches: "gulf" → "Gulf Stream" if it's the only match
   - Series/edition variations: "Reflection 150 Series" → "Reflection 150"

2. **ONLY SKIP** if the value is:
${skipInstructions}
   - Obviously junk data (e.g., "N/A", "Unknown", "###", random characters)
   - A completely different category

3. **WHEN IN DOUBT, MATCH IT** - If there's ANY reasonable way a value could be a variation of a canonical name, CREATE THE MATCH

EXAMPLES OF WHAT TO MATCH:
✓ "gulfstream" → "Gulf Stream" (case/spacing)
✓ "gulf stream" → "Gulf Stream" (case)
✓ "GULF STREAM" → "Gulf Stream" (case)
✓ "CrossRoads RV" → "CrossRoads" (remove suffix)
✓ "DUTHMEN" → "Dutchmen" (typo)
✓ "Tiffin Motorhomes" → "Tiffin" (remove suffix)

${skipExamples}

Return JSON array of matches. BE AGGRESSIVE - match everything that could reasonably be a variation:
[
  { "unmatchedValue": "gulfstream", "canonicalName": "Gulf Stream", "reason": "case and spacing normalization" },
  { "unmatchedValue": "CrossRoads RV", "canonicalName": "CrossRoads", "reason": "RV suffix removal" }
]

Return ONLY the JSON array, no other text.`;

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: [{
          role: "user",
          parts: [{ text: prompt }]
        }],
        config: {
          temperature: 0.3,
          maxOutputTokens: 8000,  // Increased to handle larger responses
        }
      });

      const responseText = response.text;
      
      if (!responseText) {
        console.error("[AI Auto-Resolve] No response from AI");
        return res.status(500).json({ error: "AI analysis failed - no response" });
      }
      
      console.log("[AI Auto-Resolve] Raw AI response length:", responseText.length);
      console.log("[AI Auto-Resolve] Raw AI response:", responseText.substring(0, 500) + (responseText.length > 500 ? '...' : ''));
      
      // Clean markdown code blocks if present
      let cleaned = responseText.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(?:json)?\n?/, '');
        cleaned = cleaned.replace(/\n?```$/, '');
      }
      cleaned = cleaned.trim();
      
      console.log("[AI Auto-Resolve] Cleaned response length:", cleaned.length);
      
      // Parse AI response - try direct parse first, then extract array
      let matches;
      try {
        // Try parsing the entire cleaned response as JSON
        matches = JSON.parse(cleaned);
      } catch (e) {
        // If that fails, try to extract just the JSON array
        const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
          // Check if response was truncated (starts with [ but no closing ])
          if (cleaned.includes('[') && !cleaned.includes(']')) {
            console.error("[AI Auto-Resolve] AI response appears truncated (no closing bracket). Response:", cleaned);
            return res.status(500).json({ error: "AI response was truncated - please try again" });
          }
          console.error("[AI Auto-Resolve] No valid JSON in AI response:", cleaned);
          return res.status(500).json({ error: "AI analysis failed - no valid JSON response" });
        }
        try {
          matches = JSON.parse(jsonMatch[0]);
        } catch (parseError) {
          console.error("[AI Auto-Resolve] JSON parse failed:", parseError, "Response:", cleaned);
          return res.status(500).json({ error: "AI analysis failed - invalid JSON format" });
        }
      }
      
      if (!Array.isArray(matches)) {
        console.error("[AI Auto-Resolve] Response is not an array:", matches);
        return res.status(500).json({ error: "AI analysis failed - expected array response" });
      }
      console.log(`[AI Auto-Resolve] AI identified ${matches.length} legitimate matches`);
      
      // Create aliases
      let aliasesCreated = 0;
      
      for (const match of matches) {
        const { unmatchedValue, canonicalName, reason } = match;
        
        // Find the canonical entity ID
        const canonical = canonicalEntities.find(e => 
          e.standardName.toLowerCase() === canonicalName.toLowerCase()
        );
        
        if (!canonical) {
          console.warn(`[AI Auto-Resolve] Canonical ${entityType} "${canonicalName}" not found, skipping`);
          continue;
        }
        
        console.log(`[AI Auto-Resolve] Creating alias: "${unmatchedValue}" → "${canonicalName}" (${reason})`);
        
        // Create alias in appropriate table
        try {
          // Types
          if (entityType === 'type') {
            if (vertical === 'rv') await db.insert(rvTypeAliases).values({ rvTypeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'boat') await db.insert(boatTypeAliases).values({ boatTypeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'cycle') await db.insert(cycleTypeAliases).values({ cycleTypeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'atv') await db.insert(atvTypeAliases).values({ atvTypeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'auto') await db.insert(autoTypeAliases).values({ autoTypeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'snowmobile') await db.insert(snowmobileTypeAliases).values({ snowmobileTypeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
          }
          // Makes
          else if (entityType === 'make') {
            if (vertical === 'rv') await db.insert(rvMakeAliases).values({ rvMakeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'boat') await db.insert(boatMakeAliases).values({ boatMakeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'cycle') await db.insert(cycleMakeAliases).values({ cycleMakeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'atv') await db.insert(atvMakeAliases).values({ atvMakeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'auto') await db.insert(autoMakeAliases).values({ autoMakeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'snowmobile') await db.insert(snowmobileMakeAliases).values({ snowmobileMakeId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
          }
          // Models
          else if (entityType === 'model') {
            if (vertical === 'rv') await db.insert(rvModelAliases).values({ rvModelId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'boat') await db.insert(boatModelAliases).values({ boatModelId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'cycle') await db.insert(cycleModelAliases).values({ cycleModelId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'atv') await db.insert(atvModelAliases).values({ atvModelId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'auto') await db.insert(autoModelAliases).values({ autoModelId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
            else if (vertical === 'snowmobile') await db.insert(snowmobileModelAliases).values({ snowmobileModelId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
          }
          // Floorplans (RV only)
          else if (entityType === 'floorplan') {
            if (vertical === 'rv') await db.insert(rvFloorplanAliases).values({ rvFloorplanId: canonical.id, aliasText: unmatchedValue, source: 'auto-learned' });
          }
          
          aliasesCreated++;
          
          // Mark unmatched value as resolved
          await db
            .update(unmatchedValues)
            .set({ resolved: true })
            .where(
              and(
                eq(unmatchedValues.vertical, vertical),
                eq(unmatchedValues.entityType, entityType),
                eq(unmatchedValues.rawValue, unmatchedValue)
              )
            );
          
        } catch (error: any) {
          // Alias might already exist, that's OK
          if (!error.message?.includes('duplicate') && !error.message?.includes('unique')) {
            console.error(`[AI Auto-Resolve] Error creating alias for "${unmatchedValue}":`, error);
          }
        }
      }
      
      // Invalidate cache (but don't trigger re-normalization - user should click "Re-normalize All Vehicles" manually)
      cacheService.invalidateAll();
      
      res.json({
        success: true,
        message: `AI auto-resolve complete: ${aliasesCreated} aliases created`,
        aliasesCreated,
        skipped: unmatchedList.length - aliasesCreated,
        matches
      });
    } catch (error) {
      console.error("AI auto-resolve error:", error);
      res.status(500).json({ error: "AI auto-resolve failed" });
    }
  });

  // Find duplicate canonical entities using AI
  app.post("/api/admin/canonical/find-duplicates", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType } = req.body;
      
      if (!vertical || !entityType) {
        return res.status(400).json({ error: "Vertical and entity type required" });
      }
      
      console.log(`[Find Duplicates] Analyzing ${vertical} ${entityType} for duplicates...`);
      
      // Get all canonical entities for this vertical/type
      let canonicalEntities: Array<{ id: string; standardName: string; displayName?: string }> = [];
      
      if (entityType === 'type') {
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvTypes.id, standardName: rvTypes.standardName, displayName: rvTypes.displayName }).from(rvTypes);
        else if (vertical === 'boat') canonicalEntities = await db.select({ id: boatTypes.id, standardName: boatTypes.standardName, displayName: boatTypes.displayName }).from(boatTypes);
        else if (vertical === 'cycle') canonicalEntities = await db.select({ id: cycleTypes.id, standardName: cycleTypes.standardName, displayName: cycleTypes.displayName }).from(cycleTypes);
        else if (vertical === 'atv') canonicalEntities = await db.select({ id: atvTypes.id, standardName: atvTypes.standardName, displayName: atvTypes.displayName }).from(atvTypes);
        else if (vertical === 'auto') canonicalEntities = await db.select({ id: autoTypes.id, standardName: autoTypes.standardName, displayName: autoTypes.displayName }).from(autoTypes);
        else if (vertical === 'snowmobile') canonicalEntities = await db.select({ id: snowmobileTypes.id, standardName: snowmobileTypes.standardName, displayName: snowmobileTypes.displayName }).from(snowmobileTypes);
      } else if (entityType === 'make') {
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvMakes.id, standardName: rvMakes.standardName, displayName: rvMakes.displayName }).from(rvMakes);
        else if (vertical === 'boat') canonicalEntities = await db.select({ id: boatMakes.id, standardName: boatMakes.standardName, displayName: boatMakes.displayName }).from(boatMakes);
        else if (vertical === 'cycle') canonicalEntities = await db.select({ id: cycleMakes.id, standardName: cycleMakes.standardName, displayName: cycleMakes.displayName }).from(cycleMakes);
        else if (vertical === 'atv') canonicalEntities = await db.select({ id: atvMakes.id, standardName: atvMakes.standardName, displayName: atvMakes.displayName }).from(atvMakes);
        else if (vertical === 'auto') canonicalEntities = await db.select({ id: autoMakes.id, standardName: autoMakes.standardName, displayName: autoMakes.displayName }).from(autoMakes);
        else if (vertical === 'snowmobile') canonicalEntities = await db.select({ id: snowmobileMakes.id, standardName: snowmobileMakes.standardName, displayName: snowmobileMakes.displayName }).from(snowmobileMakes);
      } else if (entityType === 'model') {
        // For models, include parent make ID to group comparisons
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvModels.id, standardName: rvModels.standardName, displayName: rvModels.displayName, parentId: rvModels.rvMakeId }).from(rvModels);
        else if (vertical === 'boat') canonicalEntities = await db.select({ id: boatModels.id, standardName: boatModels.standardName, displayName: boatModels.displayName, parentId: boatModels.boatMakeId }).from(boatModels);
        else if (vertical === 'cycle') canonicalEntities = await db.select({ id: cycleModels.id, standardName: cycleModels.standardName, displayName: cycleModels.displayName, parentId: cycleModels.cycleMakeId }).from(cycleModels);
        else if (vertical === 'atv') canonicalEntities = await db.select({ id: atvModels.id, standardName: atvModels.standardName, displayName: atvModels.displayName, parentId: atvModels.atvMakeId }).from(atvModels);
        else if (vertical === 'auto') canonicalEntities = await db.select({ id: autoModels.id, standardName: autoModels.standardName, displayName: autoModels.displayName, parentId: autoModels.autoMakeId }).from(autoModels);
        else if (vertical === 'snowmobile') canonicalEntities = await db.select({ id: snowmobileModels.id, standardName: snowmobileModels.standardName, displayName: snowmobileModels.displayName, parentId: snowmobileModels.snowmobileMakeId }).from(snowmobileModels);
      } else if (entityType === 'floorplan') {
        // For floorplans, include parent model ID to group comparisons
        if (vertical === 'rv') canonicalEntities = await db.select({ id: rvFloorplans.id, standardName: rvFloorplans.standardName, displayName: rvFloorplans.displayName, parentId: rvFloorplans.rvModelId }).from(rvFloorplans);
        else return res.status(400).json({ error: "Floorplans are only supported for RVs" });
      }
      
      if (canonicalEntities.length === 0) {
        console.log(`[Find Duplicates] No ${vertical} ${entityType}s found in database`);
        return res.json({ duplicates: [] });
      }
      
      console.log(`[Find Duplicates] Found ${canonicalEntities.length} ${vertical} ${entityType}s in database`);
      console.log(`[Find Duplicates] Checking for duplicates using programmatic substring matching...`);
      
      // Programmatically find duplicates using substring containment
      const duplicates: any[] = [];
      
      // Create dynamic description based on entity type
      const entityTypeLabel = entityType === 'type' ? 'type' : 
                             entityType === 'make' ? 'make' :
                             entityType === 'model' ? 'model' :
                             entityType === 'floorplan' ? 'floorplan' : 'entity';
      
      // For models and floorplans, group by parent ID to only compare within same parent
      if (entityType === 'model' || entityType === 'floorplan') {
        // Group by parent (make for models, model for floorplans)
        const entitiesByParent = new Map<string, typeof canonicalEntities>();
        const parentLabel = entityType === 'model' ? 'make' : 'model';
        
        for (const entity of canonicalEntities) {
          const parentId = (entity as any).parentId;
          if (!parentId) continue; // Skip entities without a parent
          
          if (!entitiesByParent.has(parentId)) {
            entitiesByParent.set(parentId, []);
          }
          entitiesByParent.get(parentId)!.push(entity);
        }
        
        console.log(`[Find Duplicates] Grouped ${canonicalEntities.length} ${entityType}s into ${entitiesByParent.size} ${parentLabel}s`);
        
        // Compare entities only within the same parent
        for (const [parentId, entitiesInGroup] of Array.from(entitiesByParent.entries())) {
          if (entitiesInGroup.length < 2) continue; // Skip groups with only one entity
          
          for (let i = 0; i < entitiesInGroup.length; i++) {
            const entity1 = entitiesInGroup[i];
            const name1 = entity1.standardName?.toLowerCase() || '';
            
            if (!name1 || name1.length < 2) continue;
            
            for (let j = i + 1; j < entitiesInGroup.length; j++) {
              const entity2 = entitiesInGroup[j];
              const name2 = entity2.standardName?.toLowerCase() || '';
              
              if (!name2 || name2.length < 2) continue;
              
              // Check if one name contains the other (excluding exact matches)
              if (name1 !== name2) {
                // Simple containment: name2 contains all of name1
                if (name2.includes(name1) && name2 !== name1) {
                  duplicates.push({
                    id1: entity1.id,
                    id2: entity2.id,
                    name1: entity1.standardName,
                    name2: entity2.standardName,
                    confidence: 'high',
                    reason: `"${entity2.standardName}" contains "${entity1.standardName}" - likely a ${entityTypeLabel} variant`
                  });
                } 
                // Or name1 contains all of name2
                else if (name1.includes(name2) && name1 !== name2) {
                  duplicates.push({
                    id1: entity2.id,
                    id2: entity1.id,
                    name1: entity2.standardName,
                    name2: entity1.standardName,
                    confidence: 'high',
                    reason: `"${entity1.standardName}" contains "${entity2.standardName}" - likely a ${entityTypeLabel} variant`
                  });
                }
              }
            }
          }
        }
      } else {
        // For non-model entities, compare all against each other
        for (let i = 0; i < canonicalEntities.length; i++) {
          const entity1 = canonicalEntities[i];
          const name1 = entity1.standardName?.toLowerCase() || '';
          
          if (!name1 || name1.length < 2) continue;
          
          for (let j = i + 1; j < canonicalEntities.length; j++) {
            const entity2 = canonicalEntities[j];
            const name2 = entity2.standardName?.toLowerCase() || '';
            
            if (!name2 || name2.length < 2) continue;
            
            // Check if one name contains the other (excluding exact matches)
            if (name1 !== name2) {
              // Simple containment: name2 contains all of name1
              if (name2.includes(name1) && name2 !== name1) {
                duplicates.push({
                  id1: entity1.id,
                  id2: entity2.id,
                  name1: entity1.standardName,
                  name2: entity2.standardName,
                  confidence: 'high',
                  reason: `"${entity2.standardName}" contains "${entity1.standardName}" - likely a ${entityTypeLabel} variant`
                });
              } 
              // Or name1 contains all of name2
              else if (name1.includes(name2) && name1 !== name2) {
                duplicates.push({
                  id1: entity2.id,
                  id2: entity1.id,
                  name1: entity2.standardName,
                  name2: entity1.standardName,
                  confidence: 'high',
                  reason: `"${entity1.standardName}" contains "${entity2.standardName}" - likely a ${entityTypeLabel} variant`
                });
              }
            }
          }
        }
      }
      
      console.log(`[Find Duplicates] Found ${duplicates.length} potential duplicate pairs`);
      
      // Limit to first 100 to avoid overwhelming the UI
      const limitedDuplicates = duplicates.slice(0, 100);
      
      if (duplicates.length > 100) {
        console.log(`[Find Duplicates] Limiting results to first 100 pairs (out of ${duplicates.length})`);
      }
      
      res.json({ duplicates: limitedDuplicates });
    } catch (error) {
      console.error("Find duplicates error:", error);
      res.status(500).json({ error: "Failed to find duplicates" });
    }
  });

  // Check duplicate with AI - get recommendation on which to keep
  app.post("/api/admin/canonical/check-duplicate-with-ai", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { name1, name2, entityType, vertical } = req.body;
      
      if (!name1 || !name2 || !entityType) {
        return res.status(400).json({ error: "Missing required parameters" });
      }
      
      console.log(`[AI Check] Analyzing duplicate: "${name1}" vs "${name2}" (${entityType})`);
      
      // Initialize Gemini AI using Replit AI Integrations
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "",
        httpOptions: {
          apiVersion: "",
          baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL || "",
        },
      });
      
      const prompt = `You are analyzing potential duplicate entities in a vehicle marketplace database.

Entity Type: ${entityType} (${vertical} vertical)
Option 1: "${name1}"
Option 2: "${name2}"

Analyze these two ${entityType} names and provide a recommendation:

1. Are they truly duplicates/variants of the same entity?
2. Which name should be kept as the canonical/standard name?
3. Should they be kept as separate entities (Keep Both)?

Consider:
- Official vs unofficial names
- Full names vs abbreviations
- Industry standard naming conventions
- Clarity and completeness
- Brand recognition

Respond in JSON format:
{
  "recommendation": "keep_option1" | "keep_option2" | "keep_both",
  "confidence": "high" | "medium" | "low",
  "reasoning": "Brief explanation of your recommendation"
}`;

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        },
      });
      
      const aiResponse = JSON.parse(response.text || "{}");
      console.log(`[AI Check] Recommendation: ${aiResponse.recommendation} (${aiResponse.confidence} confidence)`);
      
      res.json(aiResponse);
    } catch (error) {
      console.error("AI check error:", error);
      res.status(500).json({ error: "Failed to get AI recommendation" });
    }
  });

  // Merge duplicate canonical entities
  app.post("/api/admin/canonical/merge", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType, keepId, removeId } = req.body;
      
      if (!vertical || !entityType || !keepId || !removeId) {
        return res.status(400).json({ error: "Missing required parameters" });
      }
      
      console.log(`[Merge] Merging ${vertical} ${entityType}: keeping ${keepId}, removing ${removeId}`);
      
      // Transfer aliases from removeId to keepId
      if (entityType === 'type') {
        if (vertical === 'rv') {
          await db.update(rvTypeAliases).set({ rvTypeId: keepId }).where(eq(rvTypeAliases.rvTypeId, removeId));
          await db.delete(rvTypes).where(eq(rvTypes.id, removeId));
        } else if (vertical === 'boat') {
          await db.update(boatTypeAliases).set({ boatTypeId: keepId }).where(eq(boatTypeAliases.boatTypeId, removeId));
          await db.delete(boatTypes).where(eq(boatTypes.id, removeId));
        } else if (vertical === 'cycle') {
          await db.update(cycleTypeAliases).set({ cycleTypeId: keepId }).where(eq(cycleTypeAliases.cycleTypeId, removeId));
          await db.delete(cycleTypes).where(eq(cycleTypes.id, removeId));
        } else if (vertical === 'atv') {
          await db.update(atvTypeAliases).set({ atvTypeId: keepId }).where(eq(atvTypeAliases.atvTypeId, removeId));
          await db.delete(atvTypes).where(eq(atvTypes.id, removeId));
        } else if (vertical === 'auto') {
          await db.update(autoTypeAliases).set({ autoTypeId: keepId }).where(eq(autoTypeAliases.autoTypeId, removeId));
          await db.delete(autoTypes).where(eq(autoTypes.id, removeId));
        } else if (vertical === 'snowmobile') {
          await db.update(snowmobileTypeAliases).set({ snowmobileTypeId: keepId }).where(eq(snowmobileTypeAliases.snowmobileTypeId, removeId));
          await db.delete(snowmobileTypes).where(eq(snowmobileTypes.id, removeId));
        }
      } else if (entityType === 'make') {
        if (vertical === 'rv') {
          await db.update(rvMakeAliases).set({ rvMakeId: keepId }).where(eq(rvMakeAliases.rvMakeId, removeId));
          
          // Handle duplicate models before updating make references
          const keepModels = await db.select().from(rvModels).where(eq(rvModels.rvMakeId, keepId));
          const removeModels = await db.select().from(rvModels).where(eq(rvModels.rvMakeId, removeId));
          
          console.log(`[Merge] Found ${keepModels.length} models in keepMake, ${removeModels.length} models in removeMake`);
          
          // Track which removeModel IDs we've successfully merged (deleted)
          const mergedModelIds = new Set<string>();
          
          for (const removeModel of removeModels) {
            const duplicateKeepModel = keepModels.find(m => m.standardName === removeModel.standardName);
            if (duplicateKeepModel) {
              console.log(`[Merge] Found duplicate model "${removeModel.standardName}" (${removeModel.id}) - merging into ${duplicateKeepModel.id}`);
              
              // First, handle duplicate floorplans between the two models
              const keepFloorplans = await db.select().from(rvFloorplans).where(eq(rvFloorplans.rvModelId, duplicateKeepModel.id));
              const removeFloorplans = await db.select().from(rvFloorplans).where(eq(rvFloorplans.rvModelId, removeModel.id));
              
              console.log(`[Merge] Found ${keepFloorplans.length} floorplans in keepModel, ${removeFloorplans.length} floorplans in removeModel`);
              
              for (const removeFloorplan of removeFloorplans) {
                const duplicateKeepFloorplan = keepFloorplans.find(f => f.standardName === removeFloorplan.standardName);
                if (duplicateKeepFloorplan) {
                  console.log(`[Merge] Found duplicate floorplan "${removeFloorplan.standardName}" - merging into ${duplicateKeepFloorplan.id}`);
                  // Transfer vehicles to the keep floorplan
                  await db.update(vehicles).set({ rvFloorplanId: duplicateKeepFloorplan.id }).where(eq(vehicles.rvFloorplanId, removeFloorplan.id));
                  // Delete the duplicate floorplan
                  await db.delete(rvFloorplans).where(eq(rvFloorplans.id, removeFloorplan.id));
                }
              }
              
              // Update remaining floorplans to point to the keep model
              await db.update(rvFloorplans).set({ rvModelId: duplicateKeepModel.id }).where(eq(rvFloorplans.rvModelId, removeModel.id));
              
              // Now merge the model
              await db.update(rvModelAliases).set({ rvModelId: duplicateKeepModel.id }).where(eq(rvModelAliases.rvModelId, removeModel.id));
              await db.update(vehicles).set({ rvModelId: duplicateKeepModel.id }).where(eq(vehicles.rvModelId, removeModel.id));
              await db.delete(rvModels).where(eq(rvModels.id, removeModel.id));
              mergedModelIds.add(removeModel.id);
            }
          }
          
          console.log(`[Merge] Merged ${mergedModelIds.size} duplicate models`);
          
          // Verify no duplicates remain before bulk update
          const remainingRemoveModels = await db.select().from(rvModels).where(eq(rvModels.rvMakeId, removeId));
          console.log(`[Merge] ${remainingRemoveModels.length} models remaining in removeMake after duplicate cleanup`);
          for (const model of remainingRemoveModels) {
            const conflict = keepModels.find(m => m.standardName === model.standardName);
            if (conflict) {
              console.error(`[Merge] ERROR: Model "${model.standardName}" (${model.id}) would conflict with ${conflict.id} - this should have been caught!`);
            }
          }
          
          // Update remaining models to point to new make
          await db.update(rvModels).set({ rvMakeId: keepId }).where(eq(rvModels.rvMakeId, removeId));
          await db.update(vehicles).set({ rvMakeId: keepId }).where(eq(vehicles.rvMakeId, removeId));
          await db.delete(rvMakes).where(eq(rvMakes.id, removeId));
        } else if (vertical === 'boat') {
          await db.update(boatMakeAliases).set({ boatMakeId: keepId }).where(eq(boatMakeAliases.boatMakeId, removeId));
          const keepModels = await db.select().from(boatModels).where(eq(boatModels.boatMakeId, keepId));
          const removeModels = await db.select().from(boatModels).where(eq(boatModels.boatMakeId, removeId));
          for (const removeModel of removeModels) {
            const duplicateKeepModel = keepModels.find(m => m.standardName === removeModel.standardName);
            if (duplicateKeepModel) {
              await db.update(boatModelAliases).set({ boatModelId: duplicateKeepModel.id }).where(eq(boatModelAliases.boatModelId, removeModel.id));
              await db.update(vehicles).set({ boatModelId: duplicateKeepModel.id }).where(eq(vehicles.boatModelId, removeModel.id));
              await db.delete(boatModels).where(eq(boatModels.id, removeModel.id));
            }
          }
          await db.update(boatModels).set({ boatMakeId: keepId }).where(eq(boatModels.boatMakeId, removeId));
          await db.update(vehicles).set({ boatMakeId: keepId }).where(eq(vehicles.boatMakeId, removeId));
          await db.delete(boatMakes).where(eq(boatMakes.id, removeId));
        } else if (vertical === 'cycle') {
          await db.update(cycleMakeAliases).set({ cycleMakeId: keepId }).where(eq(cycleMakeAliases.cycleMakeId, removeId));
          const keepModels = await db.select().from(cycleModels).where(eq(cycleModels.cycleMakeId, keepId));
          const removeModels = await db.select().from(cycleModels).where(eq(cycleModels.cycleMakeId, removeId));
          for (const removeModel of removeModels) {
            const duplicateKeepModel = keepModels.find(m => m.standardName === removeModel.standardName);
            if (duplicateKeepModel) {
              await db.update(cycleModelAliases).set({ cycleModelId: duplicateKeepModel.id }).where(eq(cycleModelAliases.cycleModelId, removeModel.id));
              await db.update(vehicles).set({ cycleModelId: duplicateKeepModel.id }).where(eq(vehicles.cycleModelId, removeModel.id));
              await db.delete(cycleModels).where(eq(cycleModels.id, removeModel.id));
            }
          }
          await db.update(cycleModels).set({ cycleMakeId: keepId }).where(eq(cycleModels.cycleMakeId, removeId));
          await db.update(vehicles).set({ cycleMakeId: keepId }).where(eq(vehicles.cycleMakeId, removeId));
          await db.delete(cycleMakes).where(eq(cycleMakes.id, removeId));
        } else if (vertical === 'atv') {
          await db.update(atvMakeAliases).set({ atvMakeId: keepId }).where(eq(atvMakeAliases.atvMakeId, removeId));
          const keepModels = await db.select().from(atvModels).where(eq(atvModels.atvMakeId, keepId));
          const removeModels = await db.select().from(atvModels).where(eq(atvModels.atvMakeId, removeId));
          for (const removeModel of removeModels) {
            const duplicateKeepModel = keepModels.find(m => m.standardName === removeModel.standardName);
            if (duplicateKeepModel) {
              await db.update(atvModelAliases).set({ atvModelId: duplicateKeepModel.id }).where(eq(atvModelAliases.atvModelId, removeModel.id));
              await db.update(vehicles).set({ atvModelId: duplicateKeepModel.id }).where(eq(vehicles.atvModelId, removeModel.id));
              await db.delete(atvModels).where(eq(atvModels.id, removeModel.id));
            }
          }
          await db.update(atvModels).set({ atvMakeId: keepId }).where(eq(atvModels.atvMakeId, removeId));
          await db.update(vehicles).set({ atvMakeId: keepId }).where(eq(vehicles.atvMakeId, removeId));
          await db.delete(atvMakes).where(eq(atvMakes.id, removeId));
        } else if (vertical === 'auto') {
          await db.update(autoMakeAliases).set({ autoMakeId: keepId }).where(eq(autoMakeAliases.autoMakeId, removeId));
          const keepModels = await db.select().from(autoModels).where(eq(autoModels.autoMakeId, keepId));
          const removeModels = await db.select().from(autoModels).where(eq(autoModels.autoMakeId, removeId));
          for (const removeModel of removeModels) {
            const duplicateKeepModel = keepModels.find(m => m.standardName === removeModel.standardName);
            if (duplicateKeepModel) {
              await db.update(autoModelAliases).set({ autoModelId: duplicateKeepModel.id }).where(eq(autoModelAliases.autoModelId, removeModel.id));
              await db.update(vehicles).set({ autoModelId: duplicateKeepModel.id }).where(eq(vehicles.autoModelId, removeModel.id));
              await db.delete(autoModels).where(eq(autoModels.id, removeModel.id));
            }
          }
          await db.update(autoModels).set({ autoMakeId: keepId }).where(eq(autoModels.autoMakeId, removeId));
          await db.update(vehicles).set({ autoMakeId: keepId }).where(eq(vehicles.autoMakeId, removeId));
          await db.delete(autoMakes).where(eq(autoMakes.id, removeId));
        } else if (vertical === 'snowmobile') {
          await db.update(snowmobileMakeAliases).set({ snowmobileMakeId: keepId }).where(eq(snowmobileMakeAliases.snowmobileMakeId, removeId));
          const keepModels = await db.select().from(snowmobileModels).where(eq(snowmobileModels.snowmobileMakeId, keepId));
          const removeModels = await db.select().from(snowmobileModels).where(eq(snowmobileModels.snowmobileMakeId, removeId));
          for (const removeModel of removeModels) {
            const duplicateKeepModel = keepModels.find(m => m.standardName === removeModel.standardName);
            if (duplicateKeepModel) {
              await db.update(snowmobileModelAliases).set({ snowmobileModelId: duplicateKeepModel.id }).where(eq(snowmobileModelAliases.snowmobileModelId, removeModel.id));
              await db.update(vehicles).set({ snowmobileModelId: duplicateKeepModel.id }).where(eq(vehicles.snowmobileModelId, removeModel.id));
              await db.delete(snowmobileModels).where(eq(snowmobileModels.id, removeModel.id));
            }
          }
          await db.update(snowmobileModels).set({ snowmobileMakeId: keepId }).where(eq(snowmobileModels.snowmobileMakeId, removeId));
          await db.update(vehicles).set({ snowmobileMakeId: keepId }).where(eq(vehicles.snowmobileMakeId, removeId));
          await db.delete(snowmobileMakes).where(eq(snowmobileMakes.id, removeId));
        }
      } else if (entityType === 'model') {
        if (vertical === 'rv') {
          // Handle floorplans first before merging models
          const keepFloorplans = await db.select().from(rvFloorplans).where(eq(rvFloorplans.rvModelId, keepId));
          const removeFloorplans = await db.select().from(rvFloorplans).where(eq(rvFloorplans.rvModelId, removeId));
          
          console.log(`[Merge Model] Found ${keepFloorplans.length} floorplans in keepModel, ${removeFloorplans.length} floorplans in removeModel`);
          
          for (const removeFloorplan of removeFloorplans) {
            const duplicateKeepFloorplan = keepFloorplans.find(f => f.standardName === removeFloorplan.standardName);
            if (duplicateKeepFloorplan) {
              console.log(`[Merge Model] Found duplicate floorplan "${removeFloorplan.standardName}" - merging into ${duplicateKeepFloorplan.id}`);
              // Transfer vehicles to the keep floorplan
              await db.update(vehicles).set({ rvFloorplanId: duplicateKeepFloorplan.id }).where(eq(vehicles.rvFloorplanId, removeFloorplan.id));
              // Transfer aliases
              await db.update(rvFloorplanAliases).set({ rvFloorplanId: duplicateKeepFloorplan.id }).where(eq(rvFloorplanAliases.rvFloorplanId, removeFloorplan.id));
              // Delete the duplicate floorplan
              await db.delete(rvFloorplans).where(eq(rvFloorplans.id, removeFloorplan.id));
            }
          }
          
          // Update remaining floorplans to point to the keep model
          await db.update(rvFloorplans).set({ rvModelId: keepId }).where(eq(rvFloorplans.rvModelId, removeId));
          
          // Now merge the model
          await db.update(rvModelAliases).set({ rvModelId: keepId }).where(eq(rvModelAliases.rvModelId, removeId));
          await db.update(vehicles).set({ rvModelId: keepId }).where(eq(vehicles.rvModelId, removeId));
          await db.delete(rvModels).where(eq(rvModels.id, removeId));
        } else if (vertical === 'boat') {
          await db.update(boatModelAliases).set({ boatModelId: keepId }).where(eq(boatModelAliases.boatModelId, removeId));
          await db.update(vehicles).set({ boatModelId: keepId }).where(eq(vehicles.boatModelId, removeId));
          await db.delete(boatModels).where(eq(boatModels.id, removeId));
        } else if (vertical === 'cycle') {
          await db.update(cycleModelAliases).set({ cycleModelId: keepId }).where(eq(cycleModelAliases.cycleModelId, removeId));
          await db.update(vehicles).set({ cycleModelId: keepId }).where(eq(vehicles.cycleModelId, removeId));
          await db.delete(cycleModels).where(eq(cycleModels.id, removeId));
        } else if (vertical === 'atv') {
          await db.update(atvModelAliases).set({ atvModelId: keepId }).where(eq(atvModelAliases.atvModelId, removeId));
          await db.update(vehicles).set({ atvModelId: keepId }).where(eq(vehicles.atvModelId, removeId));
          await db.delete(atvModels).where(eq(atvModels.id, removeId));
        } else if (vertical === 'auto') {
          await db.update(autoModelAliases).set({ autoModelId: keepId }).where(eq(autoModelAliases.autoModelId, removeId));
          await db.update(vehicles).set({ autoModelId: keepId }).where(eq(vehicles.autoModelId, removeId));
          await db.delete(autoModels).where(eq(autoModels.id, removeId));
        } else if (vertical === 'snowmobile') {
          await db.update(snowmobileModelAliases).set({ snowmobileModelId: keepId }).where(eq(snowmobileModelAliases.snowmobileModelId, removeId));
          await db.update(vehicles).set({ snowmobileModelId: keepId }).where(eq(vehicles.snowmobileModelId, removeId));
          await db.delete(snowmobileModels).where(eq(snowmobileModels.id, removeId));
        }
      } else if (entityType === 'floorplan' && vertical === 'rv') {
        await db.update(rvFloorplanAliases).set({ rvFloorplanId: keepId }).where(eq(rvFloorplanAliases.rvFloorplanId, removeId));
        await db.update(vehicles).set({ rvFloorplanId: keepId }).where(eq(vehicles.rvFloorplanId, removeId));
        await db.delete(rvFloorplans).where(eq(rvFloorplans.id, removeId));
      }
      
      // Invalidate cache
      cacheService.invalidateAll();
      
      console.log(`[Merge] Successfully merged ${entityType} ${removeId} into ${keepId}`);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Merge error:", error);
      res.status(500).json({ error: "Failed to merge entities" });
    }
  });

  // Re-normalize existing vehicles using current aliases
  // This applies newly created aliases to vehicles that were inserted before the aliases existed
  app.post("/api/admin/renormalize-vehicles", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, entityType } = req.body;
      
      // Initialize progress tracking
      reNormalizationProgress = {
        isRunning: true,
        vertical: vertical || 'all',
        entityType: entityType || 'all',
        currentBatch: 0,
        totalBatches: 0,
        vehiclesProcessed: 0,
        vehiclesUpdated: 0,
        startTime: Date.now(),
      };
      
      console.log(`[Re-Normalize] Starting re-normalization for ${vertical || 'all'} ${entityType || 'all entities'}...`);
      
      let totalUpdated = 0;
      const verticals = vertical ? [vertical] : ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      
      // IMPORTANT: Always normalize in dependency order to ensure parent entities exist
      // If user specifically requested 'model', we MUST also normalize 'make' first
      // If user specifically requested 'floorplan', we MUST also normalize 'make' and 'model' first
      let entityTypes: string[] = [];
      if (entityType === 'floorplan') {
        entityTypes = ['type', 'make', 'model', 'floorplan'];
      } else if (entityType === 'model') {
        entityTypes = ['type', 'make', 'model'];
      } else if (entityType === 'make') {
        entityTypes = ['type', 'make'];
      } else if (entityType === 'type') {
        entityTypes = ['type'];
      } else {
        // No specific entity type - normalize everything
        entityTypes = ['type', 'make', 'model', 'floorplan'];
      }
      
      const BATCH_SIZE = 1000;
      
      for (const v of verticals) {
        for (const et of entityTypes) {
          // Skip floorplan for non-RV
          if (et === 'floorplan' && v !== 'rv') continue;
          
          // Determine the FK column and raw column based on vertical and entity type
          const columnMap: Record<string, Record<string, { fk: string; raw: string }>> = {
            rv: {
              type: { fk: 'rv_type_id', raw: 'type' },
              make: { fk: 'rv_make_id', raw: 'make' },
              model: { fk: 'rv_model_id', raw: 'model' },
              floorplan: { fk: 'rv_floorplan_id', raw: 'floorplan' },
            },
            boat: {
              type: { fk: 'boat_type_id', raw: 'type' },
              make: { fk: 'boat_make_id', raw: 'make' },
              model: { fk: 'boat_model_id', raw: 'model' },
            },
            cycle: {
              type: { fk: 'cycle_type_id', raw: 'type' },
              make: { fk: 'cycle_make_id', raw: 'make' },
              model: { fk: 'cycle_model_id', raw: 'model' },
            },
            atv: {
              type: { fk: 'atv_type_id', raw: 'type' },
              make: { fk: 'atv_make_id', raw: 'make' },
              model: { fk: 'atv_model_id', raw: 'model' },
            },
            auto: {
              type: { fk: 'auto_type_id', raw: 'type' },
              make: { fk: 'auto_make_id', raw: 'make' },
              model: { fk: 'auto_model_id', raw: 'model' },
            },
            snowmobile: {
              type: { fk: 'snowmobile_type_id', raw: 'type' },
              make: { fk: 'snowmobile_make_id', raw: 'make' },
              model: { fk: 'snowmobile_model_id', raw: 'model' },
            },
          };
          
          const mapping = columnMap[v]?.[et];
          if (!mapping) continue;
          
          // Process in batches until no more vehicles need normalization
          let batchCount = 0;
          let hasMore = true;
          
          while (hasMore) {
            // Find vehicles with non-NULL raw value (regardless of FK state)
            // This allows re-normalization to apply new aliases to already-normalized vehicles
            const vehiclesToUpdate = await db
              .select()
              .from(vehicles)
              .where(
                and(
                  eq(vehicles.vertical, v),
                  sql`${sql.identifier(mapping.raw)} IS NOT NULL`
                )
              )
              .limit(BATCH_SIZE)
              .offset(batchCount * BATCH_SIZE);
            
            if (vehiclesToUpdate.length === 0) {
              hasMore = false;
              break;
            }
            
            batchCount++;
            
            // Update progress tracking
            reNormalizationProgress.currentBatch = batchCount;
            reNormalizationProgress.vehiclesProcessed += vehiclesToUpdate.length;
            
            console.log(`[Re-Normalize] Batch ${batchCount}: Processing ${vehiclesToUpdate.length} ${v} vehicles for ${et} re-normalization`);
            
            let batchUpdated = 0;
            
            // Re-normalize each vehicle
            for (const vehicle of vehiclesToUpdate) {
              try {
                const rawValue = vehicle[mapping.raw as keyof typeof vehicle] as string | null;
                if (!rawValue) continue;
                
                const currentFkValue = vehicle[mapping.fk as keyof typeof vehicle] as string | null;
                let normalizedId: string | null = null;
                
                // Run normalization based on entity type
                if (et === 'type') {
                  normalizedId = await normalizationService.normalizeType(rawValue, v);
                } else if (et === 'make') {
                  normalizedId = await normalizationService.normalizeMake(rawValue, v);
                } else if (et === 'model') {
                  // For models, we need the make ID
                  const makeIdField = `${v}_make_id` as keyof typeof vehicle;
                  const makeId = vehicle[makeIdField] as string | null;
                  normalizedId = await normalizationService.normalizeModel(rawValue, makeId, v);
                } else if (et === 'floorplan' && v === 'rv') {
                  // For floorplans, we need the model ID
                  const modelId = vehicle.rvModelId as string | null;
                  normalizedId = await normalizationService.normalizeFloorplan(rawValue, modelId);
                }
                
                // Update vehicle ONLY if the normalized ID is different from current FK
                if (normalizedId && normalizedId !== currentFkValue) {
                  // Use parameterized SQL for dynamic column updates
                  await db.execute(
                    sql`UPDATE vehicles SET ${sql.identifier(mapping.fk)} = ${normalizedId} WHERE id = ${vehicle.id}`
                  );
                  batchUpdated++;
                  totalUpdated++;
                  reNormalizationProgress.vehiclesUpdated++;
                }
              } catch (error) {
                console.error(`[Re-Normalize] Error processing vehicle ${vehicle.id}:`, error);
              }
            }
            
            console.log(`[Re-Normalize] Batch ${batchCount}: Updated ${batchUpdated}/${vehiclesToUpdate.length} vehicles`);
            
            // Stop if no progress is being made (no matching aliases exist for these values)
            if (batchUpdated === 0) {
              console.log(`[Re-Normalize] Stopping ${v} ${et}: No aliases found for remaining unmatched values`);
              hasMore = false;
              break;
            }
            
            // If we processed less than BATCH_SIZE, we're done
            if (vehiclesToUpdate.length < BATCH_SIZE) {
              hasMore = false;
            }
          }
          
          console.log(`[Re-Normalize] Completed ${v} ${et}: Processed ${batchCount} batches, updated ${totalUpdated} total vehicles`);
        }
      }
      
      // Recalculate unmatched values to reflect the changes
      console.log(`[Re-Normalize] Re-normalization complete. Updated ${totalUpdated} total vehicles. Recalculating unmatched values...`);
      
      // Trigger recalculation (don't await, let it run async)
      fetch(`http://localhost:${process.env.PORT || 5000}/api/admin/unmatched-values/recalculate`, {
        method: 'POST',
        headers: {
          'Cookie': req.headers.cookie || '',
        },
      }).catch(err => console.error('[Re-Normalize] Failed to trigger recalculation:', err));
      
      // Invalidate cache
      cacheService.invalidateAll();
      console.log('[Cache] Invalidated all cache after re-normalization');
      
      // Reset progress tracking
      reNormalizationProgress.isRunning = false;
      
      res.json({
        success: true,
        updated: totalUpdated,
        message: `Re-normalized ${totalUpdated} vehicles. Unmatched values are being recalculated in the background.`
      });
    } catch (error) {
      console.error("Re-normalize vehicles error:", error);
      
      // Reset progress tracking on error
      reNormalizationProgress.isRunning = false;
      
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get re-normalization progress
  app.get("/api/admin/normalization-progress", requireAdmin, async (req: Request, res: Response) => {
    try {
      const progress = {
        ...reNormalizationProgress,
        elapsedTime: reNormalizationProgress.startTime ? Date.now() - reNormalizationProgress.startTime : 0,
      };
      
      res.json(progress);
    } catch (error) {
      console.error("Get normalization progress error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Recalculate market comparison data for Great Deal badges
  // Spawns standalone script as background process to avoid blocking the main server
  app.post("/api/admin/market-data/recalculate", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical } = req.body;
      const { spawn } = await import('child_process');
      
      // Build script arguments
      const args = ['scripts/recalculate-market-data.js'];
      if (vertical && vertical !== 'all') {
        args.push(vertical);
      }
      
      console.log(`[Market Data] Spawning background process: tsx ${args.join(' ')}`);
      
      // Spawn the script as a detached background process
      const child = spawn('tsx', args, {
        detached: true,
        stdio: 'ignore', // Don't pipe output to main process
      });
      
      // Don't wait for the child process
      child.unref();
      
      console.log(`[Market Data] Background process started (PID: ${child.pid})`);
      
      res.json({
        success: true,
        message: vertical && vertical !== 'all' 
          ? `Market data recalculation started for ${vertical.toUpperCase()} vertical. Running in background...`
          : `Market data recalculation started for all verticals. Running in background...`,
        processId: child.pid,
        note: "This process runs independently and won't affect website performance. Results will be available in a few minutes.",
      });
    } catch (error) {
      console.error("Failed to start market data recalculation:", error);
      res.status(500).json({ error: "Failed to start recalculation process" });
    }
  });

  // Get market data recalculation progress
  app.get("/api/admin/market-data/progress", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { readFileSync } = await import('fs');
      const { join } = await import('path');
      
      const progressFile = join(process.cwd(), '.market-data-progress.json');
      
      try {
        const data = readFileSync(progressFile, 'utf-8');
        const progress = JSON.parse(data);
        res.json(progress);
      } catch (error) {
        // No progress file means no process running
        res.json({
          status: 'idle',
          progress: 0
        });
      }
    } catch (error) {
      console.error("Failed to read progress:", error);
      res.status(500).json({ error: "Failed to read progress" });
    }
  });

  // Data Quality Dashboard endpoint
  // Returns comprehensive quality metrics for all feeds
  app.get("/api/admin/data-quality", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feeds = await storage.getAllFeedConfigs();
      
      const qualityReport = await Promise.all(feeds.map(async (feed) => {
        // Get vehicle count and quality metrics for this feed
        const [stats] = await db
          .select({
            totalVehicles: sql<number>`count(*)`,
            missingPrice: sql<number>`count(*) FILTER (WHERE (${vehicles.advertisedPrice}::numeric = 0 OR ${vehicles.advertisedPrice} IS NULL) AND (${vehicles.retailPrice}::numeric = 0 OR ${vehicles.retailPrice} IS NULL))`,
            missingImages: sql<number>`count(*) FILTER (WHERE ${vehicles.imageUrls} IS NULL OR ${vehicles.imageUrls} = '{}' OR array_length(${vehicles.imageUrls}, 1) IS NULL)`,
            missingVin: sql<number>`count(*) FILTER (WHERE ${vehicles.vin} IS NULL OR ${vehicles.vin} = '')`,
            missingType: sql<number>`count(*) FILTER (WHERE ${vehicles.type} IS NULL OR ${vehicles.type} = '')`,
            missingYear: sql<number>`count(*) FILTER (WHERE ${vehicles.year} IS NULL OR ${vehicles.year} = 0)`,
            unknownMake: sql<number>`count(*) FILTER (WHERE ${vehicles.make} = 'Unknown')`,
            unknownModel: sql<number>`count(*) FILTER (WHERE ${vehicles.model} = 'Unknown')`
          })
          .from(vehicles)
          .where(eq(vehicles.feedConfigId, feed.id));

        const total = Number(stats?.totalVehicles || 0);
        
        // Calculate percentages
        const pricingPct = total > 0 ? Math.round(((total - Number(stats?.missingPrice || 0)) / total) * 100) : 100;
        const imagesPct = total > 0 ? Math.round(((total - Number(stats?.missingImages || 0)) / total) * 100) : 100;
        const vinPct = total > 0 ? Math.round(((total - Number(stats?.missingVin || 0)) / total) * 100) : 100;
        const typePct = total > 0 ? Math.round(((total - Number(stats?.missingType || 0)) / total) * 100) : 100;
        const yearPct = total > 0 ? Math.round(((total - Number(stats?.missingYear || 0)) / total) * 100) : 100;
        
        // Overall quality score (weighted average)
        // Pricing and images are most important (40% each), VIN, type, year are less critical (20% combined)
        const overallScore = total > 0 
          ? Math.round((pricingPct * 0.4) + (imagesPct * 0.4) + (vinPct * 0.1) + (typePct * 0.05) + (yearPct * 0.05))
          : 100;
        
        // Determine quality badge
        let qualityBadge: 'excellent' | 'good' | 'warning' | 'critical';
        if (overallScore >= 95) qualityBadge = 'excellent';
        else if (overallScore >= 85) qualityBadge = 'good';
        else if (overallScore >= 70) qualityBadge = 'warning';
        else qualityBadge = 'critical';
        
        // Get dealer info
        const dealer = await storage.getDealer(feed.dealerId);
        
        return {
          feedId: feed.id,
          feedType: feed.feedType,
          dealerName: dealer?.name || 'Unknown',
          vertical: (feed as any).vertical || null,
          totalVehicles: total,
          lastRunAt: feed.lastRunAt || null,
          metrics: {
            pricing: {
              percentage: pricingPct,
              missing: Number(stats?.missingPrice || 0)
            },
            images: {
              percentage: imagesPct,
              missing: Number(stats?.missingImages || 0)
            },
            vin: {
              percentage: vinPct,
              missing: Number(stats?.missingVin || 0)
            },
            type: {
              percentage: typePct,
              missing: Number(stats?.missingType || 0)
            },
            year: {
              percentage: yearPct,
              missing: Number(stats?.missingYear || 0)
            },
            unknownMake: Number(stats?.unknownMake || 0),
            unknownModel: Number(stats?.unknownModel || 0)
          },
          overallScore,
          qualityBadge,
          issues: [
            ...(pricingPct < 90 ? [`${100 - pricingPct}% missing pricing`] : []),
            ...(imagesPct < 90 ? [`${100 - imagesPct}% missing images`] : []),
            ...(vinPct < 50 ? [`${100 - vinPct}% missing VINs`] : []),
            ...((stats?.unknownMake || 0) > 0 ? [`${stats.unknownMake} vehicles with Unknown make`] : []),
            ...((stats?.unknownModel || 0) > 0 ? [`${stats.unknownModel} vehicles with Unknown model`] : [])
          ]
        };
      }));
      
      // Sort by quality score (worst first to highlight problems)
      qualityReport.sort((a, b) => a.overallScore - b.overallScore);
      
      res.json({ feeds: qualityReport });
    } catch (error) {
      console.error("Get data quality error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/feeds/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feed = await storage.getFeedConfig(req.params.id);
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }
      
      // Get column mappings for data quality check
      const mappings = await storage.getColumnMappingsByFeedConfig(feed.id);
      
      // Check for required field mappings (data quality)
      const requiredFields = ['make', 'model', 'year'];
      const mappedFields = mappings.map(m => m.targetField);
      const missingRequiredFields = requiredFields.filter(field => !mappedFields.includes(field));
      
      // Check for vehicles with Unknown make/model (data quality issue)
      const [unknownVehiclesResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(and(
          eq(vehicles.dealerId, feed.dealerId),
          eq(vehicles.make, 'Unknown')
        ));
      const unknownVehicleCount = Number(unknownVehiclesResult?.count || 0);
      
      // Data quality warnings
      const dataQualityWarnings: string[] = [];
      if (missingRequiredFields.length > 0) {
        dataQualityWarnings.push(`Missing required field mappings: ${missingRequiredFields.join(', ')}`);
      }
      if (unknownVehicleCount > 0) {
        dataQualityWarnings.push(`${unknownVehicleCount} vehicles with missing make/model data`);
      }
      
      const feedWithQuality = {
        ...feed,
        dataQuality: {
          missingRequiredFields,
          unknownVehicleCount,
          warnings: dataQualityWarnings,
          hasIssues: dataQualityWarnings.length > 0
        }
      };
      
      res.json({ feed: feedWithQuality });
    } catch (error) {
      console.error("Get feed error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/dealers/:dealerId/feeds", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const feeds = await storage.getFeedConfigsByDealer(req.params.dealerId);
      res.json({ feeds });
    } catch (error) {
      console.error("Get dealer feeds error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/feeds", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertFeedConfigSchema.parse(req.body);
      const feed = await storage.createFeedConfig(validatedData);
      
      // Auto-populate count from grouped feeds OR analyze the feed to get count
      if (feed.connectionConfig) {
        try {
          // Handle both plain URL strings and JSON objects
          let feedUrl: string | undefined;
          if (typeof feed.connectionConfig === 'string') {
            // Try to parse as JSON first
            try {
              const parsed = JSON.parse(feed.connectionConfig);
              feedUrl = parsed.url;
            } catch {
              // If JSON parse fails, it's a plain URL string
              feedUrl = feed.connectionConfig;
            }
          } else if (typeof feed.connectionConfig === 'object' && feed.connectionConfig !== null) {
            feedUrl = (feed.connectionConfig as any).url;
          }
          
          if (feedUrl) {
            // Find other feeds with same URL
            const allFeeds = await storage.getAllFeedConfigs();
            const groupedFeeds = allFeeds.filter(f => {
              if (f.id === feed.id) return false; // Skip the newly created feed
              try {
                // Handle both plain URL strings and JSON objects
                let otherFeedUrl: string | undefined;
                if (typeof f.connectionConfig === 'string') {
                  try {
                    const parsed = JSON.parse(f.connectionConfig);
                    otherFeedUrl = parsed.url;
                  } catch {
                    // If JSON parse fails, it's a plain URL string
                    otherFeedUrl = f.connectionConfig;
                  }
                } else if (typeof f.connectionConfig === 'object' && f.connectionConfig !== null) {
                  otherFeedUrl = (f.connectionConfig as any).url;
                }
                return otherFeedUrl === feedUrl && f.feedType === feed.feedType;
              } catch {
                return false;
              }
            });
            
            // Check if there are grouped feeds with existing import history
            let mostRecentJob: any = null;
            if (groupedFeeds.length > 0) {
              
              // Find the most recent completed import from any grouped feed
              for (const groupedFeed of groupedFeeds) {
                const jobs = await storage.getImportJobsByFeedConfig(groupedFeed.id);
                const completedJobs = jobs.filter(j => j.status === 'completed' && j.totalRecords && j.totalRecords > 0);
                if (completedJobs.length > 0) {
                  const latestJob = completedJobs[0]; // Already sorted by date desc
                  if (!mostRecentJob || new Date(latestJob.completedAt!) > new Date(mostRecentJob.completedAt!)) {
                    mostRecentJob = latestJob;
                  }
                }
              }
            }
            
            // If this feed has a location filter, ALWAYS trigger a new count
            // because different location filters = different record counts
            const hasLocationFilter = feed.locationFilterEnabled && 
                                      feed.locationFilterField && 
                                      feed.locationFilterValue;
            
            if (mostRecentJob && !hasLocationFilter) {
              // Use existing import data from grouped feeds (only if no location filter)
              
              const estimatedCount = mostRecentJob.successfulRecords || mostRecentJob.totalRecords || 0;
              
              await storage.createImportJob({
                feedConfigId: feed.id,
                status: 'completed',
                totalRecords: estimatedCount,
                processedRecords: estimatedCount,
                successfulRecords: estimatedCount,
                failedRecords: 0,
                startedAt: new Date(),
                completedAt: new Date(),
                errorLog: null,
              });
              
              // Update feed's lastRunAt
              await storage.updateFeedConfig(feed.id, {
                lastRunAt: new Date()
              });
              
            } else {
              // No import history found OR has location filter - trigger automatic count analysis
              
              // Trigger count-only analysis in the background (don't await to avoid blocking response)
              setImmediate(async () => {
                try {
                  const response = await fetch(`http://localhost:${process.env.PORT || 5000}/api/admin/feeds/${feed.id}/count-records`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Cookie': req.headers.cookie || '', // Pass along session cookie
                    },
                  });
                  
                  if (response.ok) {
                    const result = await response.json();
                  } else {
                    console.error(`[CreateFeed] Auto-count analysis failed:`, await response.text());
                  }
                } catch (error) {
                  console.error('[CreateFeed] Auto-count analysis error:', error);
                }
              });
            }
          }
        } catch (error) {
          // Don't fail feed creation if count estimation fails
          console.error('[CreateFeed] Failed to estimate count from grouped feeds:', error);
        }
      }
      
      res.status(201).json({ feed });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create feed error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/feeds/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Validate schedule uniqueness for grouped feeds
      if (req.body.scheduleFrequency && req.body.scheduleFrequency !== 'manual') {
        const currentFeed = await storage.getFeedConfig(req.params.id);
        if (currentFeed && currentFeed.connectionConfig) {
          let currentUrl: string | undefined;
          try {
            const currentConfig = typeof currentFeed.connectionConfig === 'string'
              ? JSON.parse(currentFeed.connectionConfig)
              : currentFeed.connectionConfig;
            currentUrl = currentConfig?.url;
          } catch {
            // If connectionConfig is a plain URL string, use it directly
            currentUrl = typeof currentFeed.connectionConfig === 'string'
              ? currentFeed.connectionConfig
              : undefined;
          }
          
          if (currentUrl) {
            // Find other feeds with same URL
            const allFeeds = await storage.getAllFeedConfigs();
            const groupedFeeds = allFeeds.filter(f => {
              if (f.id === req.params.id) return false; // Skip current feed
              try {
                let fUrl: string | undefined;
                try {
                  const fConfig = typeof f.connectionConfig === 'string'
                    ? JSON.parse(f.connectionConfig)
                    : f.connectionConfig;
                  fUrl = fConfig?.url;
                } catch {
                  fUrl = typeof f.connectionConfig === 'string'
                    ? f.connectionConfig
                    : undefined;
                }
                return fUrl === currentUrl && 
                       f.feedType === currentFeed.feedType &&
                       f.scheduleFrequency !== 'manual'; // Check if already scheduled
              } catch {
                return false;
              }
            });
            
            if (groupedFeeds.length > 0) {
              const scheduledFeed = groupedFeeds[0];
              const dealer = await storage.getDealer(scheduledFeed.dealerId);
              return res.status(400).json({ 
                error: `Another feed in this group already has a schedule. Only one feed per URL group can be scheduled. The feed for "${dealer?.name || 'Unknown Dealer'}" is set to "${scheduledFeed.scheduleFrequency}". Set that feed to "manual" first, or keep this feed as "manual".`
              });
            }
          }
        }
      }
      
      // Validate required field mappings when activating a feed
      if (req.body.status === 'active') {
        const columnMappings = await storage.getColumnMappingsByFeedConfig(req.params.id);
        
        // Required fields for all feeds
        const requiredFields = ['make', 'model', 'year'];
        const mappedFields = columnMappings.map(m => m.targetField);
        
        const missingFields = requiredFields.filter(field => !mappedFields.includes(field));
        
        if (missingFields.length > 0) {
          return res.status(400).json({ 
            error: `Cannot activate feed: Missing required field mappings`,
            missingFields,
            message: `The following required fields must be mapped before activating: ${missingFields.join(', ')}. Please configure column mappings first.`
          });
        }
      }
      
      const feed = await storage.updateFeedConfig(req.params.id, req.body);
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }

      // Save column mappings to dictionary for future reference
      if (req.body.columnMappings && typeof req.body.columnMappings === 'object') {
        const mappings = req.body.columnMappings;
        const feedType = feed.feedType;
        
        // Save each mapping to dictionary (excluding __IGNORE__ mappings)
        for (const [sourceColumn, targetField] of Object.entries(mappings)) {
          if (targetField && targetField !== '__IGNORE__') {
            await storage.upsertMappingDictionary(
              sourceColumn, 
              targetField as string, 
              feedType
            );
          }
        }
      }

      res.json({ feed });
    } catch (error) {
      console.error("Update feed error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/feeds/:id/import", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.id;
      
      // Get feed configuration
      const feed = await storage.getFeedConfig(feedId);
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }

      // Check if feed is active
      if (feed.status !== "active") {
        return res.status(400).json({ error: "Feed must be active to run import" });
      }

      // Find all feeds with the same URL/fileName for grouped import
      const allFeeds = await storage.getAllFeedConfigs();
      
      let groupedFeeds: typeof allFeeds;
      
      // Manual upload feeds ARE grouped by fileName
      if (feed.feedType === 'manual_upload') {
        // Extract fileName from this feed's config
        let feedFileName: string | undefined;
        if (typeof feed.connectionConfig === 'string') {
          try {
            const parsed = JSON.parse(feed.connectionConfig);
            feedFileName = parsed.fileName;
          } catch {
            feedFileName = undefined;
          }
        } else if (typeof feed.connectionConfig === 'object' && feed.connectionConfig !== null) {
          feedFileName = (feed.connectionConfig as any).fileName;
        }
        
        // Group all active manual_upload feeds with the same fileName
        groupedFeeds = allFeeds.filter(f => {
          if (f.feedType !== 'manual_upload' || f.status !== 'active') {
            return false;
          }
          
          let otherFileName: string | undefined;
          if (typeof f.connectionConfig === 'string') {
            try {
              const parsed = JSON.parse(f.connectionConfig);
              otherFileName = parsed.fileName;
            } catch {
              otherFileName = undefined;
            }
          } else if (typeof f.connectionConfig === 'object' && f.connectionConfig !== null) {
            otherFileName = (f.connectionConfig as any).fileName;
          }
          
          return otherFileName === feedFileName && feedFileName !== undefined;
        });
      } else {
        // URL-based feeds: group by FULL connection config (including credentials)
        // This ensures feeds with different usernames/passwords are NOT grouped together
        const feedConfigString = typeof feed.connectionConfig === 'string' 
          ? feed.connectionConfig 
          : JSON.stringify(feed.connectionConfig);
        
        groupedFeeds = allFeeds.filter(f => {
          if (f.feedType !== feed.feedType || f.status !== "active") {
            return false;
          }
          
          // Compare full connection config (includes URL, username, password, etc.)
          const otherConfigString = typeof f.connectionConfig === 'string'
            ? f.connectionConfig
            : JSON.stringify(f.connectionConfig);
          
          return otherConfigString === feedConfigString;
        });
      }


      // Filter out feeds that don't have column mappings configured
      const feedsWithMappings = await Promise.all(
        groupedFeeds.map(async f => {
          const mappings = await storage.getColumnMappingsByFeedConfig(f.id);
          return mappings.length > 0 ? f : null;
        })
      );
      const validFeeds = feedsWithMappings.filter(f => f !== null);

      if (validFeeds.length === 0) {
        return res.status(400).json({ 
          error: "No feeds with valid column mappings found in this group. Please configure column mappings first." 
        });
      }

      // Create import jobs only for feeds with column mappings
      const importJobs = await Promise.all(
        validFeeds.map(f => storage.createImportJob({
          feedConfigId: f.id,
          status: "pending",
          totalRecords: 0,
          processedRecords: 0,
          successfulRecords: 0,
          failedRecords: 0,
        }))
      );


      // Trigger grouped import processor asynchronously with timeout protection
      const processor = new ImportProcessor(storage);
      
      // Wrap in Promise.race to add timeout (10 minutes max)
      const TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
      
      const importPromise = processor.processGroupedImportJobs(importJobs.map(j => j.id));
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Import job timeout after 10 minutes')), TIMEOUT_MS)
      );
      
      Promise.race([importPromise, timeoutPromise]).catch(async (error) => {
        console.error(`[ImportTrigger] Grouped import failed:`, error);
        
        // Update all job statuses to failed
        for (const job of importJobs) {
          try {
            await storage.updateImportJob(job.id, {
              status: 'failed',
              completedAt: new Date(),
              errorLog: `Job failed: ${error instanceof Error ? error.message : String(error)}`
            });
          } catch (updateError) {
            console.error(`[ImportTrigger] Failed to update job ${job.id} status:`, updateError);
          }
        }
      });
      
      res.status(201).json({ 
        importJob: importJobs[0], // Return the first job for compatibility
        groupedCount: importJobs.length,
        message: `Import started for ${importJobs.length} feed(s) sharing the same URL. Processing in background.`
      });
    } catch (error) {
      console.error("Trigger import error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Batch reimport endpoint for all feeds with specific target field
  app.post("/api/admin/feeds/batch-reimport", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { targetField } = req.body;
      
      if (!targetField) {
        return res.status(400).json({ error: "targetField is required (e.g., 'length')" });
      }

      // Find all active feeds that have mappings to this target field
      const feedsWithMappings = await db
        .select({
          id: feedConfigs.id,
          feedType: feedConfigs.feedType,
          vertical: feedConfigs.vertical,
          status: feedConfigs.status,
        })
        .from(feedConfigs)
        .innerJoin(
          db.select({ feedConfigId: sql`feed_config_id` }).from(sql`column_mappings`).where(sql`target_field = ${targetField}`).as('cm'),
          sql`${feedConfigs.id} = cm.feed_config_id`
        )
        .where(eq(feedConfigs.status, 'active'));

      if (feedsWithMappings.length === 0) {
        return res.status(404).json({ 
          error: `No active feeds found with mappings to '${targetField}'` 
        });
      }

      // Create import jobs for all feeds
      const importJobs = await Promise.all(
        feedsWithMappings.map(f => storage.createImportJob({
          feedConfigId: f.id,
          status: "pending",
          totalRecords: 0,
          processedRecords: 0,
          successfulRecords: 0,
          failedRecords: 0,
        }))
      );

      // Trigger import processor asynchronously
      const processor = new ImportProcessor(storage);
      
      // Process in background
      processor.processGroupedImportJobs(importJobs.map(j => j.id)).catch(async (error) => {
        console.error(`[BatchReimport] Failed:`, error);
        
        // Update all job statuses to failed
        for (const job of importJobs) {
          try {
            await storage.updateImportJob(job.id, {
              status: 'failed',
              completedAt: new Date(),
              errorLog: `Batch reimport failed: ${error instanceof Error ? error.message : String(error)}`
            });
          } catch (updateError) {
            console.error(`[BatchReimport] Failed to update job ${job.id} status:`, updateError);
          }
        }
      });
      
      res.status(201).json({ 
        message: `Batch reimport started for ${importJobs.length} feed(s) with '${targetField}' mappings`,
        feedCount: importJobs.length,
        targetField,
        importJobs: importJobs.map(j => ({ id: j.id, feedConfigId: j.feedConfigId }))
      });
    } catch (error) {
      console.error("Batch reimport error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/feeds/:id/flush", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.id;
      
      // Get feed configuration
      const feed = await storage.getFeedConfig(feedId);
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }

      // Delete all vehicles for this dealer
      const deletedCount = await storage.deleteVehiclesByDealer(feed.dealerId);

      // Delete all import jobs for this feed (clears Last Count)
      await storage.deleteImportJobsByFeedConfig(feedId);

      // Clear feed statistics (Last Run, Last Success)
      await storage.updateFeedConfig(feedId, {
        lastRunAt: null,
        lastSuccessAt: null
      });

      res.json({ 
        message: `Successfully flushed ${deletedCount} vehicles for dealer`, 
        deletedCount 
      });
    } catch (error) {
      console.error("Flush inventory error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/feeds/:id/import-jobs", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.id;
      const importJobs = await storage.getImportJobsByFeedConfig(feedId);
      res.json({ importJobs });
    } catch (error) {
      console.error("Get import jobs error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/feeds/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteFeedConfig(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete feed error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Column Mapping Routes
  app.get("/api/admin/feeds/:feedId/mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const mappings = await storage.getColumnMappingsByFeedConfig(req.params.feedId);
      res.json({ mappings });
    } catch (error) {
      console.error("Get column mappings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/feeds/:feedId/mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertColumnMappingSchema.parse({
        ...req.body,
        feedConfigId: req.params.feedId
      });
      const mapping = await storage.createColumnMapping(validatedData);
      res.status(201).json({ mapping });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create column mapping error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/mappings/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const mapping = await storage.updateColumnMapping(req.params.id, req.body);
      if (!mapping) {
        return res.status(404).json({ error: "Column mapping not found" });
      }
      res.json({ mapping });
    } catch (error) {
      console.error("Update column mapping error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/mappings/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteColumnMapping(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete column mapping error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Clone column mappings from one feed to another
  app.post("/api/admin/feeds/:targetFeedId/clone-mappings/:sourceFeedId", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { targetFeedId, sourceFeedId } = req.params;
      
      // Get all mappings from source feed
      const sourceMappings = await storage.getColumnMappingsByFeedConfig(sourceFeedId);
      
      if (sourceMappings.length === 0) {
        return res.json({ message: "No mappings to clone", copiedCount: 0 });
      }
      
      // Copy each mapping to the target feed
      const copiedMappings = [];
      for (const mapping of sourceMappings) {
        const newMapping = await storage.createColumnMapping({
          feedConfigId: targetFeedId,
          sourceColumn: mapping.sourceColumn,
          targetField: mapping.targetField,
          transformationType: mapping.transformationType,
          sampleValues: mapping.sampleValues,
        });
        copiedMappings.push(newMapping);
      }
      
      res.json({ 
        message: `Successfully copied ${copiedMappings.length} column mappings`,
        copiedCount: copiedMappings.length,
        mappings: copiedMappings
      });
    } catch (error) {
      console.error("Clone mappings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // CSV Analysis endpoint - intelligently suggests column mappings
  app.post("/api/admin/feeds/:feedId/analyze-csv", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.feedId;
      const feed = await storage.getFeedConfig(feedId);
      
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }

      // Download and analyze CSV to get column names
      const processor = new ImportProcessor(storage);
      const analysisResult = await processor.analyzeCsvAndSuggestMappings(feed);
      
      // Auto-save mappings that come from the dictionary (high confidence)
      let autoSavedCount = 0;
      for (const suggestion of analysisResult.suggestions) {
        if (suggestion.source === 'dictionary' && suggestion.targetField) {
          // Save this mapping automatically since it's from the dictionary
          await storage.upsertColumnMapping({
            feedConfigId: feedId,
            sourceColumn: suggestion.sourceColumn,
            targetField: suggestion.targetField,
            transformationType: suggestion.transformationType || 'none',
            isAutoSuggested: false, // Mark as finalized (not just a suggestion)
            sampleValues: suggestion.sampleValues || []
          });
          autoSavedCount++;
        }
      }
      
      console.log(`[Analyze] Auto-saved ${autoSavedCount} dictionary-based mappings for feed ${feedId}`);
      
      res.json({ 
        suggestions: {
          ...analysisResult,
          autoSavedCount // Let frontend know how many were auto-saved
        }
      });
    } catch (error) {
      console.error("Analyze CSV error:", error);
      res.status(500).json({ error: "Failed to analyze CSV", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Upload CSV file for manual feed configuration
  app.post("/api/admin/feeds/upload-csv", requireAdmin, uploadCSVFeed.single("file"), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Return the file information
      res.json({
        fileName: req.file.filename,
        originalName: req.file.originalname,
        filePath: req.file.path,
        size: req.file.size,
      });
    } catch (error) {
      console.error("CSV upload error:", error);
      res.status(500).json({ error: "Failed to upload CSV file" });
    }
  });

  // Count records in feed without importing
  app.post("/api/admin/feeds/:id/count-records", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.id;
      const feed = await storage.getFeedConfig(feedId);
      
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }

      const startTime = Date.now();

      // Download and parse the feed to get actual records
      const processor = new ImportProcessor(storage);
      let records: any[] = [];
      
      if (feed.feedType === 'ftp') {
        const config = typeof feed.connectionConfig === 'string' 
          ? JSON.parse(feed.connectionConfig) 
          : feed.connectionConfig;
        records = await processor['processFTPFeed'](config);
      } else if (feed.feedType === 'csv') {
        const config = typeof feed.connectionConfig === 'string' 
          ? feed.connectionConfig 
          : feed.connectionConfig;
        records = await processor['processCSVFeed'](config);
      } else if (feed.feedType === 'xml') {
        const config = typeof feed.connectionConfig === 'string' 
          ? feed.connectionConfig 
          : feed.connectionConfig;
        records = await processor['processXMLFeed'](config);
      } else if (feed.feedType === 'api') {
        const config = typeof feed.connectionConfig === 'string' 
          ? JSON.parse(feed.connectionConfig) 
          : feed.connectionConfig;
        records = await processor['processAPIFeed'](config);
      }
      
      const totalCount = records.length;
      
      // Apply location filter if enabled
      let filteredCount = totalCount;
      if (feed.locationFilterEnabled && feed.locationFilterField && feed.locationFilterValue) {
        const filterField = feed.locationFilterField;
        const filterOperator = feed.locationFilterOperator || 'equals';
        const filterValue = feed.locationFilterValue.toLowerCase();
        
        const filteredRecords = records.filter(record => {
          const recordValue = String(record[filterField] || '').toLowerCase().trim();
          
          switch (filterOperator) {
            case 'equals':
              return recordValue === filterValue;
            case 'contains':
              return recordValue.includes(filterValue);
            case 'starts_with':
              return recordValue.startsWith(filterValue);
            case 'ends_with':
              return recordValue.endsWith(filterValue);
            default:
              return true;
          }
        });
        
        filteredCount = filteredRecords.length;
      }
      
      // Create an import job with the count (status: completed, no actual import)
      await storage.createImportJob({
        feedConfigId: feed.id,
        status: 'completed',
        totalRecords: filteredCount,
        processedRecords: filteredCount,
        successfulRecords: filteredCount,
        failedRecords: 0,
        startedAt: new Date(startTime),
        completedAt: new Date(),
        errorLog: null,
      });
      
      // Update feed's lastRunAt
      await storage.updateFeedConfig(feed.id, {
        lastRunAt: new Date()
      });
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      
      res.json({ count: filteredCount, filtered: feed.locationFilterEnabled, totalRecords: totalCount });
    } catch (error) {
      console.error("Count records error:", error);
      res.status(500).json({ error: "Failed to count records", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Get unique values for a column in a feed
  app.get("/api/admin/feeds/:id/column-values/:columnName", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.id;
      const columnName = req.params.columnName;
      const feed = await storage.getFeedConfig(feedId);
      
      if (!feed) {
        return res.status(404).json({ error: "Feed configuration not found" });
      }

      // Download and parse the feed to get actual records
      const processor = new ImportProcessor(storage);
      let records: any[] = [];
      
      if (feed.feedType === 'ftp') {
        const config = typeof feed.connectionConfig === 'string' 
          ? JSON.parse(feed.connectionConfig) 
          : feed.connectionConfig;
        records = await processor['processFTPFeed'](config);
      } else if (feed.feedType === 'csv') {
        const config = typeof feed.connectionConfig === 'string' 
          ? feed.connectionConfig 
          : feed.connectionConfig;
        records = await processor['processCSVFeed'](config);
      } else if (feed.feedType === 'xml') {
        const config = typeof feed.connectionConfig === 'string' 
          ? feed.connectionConfig 
          : feed.connectionConfig;
        records = await processor['processXMLFeed'](config);
      } else if (feed.feedType === 'api') {
        const config = typeof feed.connectionConfig === 'string' 
          ? JSON.parse(feed.connectionConfig) 
          : feed.connectionConfig;
        records = await processor['processAPIFeed'](config);
      }

      // Extract unique values for the specified column
      const uniqueValues = new Set<string>();
      const valueCounts = new Map<string, number>();
      
      for (const record of records) {
        const value = record[columnName];
        if (value !== null && value !== undefined && value !== '') {
          const stringValue = String(value).trim();
          uniqueValues.add(stringValue);
          valueCounts.set(stringValue, (valueCounts.get(stringValue) || 0) + 1);
        }
      }

      // Convert to array and sort alphabetically (ascending)
      const sortedValues = Array.from(uniqueValues)
        .map(value => ({
          value,
          count: valueCounts.get(value) || 0
        }))
        .sort((a, b) => a.value.localeCompare(b.value));

      res.json({ 
        columnName,
        totalRecords: records.length,
        uniqueValues: sortedValues,
        uniqueCount: sortedValues.length
      });
    } catch (error) {
      console.error("Get column values error:", error);
      res.status(500).json({ error: "Failed to get column values", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Bulk save column mappings
  app.post("/api/admin/feeds/:feedId/mappings/bulk", requireAdmin, async (req: Request, res: Response) => {
    try {
      const feedId = req.params.feedId;
      const { mappings } = req.body;


      if (!Array.isArray(mappings)) {
        return res.status(400).json({ error: "Mappings must be an array" });
      }

      // Define protected (system-managed) fields that cannot be mapped
      const PROTECTED_FIELDS = ['status', 'soldDate', 'id', 'createdAt', 'updatedAt'];
      
      // Use upsert to handle concurrent requests safely
      // This prevents race conditions when clicking multiple buttons rapidly
      const savedMappings = [];
      for (const mappingData of mappings) {
        // Validate target field is not protected
        if (mappingData.targetField && 
            mappingData.targetField !== '__IGNORE__' && 
            !mappingData.targetField.startsWith('ext:') &&
            PROTECTED_FIELDS.includes(mappingData.targetField)) {
          return res.status(400).json({ 
            error: `Cannot map to protected field: ${mappingData.targetField}. This field is system-managed.`,
            protectedFields: PROTECTED_FIELDS
          });
        }
        
        const validatedData = insertColumnMappingSchema.parse({
          ...mappingData,
          feedConfigId: feedId
        });
        const mapping = await storage.upsertColumnMapping(validatedData);
        savedMappings.push(mapping);
      }

      // CRITICAL: Do NOT delete mappings that aren't in this request!
      // 
      // The frontend only sends the mappings that CHANGED (e.g., when clicking a few green
      // checkmarks), not all 70 mappings. If we deleted mappings not in this request,
      // the count would drop from 70 to 34 (or however many were sent).
      // 
      // Mappings should be preserved unless the user explicitly:
      // 1. Sets them to __IGNORE__ (which is stored as a mapping)
      // 2. Deletes them via the delete button
      // 3. Re-analyzes the feed (which resets all mappings)
      //
      // Previous bug: Lines 947-954 had a deletion loop that caused this exact issue.

      // GROUP PROPAGATION: Sync mappings across all feeds in the same dealer group
      try {
        const currentFeed = await storage.getFeedConfig(feedId);
        if (currentFeed?.dealerId) {
          console.log(`[Mapping Sync] Starting sync for dealer ${currentFeed.dealerId}`);
          
          // Get all feeds for this dealer
          const groupFeeds = await storage.getFeedConfigsByDealer(currentFeed.dealerId);
          
          // Collect mappings for all feeds in the group
          const feedMappingData: Array<{
            feedId: string;
            mappings: ColumnMapping[];
            confirmedCount: number;
          }> = [];
          
          for (const feed of groupFeeds) {
            const feedMappings = await storage.getColumnMappingsByFeedConfig(feed.id);
            
            // Count confirmed mappings (not ignored, not auto-suggested)
            const confirmedCount = feedMappings.filter(m => 
              m.targetField && 
              m.targetField !== '__IGNORE__' && 
              !m.isAutoSuggested
            ).length;
            
            feedMappingData.push({
              feedId: feed.id,
              mappings: feedMappings,
              confirmedCount
            });
          }
          
          // Find the feed with the most confirmed mappings
          const bestFeed = feedMappingData.reduce((prev, current) => 
            current.confirmedCount > prev.confirmedCount ? current : prev
          );
          
          console.log(`[Mapping Sync] Best feed has ${bestFeed.confirmedCount} confirmed mappings`);
          
          // If there's a clear winner, propagate those mappings to other feeds
          if (bestFeed.confirmedCount > 0) {
            for (const feedData of feedMappingData) {
              // Skip the best feed itself
              if (feedData.feedId === bestFeed.feedId) continue;
              
              // Skip if this feed already has the same or more mappings
              if (feedData.confirmedCount >= bestFeed.confirmedCount) continue;
              
              console.log(`[Mapping Sync] Syncing ${bestFeed.confirmedCount} mappings to feed ${feedData.feedId}`);
              
              // Copy mappings from best feed to this feed
              for (const mapping of bestFeed.mappings) {
                // Only copy confirmed mappings (not auto-suggested, not ignored)
                if (!mapping.targetField || mapping.targetField === '__IGNORE__' || mapping.isAutoSuggested) {
                  continue;
                }
                
                // Create/update the mapping for this feed
                await storage.upsertColumnMapping({
                  feedConfigId: feedData.feedId,
                  sourceColumn: mapping.sourceColumn,
                  targetField: mapping.targetField,
                  transformationType: mapping.transformationType,
                  transformationConfig: mapping.transformationConfig,
                  isRequired: mapping.isRequired,
                  defaultValue: mapping.defaultValue,
                  isAutoSuggested: false, // Mark as confirmed since we're copying it
                });
              }
            }
            
            console.log(`[Mapping Sync] Sync complete for dealer ${currentFeed.dealerId}`);
          }
        }
      } catch (syncError) {
        // Log but don't fail the request if sync fails
        console.error("[Mapping Sync] Error during group sync:", syncError);
      }

      res.status(201).json({ mappings: savedMappings });
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("[Bulk Save] Validation error:", error.errors);
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Bulk save mappings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Mapping Dictionary Routes
  app.get("/api/admin/mapping-dictionary", requireAdmin, async (req: Request, res: Response) => {
    try {
      const mappings = await storage.getAllMappingDictionary();
      res.json({ mappings });
    } catch (error) {
      console.error("Get mapping dictionary error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Rebuild mapping dictionary from existing column mappings
  app.post("/api/admin/mapping-dictionary/rebuild", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("[Mapping Dictionary] Rebuilding from existing column mappings...");
      
      // Get all column mappings with feed type info
      const allMappings = await storage.getAllColumnMappingsWithFeedType();
      
      let processedCount = 0;
      let skippedCount = 0;
      
      for (const mapping of allMappings) {
        // Skip __IGNORE__ mappings
        if (mapping.targetField === '__IGNORE__') {
          skippedCount++;
          continue;
        }
        
        // Save to dictionary
        await storage.upsertMappingDictionary(
          mapping.sourceColumn,
          mapping.targetField,
          mapping.feedType as "csv" | "xml" | "api" | "ftp"
        );
        processedCount++;
      }
      
      console.log(`[Mapping Dictionary] Rebuild complete: ${processedCount} mappings saved, ${skippedCount} ignored`);
      
      // Return the updated dictionary
      const updatedMappings = await storage.getAllMappingDictionary();
      res.json({ 
        message: `Successfully rebuilt mapping dictionary with ${processedCount} unique mappings`,
        processedCount,
        skippedCount,
        totalUniqueMappings: updatedMappings.length,
        mappings: updatedMappings 
      });
    } catch (error) {
      console.error("Rebuild mapping dictionary error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Inventory Field Metadata Routes
  app.get("/api/admin/inventory-field-metadata", requireAdmin, async (req: Request, res: Response) => {
    try {
      const metadata = await db.select().from(inventoryFieldMetadata);
      res.json({ metadata });
    } catch (error) {
      console.error("Get inventory field metadata error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update a field's custom label
  app.put("/api/admin/inventory-field-metadata/:fieldName", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { fieldName } = req.params;
      const { customLabel } = req.body;
      
      // Check if metadata exists for this field
      const existing = await db.select().from(inventoryFieldMetadata)
        .where(eq(inventoryFieldMetadata.fieldName, fieldName))
        .limit(1);
      
      let result;
      if (existing.length > 0) {
        // Update existing
        [result] = await db.update(inventoryFieldMetadata)
          .set({ 
            customLabel, 
            updatedAt: new Date() 
          })
          .where(eq(inventoryFieldMetadata.fieldName, fieldName))
          .returning();
      } else {
        // Create new
        [result] = await db.insert(inventoryFieldMetadata)
          .values({ 
            fieldName, 
            customLabel 
          })
          .returning();
      }
      
      res.json({ metadata: result });
    } catch (error) {
      console.error("Update inventory field metadata error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Merge fields - marks source field as merged into target field
  app.post("/api/admin/inventory-field-metadata/merge", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { sourceField, targetField } = req.body;
      const userId = (req as any).user?.id;
      
      if (!sourceField || !targetField) {
        return res.status(400).json({ error: "sourceField and targetField are required" });
      }
      
      if (sourceField === targetField) {
        return res.status(400).json({ error: "Cannot merge a field into itself" });
      }
      
      console.log(`[Field Merge] Merging ${sourceField} into ${targetField}...`);
      
      // Check if source field exists in metadata
      const existingSource = await db.select().from(inventoryFieldMetadata)
        .where(eq(inventoryFieldMetadata.fieldName, sourceField))
        .limit(1);
      
      let result;
      if (existingSource.length > 0) {
        // Update existing
        [result] = await db.update(inventoryFieldMetadata)
          .set({ 
            isMerged: true,
            mergedIntoField: targetField,
            mergedAt: new Date(),
            mergedBy: userId,
            updatedAt: new Date() 
          })
          .where(eq(inventoryFieldMetadata.fieldName, sourceField))
          .returning();
      } else {
        // Create new with merge info
        [result] = await db.insert(inventoryFieldMetadata)
          .values({ 
            fieldName: sourceField,
            isMerged: true,
            mergedIntoField: targetField,
            mergedAt: new Date(),
            mergedBy: userId
          })
          .returning();
      }
      
      // If source is a custom field (ext:*), update mapping dictionary entries
      // to point to the new target field
      if (sourceField.startsWith('ext:')) {
        await db.update(mappingDictionary)
          .set({ targetField })
          .where(eq(mappingDictionary.targetField, sourceField));
        console.log(`[Field Merge] Updated mapping dictionary entries for ${sourceField}`);
      }
      
      console.log(`[Field Merge] Successfully merged ${sourceField} into ${targetField}`);
      
      res.json({ 
        message: `Successfully merged ${sourceField} into ${targetField}`,
        metadata: result 
      });
    } catch (error) {
      console.error("Merge fields error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Undo a field merge
  app.post("/api/admin/inventory-field-metadata/:fieldName/unmerge", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { fieldName } = req.params;
      
      const [result] = await db.update(inventoryFieldMetadata)
        .set({ 
          isMerged: false,
          mergedIntoField: null,
          mergedAt: null,
          mergedBy: null,
          updatedAt: new Date() 
        })
        .where(eq(inventoryFieldMetadata.fieldName, fieldName))
        .returning();
      
      if (!result) {
        return res.status(404).json({ error: "Field metadata not found" });
      }
      
      console.log(`[Field Merge] Unmerged ${fieldName}`);
      
      res.json({ 
        message: `Successfully unmerged ${fieldName}`,
        metadata: result 
      });
    } catch (error) {
      console.error("Unmerge field error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get field usage statistics - count how many vehicles have data in each field
  app.get("/api/admin/inventory-field-usage", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Map of camelCase field names to snake_case database column names (only columns that exist)
      const fieldToColumn: Record<string, string> = {
        'stockNumber': 'stock_number',
        'vin': 'vin',
        'dealerId': 'dealer_id',
        'advertisedPrice': 'advertised_price',
        'retailPrice': 'retail_price',
        'year': 'year',
        'make': 'make',
        'model': 'model',
        'trim': 'trim',
        'type': 'type',
        'condition': 'condition',
        'status': 'status',
        'exteriorColor': 'exterior_color',
        'interiorColor': 'interior_color',
        'mileage': 'mileage',
        'engine': 'engine',
        'engineType': 'engine_type',
        'horsepower': 'horsepower',
        'engineCc': 'engine_cc',
        'engineDescription': 'engine_description',
        'transmission': 'transmission',
        'drivetrain': 'drive_train',
        'drive': 'drive',
        'fuelType': 'fuel_type',
        'mpgCity': 'mpg_city',
        'mpgHighway': 'mpg_highway',
        'doors': 'doors',
        'length': 'length',
        'width': 'width',
        'exteriorHeight': 'exterior_height',
        'interiorHeight': 'interior_height',
        'wheelbase': 'wheelbase',
        'groundClearance': 'ground_clearance',
        'seatHeight': 'seat_height',
        'weight': 'weight',
        'sleeps': 'sleeps',
        'imageUrls': 'image_urls',
        'description': 'description',
        'features': 'features',
        'standardFeatures': 'standard_features',
        'optionalFeatures': 'optional_features',
        'carfaxHighlights': 'carfax_highlights',
        'location': 'location',
        'inventoryUrl': 'inventory_url',
        'featured': 'featured',
        'homeDelivery': 'home_delivery',
        'oemCertified': 'oem_certified',
        'inventorySince': 'inventory_since',
        'floorplan': 'floorplan',
        'vertical': 'vertical',
        'title': 'title',
        'modelCode': 'model_code',
        'starter': 'starter',
        'videoLink': 'video_link',
        'videoEmbedCode': 'video_embed_code',
        'rvTypeId': 'rv_type_id',
        'rvMakeId': 'rv_make_id',
        'rvModelId': 'rv_model_id',
        'rvFloorplanId': 'rv_floorplan_id',
        'boatTypeId': 'boat_type_id',
        'boatMakeId': 'boat_make_id',
        'boatModelId': 'boat_model_id',
        'cycleTypeId': 'cycle_type_id',
        'cycleMakeId': 'cycle_make_id',
        'cycleModelId': 'cycle_model_id',
        'atvTypeId': 'atv_type_id',
        'atvMakeId': 'atv_make_id',
        'atvModelId': 'atv_model_id',
        'autoTypeId': 'auto_type_id',
        'autoMakeId': 'auto_make_id',
        'autoModelId': 'auto_model_id',
        'snowmobileTypeId': 'snowmobile_type_id',
        'snowmobileMakeId': 'snowmobile_make_id',
        'snowmobileModelId': 'snowmobile_model_id'
      };
      
      const usageStats: Record<string, { feedCount: number; scraperCount: number; total: number }> = {};
      
      // Build a single efficient query to count all fields at once
      const fieldCases: string[] = [];
      const fieldCasesScraper: string[] = [];
      
      for (const [fieldName, columnName] of Object.entries(fieldToColumn)) {
        fieldCases.push(`
          SUM(CASE WHEN scraper_name IS NULL AND ${columnName} IS NOT NULL AND ${columnName}::text != '' AND ${columnName}::text != '[]' THEN 1 ELSE 0 END) as "${fieldName}_feed",
          SUM(CASE WHEN scraper_name IS NOT NULL AND ${columnName} IS NOT NULL AND ${columnName}::text != '' AND ${columnName}::text != '[]' THEN 1 ELSE 0 END) as "${fieldName}_scraper"
        `);
      }
      
      const queryStr = `SELECT ${fieldCases.join(', ')} FROM vehicles`;
      const result = await db.execute(sql.raw(queryStr));
      const row = (result as any).rows?.[0] || {};
      
      for (const fieldName of Object.keys(fieldToColumn)) {
        const feedCount = Number(row[`${fieldName}_feed`] || 0);
        const scraperCount = Number(row[`${fieldName}_scraper`] || 0);
        usageStats[fieldName] = {
          feedCount,
          scraperCount,
          total: feedCount + scraperCount
        };
      }
      
      // Also check custom attributes stored in the JSONB column
      const attrDefs = await db.select().from(attributeDefinitions);
      
      for (const attr of attrDefs) {
        const fieldKey = `ext:${attr.name}`;
        
        // Query for custom attributes in the JSONB column
        const attrResult = await db.execute(sql`
          SELECT 
            SUM(CASE WHEN scraper_name IS NULL AND custom_attributes->>${attr.name} IS NOT NULL AND custom_attributes->>${attr.name} != '' THEN 1 ELSE 0 END) as feed_count,
            SUM(CASE WHEN scraper_name IS NOT NULL AND custom_attributes->>${attr.name} IS NOT NULL AND custom_attributes->>${attr.name} != '' THEN 1 ELSE 0 END) as scraper_count
          FROM vehicles
        `);
        
        const attrRow = (attrResult as any).rows?.[0] || {};
        const feedCount = Number(attrRow.feed_count || 0);
        const scraperCount = Number(attrRow.scraper_count || 0);
        
        usageStats[fieldKey] = {
          feedCount,
          scraperCount,
          total: feedCount + scraperCount
        };
      }
      
      res.json({ usage: usageStats });
    } catch (error) {
      console.error("Field usage stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Sync all feed mappings across dealer groups (one-time operation)
  app.post("/api/admin/feeds/sync-all-mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("[Global Mapping Sync] Starting sync across all dealer groups...");
      
      // Get all feeds
      const allFeeds = await storage.getAllFeedConfigs();
      
      // Group feeds by shared feed source URL (connection_config)
      // Dealers that use the same feed source should share mappings
      const feedsBySource = new Map<string, typeof allFeeds>();
      for (const feed of allFeeds) {
        if (!feed.connectionConfig) continue;
        
        const sourceKey = feed.connectionConfig;
        
        if (!feedsBySource.has(sourceKey)) {
          feedsBySource.set(sourceKey, []);
        }
        feedsBySource.get(sourceKey)!.push(feed);
      }
      
      console.log(`[Global Mapping Sync] Found ${feedsBySource.size} feed source groups`);
      
      let totalGroupsProcessed = 0;
      let totalFeedsUpdated = 0;
      let totalMappingsCopied = 0;
      const syncResults: Array<{
        feedSource: string;
        feedCount: number;
        bestFeedId: string;
        bestMappingCount: number;
        feedsUpdated: number;
      }> = [];
      
      // Process each feed source group
      for (const [feedSource, groupFeeds] of Array.from(feedsBySource)) {
        // Skip groups with only one feed
        if (groupFeeds.length <= 1) continue;
        
        console.log(`[Global Mapping Sync] Processing feed group: ${feedSource.substring(0, 60)}... (${groupFeeds.length} feeds)`);
        
        // Collect mappings for all feeds in this group
        const feedMappingData: Array<{
          feedId: string;
          feedName: string;
          mappings: ColumnMapping[];
          confirmedCount: number;
        }> = [];
        
        for (const feed of groupFeeds) {
          const feedMappings = await storage.getColumnMappingsByFeedConfig(feed.id);
          
          // Count confirmed mappings (not ignored, not auto-suggested)
          const confirmedCount = feedMappings.filter(m => 
            m.targetField && 
            m.targetField !== '__IGNORE__' && 
            !m.isAutoSuggested
          ).length;
          
          // Get dealer name for display
          const dealer = await storage.getDealer(feed.dealerId);
          
          feedMappingData.push({
            feedId: feed.id,
            feedName: dealer?.name || feed.id,
            mappings: feedMappings,
            confirmedCount
          });
        }
        
        // Find the feed with the most confirmed mappings
        const bestFeed = feedMappingData.reduce((prev, current) => 
          current.confirmedCount > prev.confirmedCount ? current : prev
        );
        
        // Skip if no confirmed mappings found
        if (bestFeed.confirmedCount === 0) {
          console.log(`[Global Mapping Sync] Skipping feed group - no confirmed mappings found`);
          continue;
        }
        
        console.log(`[Global Mapping Sync] Best feed has ${bestFeed.confirmedCount} confirmed mappings`);
        
        let feedsUpdatedInGroup = 0;
        
        // Propagate to other feeds in the group
        for (const feedData of feedMappingData) {
          // Skip the best feed itself
          if (feedData.feedId === bestFeed.feedId) continue;
          
          // Skip if this feed already has the same or more mappings
          if (feedData.confirmedCount >= bestFeed.confirmedCount) continue;
          
          console.log(`[Global Mapping Sync] Syncing ${bestFeed.confirmedCount} mappings to ${feedData.feedName}`);
          
          let mappingsCopied = 0;
          
          // Copy mappings from best feed to this feed
          for (const mapping of bestFeed.mappings) {
            // Only copy confirmed mappings (not auto-suggested, not ignored)
            if (!mapping.targetField || mapping.targetField === '__IGNORE__' || mapping.isAutoSuggested) {
              continue;
            }
            
            // Create/update the mapping for this feed
            await storage.upsertColumnMapping({
              feedConfigId: feedData.feedId,
              sourceColumn: mapping.sourceColumn,
              targetField: mapping.targetField,
              transformationType: mapping.transformationType,
              transformationConfig: mapping.transformationConfig,
              isRequired: mapping.isRequired,
              defaultValue: mapping.defaultValue,
              isAutoSuggested: false, // Mark as confirmed since we're copying it
            });
            
            mappingsCopied++;
          }
          
          feedsUpdatedInGroup++;
          totalMappingsCopied += mappingsCopied;
        }
        
        totalGroupsProcessed++;
        totalFeedsUpdated += feedsUpdatedInGroup;
        
        syncResults.push({
          feedSource: feedSource.substring(0, 100), // Truncated feed URL for readability
          feedCount: groupFeeds.length,
          bestFeedId: bestFeed.feedId,
          bestMappingCount: bestFeed.confirmedCount,
          feedsUpdated: feedsUpdatedInGroup
        });
      }
      
      console.log(`[Global Mapping Sync] Complete! Processed ${totalGroupsProcessed} feed groups, updated ${totalFeedsUpdated} feeds, copied ${totalMappingsCopied} mappings`);
      
      res.json({
        success: true,
        message: `Successfully synced mappings across ${totalGroupsProcessed} feed source groups`,
        summary: {
          totalGroups: feedsBySource.size,
          groupsProcessed: totalGroupsProcessed,
          totalFeedsUpdated,
          totalMappingsCopied
        },
        results: syncResults
      });
    } catch (error) {
      console.error("[Global Mapping Sync] Error:", error);
      res.status(500).json({ error: "Internal server error", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Auto-ignore all columns with no sample data across all feeds
  app.post("/api/admin/feeds/auto-ignore-empty-columns", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("[Auto-Ignore Empty Columns] Starting scan of all feed column mappings...");
      
      // Helper function to check if column has no sample data
      const hasNoSampleData = (sampleValues: any[] | null | undefined): boolean => {
        if (!sampleValues || sampleValues.length === 0) return true;
        return sampleValues.every((v: any) => v === null || v === undefined || (typeof v === 'string' && v.trim() === ''));
      };
      
      // Get all column mappings
      const allMappings = await db.select().from(columnMappings);
      
      let updatedCount = 0;
      let skippedAlreadyIgnored = 0;
      let skippedHasData = 0;
      const updatedFeeds = new Set<string>();
      
      for (const mapping of allMappings) {
        // Skip if already ignored
        if (mapping.targetField === "__IGNORE__") {
          skippedAlreadyIgnored++;
          continue;
        }
        
        // Check if this mapping has no sample data
        if (hasNoSampleData(mapping.sampleValues)) {
          // Update to __IGNORE__
          await db.update(columnMappings)
            .set({ 
              targetField: "__IGNORE__",
              isAutoSuggested: false  // Mark as confirmed (locked)
            })
            .where(eq(columnMappings.id, mapping.id));
          
          updatedCount++;
          updatedFeeds.add(mapping.feedConfigId);
          console.log(`[Auto-Ignore] Set ${mapping.sourceColumn} to __IGNORE__ (feed ${mapping.feedConfigId})`);
        } else {
          skippedHasData++;
        }
      }
      
      console.log(`[Auto-Ignore Empty Columns] Complete! Updated ${updatedCount} mappings across ${updatedFeeds.size} feeds`);
      
      res.json({
        success: true,
        message: `Auto-ignored ${updatedCount} empty columns across ${updatedFeeds.size} feeds`,
        summary: {
          totalMappingsScanned: allMappings.length,
          updatedToIgnore: updatedCount,
          skippedAlreadyIgnored,
          skippedHasData,
          feedsAffected: updatedFeeds.size
        }
      });
    } catch (error) {
      console.error("[Auto-Ignore Empty Columns] Error:", error);
      res.status(500).json({ error: "Internal server error", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Attribute Definition Routes
  // Get all attribute definitions
  app.get("/api/admin/attribute-definitions", requireAdmin, async (req: Request, res: Response) => {
    try {
      const attributes = await storage.getAllAttributeDefinitions();
      res.json({ attributes });
    } catch (error) {
      console.error("Get attribute definitions error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get a single attribute definition by ID
  app.get("/api/admin/attribute-definitions/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const attribute = await storage.getAttributeDefinition(req.params.id);
      if (!attribute) {
        return res.status(404).json({ error: "Attribute definition not found" });
      }
      res.json({ attribute });
    } catch (error) {
      console.error("Get attribute definition error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create a new attribute definition
  app.post("/api/admin/attribute-definitions", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertAttributeDefinitionSchema.parse(req.body);
      
      // Check if an attribute with this name already exists
      const existing = await storage.getAttributeDefinitionByName(validatedData.name);
      if (existing) {
        return res.status(400).json({ 
          error: "An extended attribute with this name already exists",
          existingAttribute: existing
        });
      }
      
      const attribute = await storage.createAttributeDefinition(validatedData);
      
      // Automatically add to field_visibility
      await db.insert(fieldVisibility).values({
        fieldName: attribute.name,
        displayLabel: attribute.label || attribute.name,
        fieldCategory: 'Extended Attributes',
        fieldOrder: 0,
        description: attribute.description,
        enabledForRv: true,
        enabledForBoat: true,
        enabledForCycle: true,
        enabledForAtv: true,
        enabledForAuto: true,
        enabledForSnowmobile: true,
        isCustomField: true,
        isCoreField: false,
      });
      
      res.status(201).json({ attribute });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create attribute definition error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update an attribute definition
  app.patch("/api/admin/attribute-definitions/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const attribute = await storage.updateAttributeDefinition(req.params.id, req.body);
      if (!attribute) {
        return res.status(404).json({ error: "Attribute definition not found" });
      }
      res.json({ attribute });
    } catch (error) {
      console.error("Update attribute definition error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete an attribute definition
  app.delete("/api/admin/attribute-definitions/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Get the attribute to find its name
      const attribute = await storage.getAttributeDefinition(req.params.id);
      
      // Delete from attribute_definitions
      await storage.deleteAttributeDefinition(req.params.id);
      
      // Automatically remove from field_visibility
      if (attribute) {
        await db.delete(fieldVisibility)
          .where(eq(fieldVisibility.fieldName, attribute.name));
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Delete attribute definition error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Import Job Routes
  app.get("/api/admin/import-jobs", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const jobs = await storage.getAllImportJobs(limit);
      res.json({ jobs });
    } catch (error) {
      console.error("Get import jobs error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/feeds/:feedId/jobs", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const jobs = await storage.getImportJobsByFeedConfig(req.params.feedId, limit);
      res.json({ jobs });
    } catch (error) {
      console.error("Get feed import jobs error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/import-jobs/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const job = await storage.getImportJob(req.params.id);
      if (!job) {
        return res.status(404).json({ error: "Import job not found" });
      }
      res.json({ job });
    } catch (error) {
      console.error("Get import job error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/import-jobs", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertImportJobSchema.parse(req.body);
      const job = await storage.createImportJob(validatedData);
      res.status(201).json({ job });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create import job error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/import-jobs/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const job = await storage.updateImportJob(req.params.id, req.body);
      if (!job) {
        return res.status(404).json({ error: "Import job not found" });
      }
      res.json({ job });
    } catch (error) {
      console.error("Update import job error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/import-jobs/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteImportJob(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete import job error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Article Routes
  // Public routes
  app.get("/api/articles", async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const articles = await storage.getPublishedArticles(limit);
      res.json({ articles });
    } catch (error) {
      console.error("Get articles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/articles/:slug", async (req: Request, res: Response) => {
    try {
      const article = await storage.getArticleBySlug(req.params.slug);
      if (!article) {
        return res.status(404).json({ error: "Article not found" });
      }
      res.json({ article });
    } catch (error) {
      console.error("Get article error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Admin routes
  app.get("/api/admin/articles", requireAdmin, async (req: Request, res: Response) => {
    try {
      const articles = await storage.getAllArticles();
      res.json({ articles });
    } catch (error) {
      console.error("Get all articles error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/articles/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const article = await storage.getArticle(req.params.id);
      if (!article) {
        return res.status(404).json({ error: "Article not found" });
      }
      res.json({ article });
    } catch (error) {
      console.error("Get article error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/articles", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertArticleSchema.parse(req.body);
      const article = await storage.createArticle(validatedData);
      res.status(201).json({ article });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create article error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/articles/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const article = await storage.updateArticle(req.params.id, req.body);
      if (!article) {
        return res.status(404).json({ error: "Article not found" });
      }
      res.json({ article });
    } catch (error) {
      console.error("Update article error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/articles/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteArticle(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete article error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // Similarity Settings Routes
  // ============================================================================
  
  // Get similarity settings (public - used by frontend)
  app.get("/api/similarity-settings", async (req: Request, res: Response) => {
    try {
      const settings = await db.select().from(similaritySettings).limit(1);
      
      // If no settings exist, return defaults
      if (settings.length === 0) {
        const defaultSettings = {
          priceRangePercent: 30,
          yearRange: 3,
          maxResults: 6,
          requireExactType: true,
          preferSameMake: true,
          makeWeight: 50,
          priceWeight: 30,
          yearWeight: 20,
        };
        res.json({ settings: defaultSettings });
      } else {
        res.json({ settings: settings[0] });
      }
    } catch (error) {
      console.error("Get similarity settings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update similarity settings (admin only)
  app.put("/api/admin/similarity-settings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = updateSimilaritySettingsSchema.parse(req.body);
      
      // Check if settings exist
      const existing = await db.select().from(similaritySettings).limit(1);
      
      let updatedSettings;
      if (existing.length === 0) {
        // Create new settings record
        const newSettings = await db
          .insert(similaritySettings)
          .values({
            ...validatedData,
            updatedAt: new Date(),
          })
          .returning();
        updatedSettings = newSettings[0];
      } else {
        // Update existing settings
        const updated = await db
          .update(similaritySettings)
          .set({
            ...validatedData,
            updatedAt: new Date(),
          })
          .where(eq(similaritySettings.id, existing[0].id))
          .returning();
        updatedSettings = updated[0];
      }
      
      res.json({ settings: updatedSettings });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Update similarity settings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // Site Settings Routes
  // ============================================================================
  
  // Get site settings (public - used by frontend)
  app.get("/api/site-settings", async (req: Request, res: Response) => {
    try {
      const settings = await db.select().from(siteSettings).limit(1);
      
      // If no settings exist, return defaults
      if (settings.length === 0) {
        const defaults = {
          showSoldVehicles: false,
        };
        res.json(defaults);
        return;
      }
      
      res.json(settings[0]);
    } catch (error) {
      console.error("Get site settings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update site settings (admin only)
  app.put("/api/admin/site-settings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = updateSiteSettingsSchema.parse(req.body);
      
      // Check if settings exist
      const existing = await db.select().from(siteSettings).limit(1);
      
      let updated;
      if (existing.length === 0) {
        // Create new settings record
        const insertData: any = {
          ...validatedData,
          updatedAt: new Date(),
        };
        [updated] = await db.insert(siteSettings).values(insertData).returning();
      } else {
        // Update existing record
        [updated] = await db
          .update(siteSettings)
          .set({ ...validatedData, updatedAt: new Date() })
          .where(eq(siteSettings.id, existing[0].id))
          .returning();
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Update site settings error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================================
  // AD PLATFORM ROUTES
  // ============================================================================
  
  // Ad Zone Routes
  app.get("/api/admin/ad-zones", requireAdmin, async (req: Request, res: Response) => {
    try {
      const zones = await storage.getAllAdZones();
      res.json({ zones });
    } catch (error) {
      console.error("Get ad zones error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/ad-zones/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const zone = await storage.getAdZone(req.params.id);
      if (!zone) {
        return res.status(404).json({ error: "Ad zone not found" });
      }
      res.json({ zone });
    } catch (error) {
      console.error("Get ad zone error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/ad-zones", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertAdZoneSchema.parse(req.body);
      const zone = await storage.createAdZone(validatedData);
      res.status(201).json({ zone });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create ad zone error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/ad-zones/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const zone = await storage.updateAdZone(req.params.id, req.body);
      if (!zone) {
        return res.status(404).json({ error: "Ad zone not found" });
      }
      res.json({ zone });
    } catch (error) {
      console.error("Update ad zone error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/ad-zones/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteAdZone(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete ad zone error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Line Item Routes
  app.get("/api/admin/line-items", requireAdmin, async (req: Request, res: Response) => {
    try {
      const lineItems = await storage.getAllLineItems();
      res.json({ lineItems });
    } catch (error) {
      console.error("Get line items error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/line-items/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const lineItem = await storage.getLineItem(req.params.id);
      if (!lineItem) {
        return res.status(404).json({ error: "Line item not found" });
      }
      res.json({ lineItem });
    } catch (error) {
      console.error("Get line item error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/line-items", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Convert date strings to Date objects before validation
      const body = { ...req.body };
      if (body.startAt && typeof body.startAt === 'string') {
        body.startAt = new Date(body.startAt);
      }
      if (body.endAt && typeof body.endAt === 'string') {
        body.endAt = new Date(body.endAt);
      }
      
      const validatedData = insertLineItemSchema.parse(body);
      const lineItem = await storage.createLineItem(validatedData);
      res.status(201).json({ lineItem });
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("[Line Items] Validation error:", JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create line item error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/line-items/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const lineItem = await storage.updateLineItem(req.params.id, req.body);
      if (!lineItem) {
        return res.status(404).json({ error: "Line item not found" });
      }
      res.json({ lineItem });
    } catch (error) {
      console.error("Update line item error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/line-items/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const lineItemId = req.params.id;
      
      // Delete related metrics first (due to foreign key constraint)
      await db.delete(adMetricsDaily).where(eq(adMetricsDaily.lineItemId, lineItemId));
      
      // Delete related creatives
      await db.delete(creatives).where(eq(creatives.lineItemId, lineItemId));
      
      // Now delete the line item
      await storage.deleteLineItem(lineItemId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete line item error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Popular Searches Routes (Public endpoint for frontend)
  app.get("/api/popular-searches/:zone", async (req: Request, res: Response) => {
    try {
      const { zone } = req.params;
      const searches = await storage.getPopularSearchesByZone(zone);
      res.json({ searches });
    } catch (error) {
      console.error("Get popular searches by zone error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Popular Searches Admin Routes
  app.get("/api/admin/popular-searches", requireAdmin, async (req: Request, res: Response) => {
    try {
      const searches = await storage.getAllPopularSearches();
      res.json({ searches });
    } catch (error) {
      console.error("Get popular searches error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/popular-searches/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const search = await storage.getPopularSearch(req.params.id);
      if (!search) {
        return res.status(404).json({ error: "Popular search not found" });
      }
      res.json({ search });
    } catch (error) {
      console.error("Get popular search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/popular-searches", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertPopularSearchSchema.parse(req.body);
      const search = await storage.createPopularSearch(validatedData);
      res.status(201).json({ search });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create popular search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/popular-searches/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const search = await storage.updatePopularSearch(req.params.id, req.body);
      if (!search) {
        return res.status(404).json({ error: "Popular search not found" });
      }
      res.json({ search });
    } catch (error) {
      console.error("Update popular search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/popular-searches/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deletePopularSearch(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete popular search error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/popular-searches/seed", requireAdmin, async (req: Request, res: Response) => {
    try {
      const result = await storage.seedPopularSearches();
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Seed popular searches error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Banner Upload to ImageKit
  app.post("/api/admin/upload-banner", requireAdmin, async (req: Request, res: Response) => {
    try {
      if (!imagekit) {
        return res.status(500).json({ error: "ImageKit is not configured. Please set IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, and IMAGEKIT_URL_ENDPOINT environment variables." });
      }

      const { image, fileName, width, height } = req.body;
      
      if (!image) {
        return res.status(400).json({ error: "No image data provided" });
      }

      // Handle base64 data URL - extract the base64 part
      let base64Data = image;
      if (image.startsWith('data:')) {
        base64Data = image.split(',')[1];
      }

      // Generate a unique filename
      const uniqueFileName = `${fileName || 'banner'}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Upload to ImageKit
      const uploadResponse = await imagekit.upload({
        file: base64Data,
        fileName: uniqueFileName,
        folder: '/ad-banners',
        useUniqueFileName: true,
      });

      console.log(`[Banner Upload] Uploaded banner to ImageKit: ${uploadResponse.url}`);

      res.json({
        success: true,
        url: uploadResponse.url,
        fileId: uploadResponse.fileId,
        width: width || uploadResponse.width,
        height: height || uploadResponse.height,
        fileName: uploadResponse.name
      });
    } catch (error: any) {
      console.error("Banner upload error:", error);
      res.status(500).json({ error: error.message || "Failed to upload banner to ImageKit" });
    }
  });

  // Upload Auto Vertical Image to ImageKit with Background Removal
  app.post("/api/admin/upload-auto-vertical", requireAdmin, async (req: Request, res: Response) => {
    try {
      if (!imagekit) {
        return res.status(500).json({ error: "ImageKit is not configured" });
      }

      const fs = await import('fs');
      const path = await import('path');
      
      // Read the local auto image
      const imagePath = path.join(process.cwd(), 'attached_assets', 'SUV2_1764889366359.jpg');
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Data = imageBuffer.toString('base64');

      // Upload to ImageKit
      const uploadResponse = await imagekit.upload({
        file: base64Data,
        fileName: 'auto-vertical-card.jpg',
        folder: '/home-page/vehicle-cards',
        useUniqueFileName: false,
      });

      // Return URL with background removal transformation
      const bgRemovedUrl = `https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100,bg-EDEDED,e-bgremove/auto-vertical-card.jpg`;
      
      console.log(`[Auto Upload] Uploaded to ImageKit: ${uploadResponse.url}`);
      console.log(`[Auto Upload] BG Removed URL: ${bgRemovedUrl}`);

      res.json({
        success: true,
        originalUrl: uploadResponse.url,
        bgRemovedUrl: bgRemovedUrl,
        fileId: uploadResponse.fileId
      });
    } catch (error: any) {
      console.error("Auto vertical upload error:", error);
      res.status(500).json({ error: error.message || "Failed to upload auto vertical image" });
    }
  });

  // Upload image from URL to ImageKit
  app.post("/api/admin/upload-from-url", requireAdmin, async (req: Request, res: Response) => {
    try {
      if (!imagekit) {
        return res.status(500).json({ error: "ImageKit is not configured" });
      }

      const { url, fileName, folder = '/home-page/vehicle-cards' } = req.body;
      
      if (!url) {
        return res.status(400).json({ error: "URL is required" });
      }

      // Fetch the image from the URL
      const response = await fetch(url);
      if (!response.ok) {
        return res.status(400).json({ error: `Failed to fetch image from URL: ${response.status}` });
      }

      const arrayBuffer = await response.arrayBuffer();
      const base64Data = Buffer.from(arrayBuffer).toString('base64');

      // Upload to ImageKit
      const uploadResponse = await imagekit.upload({
        file: base64Data,
        fileName: fileName || `image-${Date.now()}`,
        folder: folder,
        useUniqueFileName: false,
      });

      console.log(`[URL Upload] Uploaded to ImageKit: ${uploadResponse.url}`);

      res.json({
        success: true,
        url: uploadResponse.url,
        fileId: uploadResponse.fileId,
        fileName: uploadResponse.name
      });
    } catch (error: any) {
      console.error("URL upload error:", error);
      res.status(500).json({ error: error.message || "Failed to upload image from URL" });
    }
  });

  // Creative Routes
  app.get("/api/admin/creatives/:lineItemId", requireAdmin, async (req: Request, res: Response) => {
    try {
      const creatives = await storage.getCreativesByLineItem(req.params.lineItemId);
      res.json({ creatives });
    } catch (error) {
      console.error("Get creatives error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/creatives", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertCreativeSchema.parse(req.body);
      const creative = await storage.createCreative(validatedData);
      res.status(201).json({ creative });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create creative error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/admin/creatives/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const creative = await storage.updateCreative(req.params.id, req.body);
      if (!creative) {
        return res.status(404).json({ error: "Creative not found" });
      }
      res.json({ creative });
    } catch (error) {
      console.error("Update creative error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/creatives/:id/swap", requireAdmin, upload.single("image"), async (req: Request, res: Response) => {
    try {
      const creativeId = req.params.id;
      if (!req.file) {
        return res.status(400).json({ error: "No image provided" });
      }

      const existingCreative = await storage.getCreative(creativeId);
      if (!existingCreative) {
        return res.status(404).json({ error: "Creative not found" });
      }

      // Upload new image to ImageKit
      const uploadResult = await uploadToImageKit(req.file.buffer, req.file.originalname);
      
      // Update creative with new URL (using fileUrl, the correct column for creatives)
      const updatedCreative = await storage.updateCreative(creativeId, {
        fileUrl: uploadResult.url
      });

      res.json(updatedCreative);
    } catch (error) {
      console.error("Swap creative error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/creatives/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const creativeId = req.params.id;
      
      // Delete associated daily metrics first to avoid foreign key constraint error
      await db.delete(adMetricsDaily).where(eq(adMetricsDaily.creativeId, creativeId));
      
      // Now delete the creative
      await storage.deleteCreative(creativeId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete creative error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // AI Ad Generation Routes
  app.get("/api/admin/ad-generations", requireAdmin, async (req: Request, res: Response) => {
    try {
      const generations = await storage.getAllAdGenerations();
      res.json({ generations });
    } catch (error) {
      console.error("Get ad generations error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/ad-generations/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const generation = await storage.getAdGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ error: "Ad generation not found" });
      }
      res.json({ generation });
    } catch (error) {
      console.error("Get ad generation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/admin/ad-sizes", requireAdmin, async (req: Request, res: Response) => {
    try {
      res.json({ sizes: AD_SIZES });
    } catch (error) {
      console.error("Get ad sizes error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/ad-generations", requireAdmin, async (req: Request, res: Response) => {
    try {
      const user = req.user as any;
      const validatedData = insertAdGenerationSchema.parse({
        ...req.body,
        createdById: user?.id,
        status: "pending",
      });
      
      const generation = await storage.createAdGeneration(validatedData);
      res.json({ generation });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Create ad generation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/admin/ad-generations/:id/generate", requireAdmin, async (req: Request, res: Response) => {
    try {
      const generation = await storage.getAdGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ error: "Ad generation not found" });
      }

      // Update status to generating
      await storage.updateAdGeneration(req.params.id, { status: "generating" });

      // Generate all ad sizes
      const generatedImages = await generateAdImages({
        campaignName: generation.campaignName,
        productName: generation.productName,
        referenceWebsite: generation.referenceWebsite || undefined,
        logoUrl: generation.logoUrl || undefined,
        logoBase64: generation.logoBase64 || undefined,
        backgroundImageBase64: generation.backgroundImageBase64 || undefined,
        headline: generation.headline,
        tagline: generation.tagline || undefined,
        callToAction: generation.callToAction,
        brandColors: generation.brandColors ? JSON.parse(generation.brandColors) : undefined,
        targetVertical: generation.targetVertical || undefined,
        style: generation.style || undefined,
        useStockImages: generation.backgroundImageBase64 ? false : (generation.useStockImages ?? true),
      });

      if (generatedImages.length === 0) {
        await storage.updateAdGeneration(req.params.id, { 
          status: "failed",
          errorMessage: "Failed to generate any images"
        });
        return res.status(500).json({ error: "Failed to generate images" });
      }

      // Update with generated images
      const updated = await storage.updateAdGeneration(req.params.id, {
        status: "completed",
        generatedImages: JSON.stringify(generatedImages),
      });

      res.json({ generation: updated, images: generatedImages });
    } catch (error) {
      console.error("Generate ad images error:", error);
      await storage.updateAdGeneration(req.params.id, { 
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Unknown error"
      });
      res.status(500).json({ error: "Failed to generate images" });
    }
  });

  app.post("/api/admin/ad-generations/:id/generate-single", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { width, height, name } = req.body;
      
      const generation = await storage.getAdGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ error: "Ad generation not found" });
      }

      const image = await generateSingleAdImage(
        {
          campaignName: generation.campaignName,
          productName: generation.productName,
          referenceWebsite: generation.referenceWebsite || undefined,
          logoUrl: generation.logoUrl || undefined,
          logoBase64: generation.logoBase64 || undefined,
          headline: generation.headline,
          tagline: generation.tagline || undefined,
          callToAction: generation.callToAction,
          brandColors: generation.brandColors ? JSON.parse(generation.brandColors) : undefined,
          targetVertical: generation.targetVertical || undefined,
          style: generation.style || undefined,
        },
        { width, height, name }
      );

      if (!image) {
        return res.status(500).json({ error: "Failed to generate image" });
      }

      // Add to existing generated images
      let existingImages = [];
      if (generation.generatedImages) {
        existingImages = JSON.parse(generation.generatedImages);
      }
      
      // Replace or add the new image
      const imageIndex = existingImages.findIndex((img: any) => img.size === image.size);
      if (imageIndex >= 0) {
        existingImages[imageIndex] = image;
      } else {
        existingImages.push(image);
      }

      await storage.updateAdGeneration(req.params.id, {
        generatedImages: JSON.stringify(existingImages),
      });

      res.json({ image });
    } catch (error) {
      console.error("Generate single ad image error:", error);
      res.status(500).json({ error: "Failed to generate image" });
    }
  });

  app.patch("/api/admin/ad-generations/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const generation = await storage.updateAdGeneration(req.params.id, req.body);
      if (!generation) {
        return res.status(404).json({ error: "Ad generation not found" });
      }
      res.json({ generation });
    } catch (error) {
      console.error("Update ad generation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/admin/ad-generations/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteAdGeneration(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete ad generation error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Banner Template Library Routes
  app.get("/api/admin/banner-templates", requireAdmin, async (req: Request, res: Response) => {
    try {
      const templates = await storage.getAllBannerTemplates();
      res.json({ templates });
    } catch (error) {
      console.error("Get banner templates error:", error);
      res.status(500).json({ error: "Failed to get banner templates" });
    }
  });

  app.get("/api/admin/banner-templates/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const template = await storage.getBannerTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json({ template });
    } catch (error) {
      console.error("Get banner template error:", error);
      res.status(500).json({ error: "Failed to get banner template" });
    }
  });

  app.get("/api/admin/banner-templates/size/:width/:height", requireAdmin, async (req: Request, res: Response) => {
    try {
      const width = parseInt(req.params.width);
      const height = parseInt(req.params.height);
      const templates = await storage.getBannerTemplatesBySize(width, height);
      res.json({ templates });
    } catch (error) {
      console.error("Get banner templates by size error:", error);
      res.status(500).json({ error: "Failed to get banner templates" });
    }
  });

  app.get("/api/admin/banner-templates/category/:category", requireAdmin, async (req: Request, res: Response) => {
    try {
      const templates = await storage.getBannerTemplatesByCategory(req.params.category);
      res.json({ templates });
    } catch (error) {
      console.error("Get banner templates by category error:", error);
      res.status(500).json({ error: "Failed to get banner templates" });
    }
  });

  app.post("/api/admin/banner-templates", requireAdmin, async (req: Request, res: Response) => {
    try {
      const template = await storage.createBannerTemplate(req.body);
      res.json({ template });
    } catch (error) {
      console.error("Create banner template error:", error);
      res.status(500).json({ error: "Failed to create banner template" });
    }
  });

  app.patch("/api/admin/banner-templates/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const template = await storage.updateBannerTemplate(req.params.id, req.body);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json({ template });
    } catch (error) {
      console.error("Update banner template error:", error);
      res.status(500).json({ error: "Failed to update banner template" });
    }
  });

  app.delete("/api/admin/banner-templates/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.deleteBannerTemplate(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete banner template error:", error);
      res.status(500).json({ error: "Failed to delete banner template" });
    }
  });

  app.post("/api/admin/banner-templates/seed", requireAdmin, async (req: Request, res: Response) => {
    try {
      await storage.seedBannerTemplates();
      const templates = await storage.getAllBannerTemplates();
      res.json({ success: true, count: templates.length, templates });
    } catch (error) {
      console.error("Seed banner templates error:", error);
      res.status(500).json({ error: "Failed to seed banner templates" });
    }
  });

  // Create a new design set with SVG templates for all 4 sizes
  app.post("/api/admin/banner-templates/design-set", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { 
        setName, 
        displayName,
        description,
        templates: templateSvgs 
      } = req.body;

      if (!setName || typeof setName !== 'string') {
        return res.status(400).json({ error: "Design set name is required" });
      }

      // Sanitize set name for file system use (lowercase, alphanumeric + hyphens)
      const sanitizedSetName = setName.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
      
      const sizes = [
        { width: 728, height: 90, category: "leaderboard", name: "Leaderboard" },
        { width: 300, height: 250, category: "medium_rectangle", name: "Rectangle" },
        { width: 320, height: 50, category: "mobile_leaderboard", name: "Mobile Leaderboard" },
        { width: 320, height: 100, category: "mobile_banner", name: "Mobile Banner" }
      ];

      const fs = await import('fs');
      const path = await import('path');
      const templateDir = path.join(process.cwd(), 'attached_assets', 'banner_templates');

      // Ensure template directory exists
      if (!fs.existsSync(templateDir)) {
        fs.mkdirSync(templateDir, { recursive: true });
      }

      const createdTemplates = [];

      for (const size of sizes) {
        const sizeKey = `${size.width}x${size.height}`;
        const svgContent = templateSvgs?.[sizeKey];
        
        // Create SVG file if content provided, otherwise use placeholder
        const filename = `${sanitizedSetName}-${sizeKey}.svg`;
        const filepath = path.join(templateDir, filename);
        
        if (svgContent) {
          fs.writeFileSync(filepath, svgContent);
          console.log(`[Design Set] Created SVG: ${filename}`);
        } else {
          // Create a placeholder SVG template with placeholders
          const placeholderSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}">
  <rect fill="#PRIMARY_COLOR" width="100%" height="100%"/>
  <rect fill="#ACCENT_COLOR" x="0" y="0" width="5" height="100%"/>
  <text x="50%" y="40%" fill="#TEXT_COLOR" font-family="Inter, sans-serif" font-size="${size.height <= 100 ? 16 : 24}" font-weight="bold" text-anchor="middle">HEADLINE_TEXT</text>
  <text x="50%" y="55%" fill="#TEXT_COLOR" font-family="Inter, sans-serif" font-size="${size.height <= 100 ? 11 : 14}" text-anchor="middle" opacity="0.9">TAGLINE_TEXT</text>
  <rect fill="#ACCENT_COLOR" x="${size.width - 100}" y="${size.height - 35}" width="90" height="25" rx="3"/>
  <text x="${size.width - 55}" y="${size.height - 18}" fill="#CTA_TEXT_COLOR" font-family="Inter, sans-serif" font-size="10" font-weight="bold" text-anchor="middle">CTA_TEXT</text>
</svg>`;
          fs.writeFileSync(filepath, placeholderSvg);
          console.log(`[Design Set] Created placeholder SVG: ${filename}`);
        }

        // Create database record
        const template = await storage.createBannerTemplate({
          name: `${displayName || setName} ${size.name}`,
          description: description || `Custom ${displayName || setName} design for ${sizeKey} banners`,
          width: size.width,
          height: size.height,
          category: size.category,
          overlayColor: "#1e3a5f",
          overlayOpacity: "0.85",
          overlayPosition: "full",
          layoutConfig: { designSet: sanitizedSetName, logoPosition: "left", textAlign: "left", ctaPosition: "right" },
          textLayers: [{ type: "headline", fontSize: size.height <= 100 ? 18 : 24, fontWeight: "bold", color: "#ffffff" }],
          logoPlacement: { x: 15, y: size.height <= 100 ? 10 : 15, maxWidth: size.height <= 100 ? 80 : 100, maxHeight: size.height <= 100 ? 50 : 80 },
          ctaStyle: { fontSize: size.height <= 100 ? 11 : 13, padding: "8px 16px", borderRadius: 0, fontWeight: "bold" },
          fontFamily: "Inter",
          primaryColor: "#1e3a5f",
          secondaryColor: "#ffffff",
          accentColor: "#ff6b00",
          defaultHeadline: "Your Headline Here",
          defaultTagline: "Supporting tagline text",
          defaultCta: "Learn More",
          isDefault: false,
          sortOrder: 100,
          status: "active"
        });

        createdTemplates.push(template);
      }

      res.json({ 
        success: true, 
        setName: sanitizedSetName,
        displayName: displayName || setName,
        templates: createdTemplates 
      });
    } catch (error) {
      console.error("Create design set error:", error);
      res.status(500).json({ error: "Failed to create design set" });
    }
  });

  // Delete an entire design set (all 4 templates)
  app.delete("/api/admin/banner-templates/design-set/:setName", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { setName } = req.params;
      
      // Get all templates with this design set
      const allTemplates = await storage.getAllBannerTemplates();
      const setTemplates = allTemplates.filter(t => (t.layoutConfig as any)?.designSet === setName);
      
      if (setTemplates.length === 0) {
        return res.status(404).json({ error: "Design set not found" });
      }

      // Prevent deleting default sets
      if (["classic", "bold", "curved"].includes(setName)) {
        return res.status(400).json({ error: "Cannot delete default design sets" });
      }

      const fs = await import('fs');
      const path = await import('path');
      const templateDir = path.join(process.cwd(), 'attached_assets', 'banner_templates');

      // Delete templates and SVG files
      for (const template of setTemplates) {
        await storage.deleteBannerTemplate(template.id);
        
        const sizeKey = `${template.width}x${template.height}`;
        const filename = `${setName}-${sizeKey}.svg`;
        const filepath = path.join(templateDir, filename);
        
        if (fs.existsSync(filepath)) {
          fs.unlinkSync(filepath);
          console.log(`[Design Set] Deleted SVG: ${filename}`);
        }
      }

      res.json({ success: true, deletedCount: setTemplates.length });
    } catch (error) {
      console.error("Delete design set error:", error);
      res.status(500).json({ error: "Failed to delete design set" });
    }
  });

  // Extract dominant colors from a logo/image for banner customization
  app.post("/api/admin/banner-templates/extract-colors", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { imageUrl } = req.body;
      
      if (!imageUrl) {
        return res.status(400).json({ error: "Image URL required" });
      }

      const sharp = (await import("sharp")).default;
      
      // Fetch the image
      let imageBuffer: Buffer;
      if (imageUrl.startsWith('data:')) {
        // Handle base64 data URLs
        const base64Data = imageUrl.split(',')[1];
        imageBuffer = Buffer.from(base64Data, 'base64');
      } else {
        // Fetch from URL
        const response = await fetch(imageUrl);
        if (!response.ok) {
          return res.status(400).json({ error: "Failed to fetch image" });
        }
        const arrayBuffer = await response.arrayBuffer();
        imageBuffer = Buffer.from(arrayBuffer);
      }

      // Resize to larger size to capture more detail, flatten with white background for transparency
      const { data, info } = await sharp(imageBuffer)
        .resize(100, 100, { fit: 'inside' })
        .flatten({ background: { r: 255, g: 255, b: 255 } })
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Build color frequency map
      const colorCounts: Map<string, { r: number; g: number; b: number; count: number }> = new Map();
      
      for (let i = 0; i < data.length; i += 3) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        
        // Skip only pure white/near-white (likely background) and pure black
        const brightness = (r + g + b) / 3;
        if (brightness > 250 || brightness < 5) continue;
        
        // Use very fine quantization (12) to capture subtle color differences like orange vs brown
        const qr = Math.round(r / 12) * 12;
        const qg = Math.round(g / 12) * 12;
        const qb = Math.round(b / 12) * 12;
        const key = `${qr},${qg},${qb}`;
        
        const existing = colorCounts.get(key);
        if (existing) {
          existing.count++;
          // Average the actual colors for more accuracy
          existing.r = Math.round((existing.r * (existing.count - 1) + r) / existing.count);
          existing.g = Math.round((existing.g * (existing.count - 1) + g) / existing.count);
          existing.b = Math.round((existing.b * (existing.count - 1) + b) / existing.count);
        } else {
          colorCounts.set(key, { r, g, b, count: 1 });
        }
      }

      // Helper to get hue and saturation from RGB
      const getHSL = (r: number, g: number, b: number) => {
        const rn = r / 255, gn = g / 255, bn = b / 255;
        const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
        const l = (max + min) / 2;
        let h = 0, s = 0;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
          else if (max === gn) h = ((bn - rn) / d + 2) / 6;
          else h = ((rn - gn) / d + 4) / 6;
        }
        return { h: h * 360, s: s * 100, l: l * 100 };
      };
      
      const allColors = Array.from(colorCounts.values())
        .filter(c => c.count >= 1);
      
      // Group colors by hue ranges (0-60 red/orange, 60-120 yellow/green, 120-180 green/cyan, etc)
      const hueGroups: Map<number, typeof allColors> = new Map();
      for (const color of allColors) {
        const hsl = getHSL(color.r, color.g, color.b);
        // Only group saturated colors (>15% saturation)
        if (hsl.s > 15) {
          const hueGroup = Math.floor(hsl.h / 30) * 30; // 12 hue groups of 30 degrees each
          if (!hueGroups.has(hueGroup)) hueGroups.set(hueGroup, []);
          hueGroups.get(hueGroup)!.push(color);
        }
      }
      
      // Get the most frequent color from each hue group
      const representativeColors: typeof allColors = [];
      for (const [hue, colors] of Array.from(hueGroups.entries())) {
        colors.sort((a: any, b: any) => b.count - a.count);
        if (colors[0]) {
          representativeColors.push(colors[0]);
        }
      }
      
      // Sort by frequency and take top 6
      representativeColors.sort((a, b) => b.count - a.count);
      const selectedColors = representativeColors.slice(0, 6);
      
      const sortedColors = selectedColors;

      // Convert to hex and HSL
      const extractedColors = sortedColors.map(({ r, g, b }) => {
        const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
        
        // Convert to HSL for better color manipulation
        const rNorm = r / 255;
        const gNorm = g / 255;
        const bNorm = b / 255;
        const max = Math.max(rNorm, gNorm, bNorm);
        const min = Math.min(rNorm, gNorm, bNorm);
        const l = (max + min) / 2;
        
        let h = 0, s = 0;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case rNorm: h = ((gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0)) / 6; break;
            case gNorm: h = ((bNorm - rNorm) / d + 2) / 6; break;
            case bNorm: h = ((rNorm - gNorm) / d + 4) / 6; break;
          }
        }
        
        return {
          hex,
          rgb: { r, g, b },
          hsl: { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) }
        };
      });

      // Determine primary (most saturated/vibrant) and secondary colors
      const vibrancy = extractedColors.map((c, i) => ({
        ...c,
        index: i,
        vibrancy: c.hsl.s * (1 - Math.abs(c.hsl.l - 50) / 50) // Favor saturated colors near 50% lightness
      }));
      vibrancy.sort((a, b) => b.vibrancy - a.vibrancy);

      const primaryColor = vibrancy[0] || extractedColors[0];
      const secondaryColor = vibrancy[1] || extractedColors[1] || primaryColor;
      
      // Generate a complementary accent color
      const accentHue = (primaryColor.hsl.h + 180) % 360;
      
      res.json({
        colors: extractedColors,
        suggested: {
          primary: primaryColor.hex,
          secondary: secondaryColor?.hex || primaryColor.hex,
          accent: `hsl(${accentHue}, ${Math.min(primaryColor.hsl.s + 10, 100)}%, 45%)`,
          textOnPrimary: primaryColor.hsl.l > 50 ? '#000000' : '#ffffff',
        }
      });
    } catch (error: any) {
      console.error("Color extraction error:", error);
      res.status(500).json({ error: "Failed to extract colors", details: error.message });
    }
  });

  // AI-powered messaging suggestions for banner ads
  app.post("/api/admin/banner-templates/ai-messaging", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, currentHeadline, currentTagline, currentCta, dealerName, dealerId } = req.body;
      
      // Fetch dealer info for context
      let dealerInfo: { name: string; city?: string; state?: string; verticals?: string[] } | null = null;
      if (dealerId) {
        const dealer = await storage.getDealer(dealerId);
        if (dealer) {
          dealerInfo = {
            name: dealer.name,
            city: dealer.city || undefined,
            state: dealer.state || undefined,
            verticals: dealer.shopTypes || undefined,
          };
        }
      }
      
      // Use Gemini to generate creative variations
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "",
        httpOptions: {
          apiVersion: "",
          baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL || "",
        },
      });

      const verticalDescriptions: Record<string, string> = {
        rv: "RVs, motorhomes, travel trailers, and campers",
        boat: "boats, yachts, and watercraft",
        cycle: "motorcycles, dirt bikes, and scooters",
        atv: "ATVs, UTVs, and off-road vehicles",
        auto: "cars, trucks, and automobiles",
        snowmobile: "snowmobiles and winter vehicles"
      };

      const verticalDesc = verticalDescriptions[vertical] || "recreational vehicles";
      
      // Build dealer context for the prompt
      let dealerContext = "";
      if (dealerInfo) {
        dealerContext = `\n\nDEALER INFORMATION (use to personalize messaging):
- Dealer Name: ${dealerInfo.name}
- Location: ${dealerInfo.city ? `${dealerInfo.city}, ${dealerInfo.state || ''}` : 'Not specified'}
- Vehicle Types Sold: ${dealerInfo.verticals?.join(', ') || vertical}

Consider the dealer's name, location, and specialty when crafting messaging. Make it feel authentic to their brand.`;
      }

      const prompt = `You are a marketing copywriter for a vehicle marketplace. Generate 4 creative variations of banner ad messaging for ${verticalDesc}.
${dealerContext}

Current messaging (optional, use for inspiration):
- Headline: ${currentHeadline || 'Not provided'}
- Tagline: ${currentTagline || 'Not provided'}
- CTA: ${currentCta || 'Not provided'}

Generate 4 different messaging options tailored for this specific dealer. Each should have:
- headline: Max 35 characters. Catchy, action-oriented. Can reference dealer name if short enough.
- tagline: Max 45 characters. Supporting message that adds value. Can mention location or specialty.
- cta: Max 12 characters. Strong call to action verb.

Respond ONLY with valid JSON array format like this:
[
  {"headline": "...", "tagline": "...", "cta": "..."},
  {"headline": "...", "tagline": "...", "cta": "..."},
  {"headline": "...", "tagline": "...", "cta": "..."},
  {"headline": "...", "tagline": "...", "cta": "..."}
]

Make each variation distinct: one urgent/sale focused, one lifestyle/adventure focused, one value/deal focused, one trust/quality focused. Incorporate the dealer's identity where it fits naturally.`;

      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt
      });

      const text = response.text || "";
      
      // Extract JSON from response
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error("Invalid AI response format");
      }
      
      const suggestions = JSON.parse(jsonMatch[0]);
      
      // Validate and truncate to ensure limits
      const validatedSuggestions = suggestions.map((s: any) => ({
        headline: (s.headline || "").substring(0, 35),
        tagline: (s.tagline || "").substring(0, 45),
        cta: (s.cta || "").substring(0, 12)
      }));

      res.json({ suggestions: validatedSuggestions });
    } catch (error) {
      console.error("AI messaging generation error:", error);
      res.status(500).json({ error: "Failed to generate messaging suggestions" });
    }
  });

  // Generate banner using template
  app.post("/api/admin/banner-templates/:id/generate", requireAdmin, async (req: Request, res: Response) => {
    try {
      const template = await storage.getBannerTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }

      const { headline, tagline, callToAction, logoBase64, backgroundImageBase64, brandColors, suggestedColors, designSet } = req.body;

      // Import the template renderer
      const { renderBannerFromTemplate } = await import('./banner-template-renderer');

      // Use extracted brand colors if available, otherwise fall back to template colors
      const colorsToUse = (brandColors && brandColors.length > 0) 
        ? brandColors 
        : [template.primaryColor || template.accentColor || "#1e3a5f"];

      // Override the template's designSet if provided in request
      const templateWithDesignSet = {
        ...template,
        layoutConfig: {
          ...(template.layoutConfig as any || {}),
          designSet: designSet || (template.layoutConfig as any)?.designSet || 'classic'
        }
      };

      // Render the banner using the actual template configuration
      const dataUrl = await renderBannerFromTemplate({
        template: templateWithDesignSet,
        headline: headline || "Your Headline Here",
        tagline: tagline || "",
        callToAction: callToAction || "Learn More",
        logoBase64,
        backgroundImageBase64,
        brandColors: colorsToUse,
        suggestedColors: suggestedColors || null,
      });

      res.json({ 
        image: {
          size: `${template.width}x${template.height}`,
          width: template.width,
          height: template.height,
          dataUrl,
          name: template.name
        }
      });
    } catch (error) {
      console.error("Generate from template error:", error);
      res.status(500).json({ error: "Failed to generate banner from template" });
    }
  });

  // Ad Decision API (public endpoint for serving ads)
  app.post("/api/ads/decision", async (req: Request, res: Response) => {
    try {
      const { zoneKey, context } = req.body;
      
      if (!zoneKey) {
        return res.status(400).json({ error: "zoneKey is required" });
      }

      // Get zone by key
      const zone = await storage.getAdZoneByKey(zoneKey);
      if (!zone || zone.status !== "active") {
        return res.status(404).json({ error: "Zone not found or inactive" });
      }

      // Parse zone size (e.g., "728x90" -> { width: 728, height: 90 })
      let zoneWidth: number | null = null;
      let zoneHeight: number | null = null;
      if (zone.sizes) {
        const sizeMatch = zone.sizes.match(/(\d+)x(\d+)/i);
        if (sizeMatch) {
          zoneWidth = parseInt(sizeMatch[1], 10);
          zoneHeight = parseInt(sizeMatch[2], 10);
        }
      }

      // Get list of line items and advertisers to exclude (already shown on this page)
      const excludeLineItemIds: string[] = context?.excludeLineItemIds || [];
      const excludeAdvertiserIds: string[] = context?.excludeAdvertiserIds || [];
      const currentVertical: string | undefined = context?.vertical;

      // Get active line items
      const activeLineItems = await storage.getActiveLineItems();
      
      // Filter line items that can serve in this zone AND are not excluded (advertiser deduplication)
      // Exclude both by lineItemId AND advertiser to prevent same advertiser showing multiple ads
      // Also filter by vertical targeting if the line item has targetVerticals set
      const eligibleLineItems = activeLineItems.filter(li => {
        // Must be assigned to this zone
        if (!li.zoneIds || !li.zoneIds.includes(zone.id)) return false;
        
        // Must not be excluded
        if (excludeLineItemIds.includes(li.id)) return false;
        if (li.advertiser && excludeAdvertiserIds.includes(li.advertiser)) return false;
        
        // Check vertical targeting
        // If targetVerticals is empty/null, show on all verticals
        // If targetVerticals has values, only show if current vertical is in the list
        if (li.targetVerticals && li.targetVerticals.length > 0 && currentVertical) {
          if (!li.targetVerticals.includes(currentVertical)) return false;
        }
        
        return true;
      });

      if (eligibleLineItems.length === 0) {
        return res.json({ ad: null });
      }

      // Simple priority-based selection (highest priority first)
      const selectedLineItem = eligibleLineItems[0];

      // Get creatives for this line item
      const creatives = await storage.getCreativesByLineItem(selectedLineItem.id);
      
      // Filter creatives: must be approved AND match zone dimensions
      const approvedCreatives = creatives.filter(c => {
        if (c.auditStatus !== "approved") return false;
        // If zone has dimensions, creative must match
        if (zoneWidth && zoneHeight) {
          return c.width === zoneWidth && c.height === zoneHeight;
        }
        return true; // No zone dimensions, accept any creative
      });

      if (approvedCreatives.length === 0) {
        // Log for debugging
        console.log(`[Ad Decision] No matching creative for zone ${zoneKey} (${zoneWidth}x${zoneHeight}). Available creatives:`, 
          creatives.map(c => `${c.width}x${c.height}`).join(', '));
        return res.json({ ad: null });
      }

      // Weighted random selection of creative
      const totalWeight = approvedCreatives.reduce((sum, c) => sum + (c.weight || 1), 0);
      let random = Math.random() * totalWeight;
      let selectedCreative = approvedCreatives[0];
      
      for (const creative of approvedCreatives) {
        random -= creative.weight || 1;
        if (random <= 0) {
          selectedCreative = creative;
          break;
        }
      }

      // Build ad response
      const adResponse = {
        zoneKey,
        lineItemId: selectedLineItem.id,
        advertiserId: selectedLineItem.advertiser || null,
        creativeId: selectedCreative.id,
        creative: {
          type: selectedCreative.type,
          width: selectedCreative.width,
          height: selectedCreative.height,
          src: selectedCreative.fileUrl,
          thirdPartyTag: selectedCreative.thirdPartyTag,
          clickUrl: selectedCreative.clickUrl,
          backupImage: selectedCreative.backupImageUrl,
        },
        impressionUrl: `/api/ads/track/impression?z=${zone.id}&l=${selectedLineItem.id}&c=${selectedCreative.id}`,
        viewableUrl: `/api/ads/track/viewable?z=${zone.id}&l=${selectedLineItem.id}&c=${selectedCreative.id}`,
        clickTrackUrl: `/api/ads/track/click?z=${zone.id}&l=${selectedLineItem.id}&c=${selectedCreative.id}`,
        refreshAfterSeconds: zone.refreshInterval || null,
      };

      res.json({ ad: adResponse });
    } catch (error) {
      console.error("Ad decision error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Tracking Endpoints
  app.get("/api/ads/track/impression", async (req: Request, res: Response) => {
    try {
      const { z: zoneId, l: lineItemId, c: creativeId } = req.query;
      if (zoneId && lineItemId && creativeId) {
        await storage.recordImpression(
          zoneId as string,
          lineItemId as string,
          creativeId as string
        );
      }
      res.set("Content-Type", "image/gif");
      res.set("Cache-Control", "no-cache, no-store, must-revalidate");
      res.send(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
    } catch (error) {
      console.error("Track impression error:", error);
      res.status(500).end();
    }
  });

  app.get("/api/ads/track/viewable", async (req: Request, res: Response) => {
    try {
      const { z: zoneId, l: lineItemId, c: creativeId } = req.query;
      if (zoneId && lineItemId && creativeId) {
        await storage.recordViewableImpression(
          zoneId as string,
          lineItemId as string,
          creativeId as string
        );
      }
      res.set("Content-Type", "image/gif");
      res.set("Cache-Control", "no-cache, no-store, must-revalidate");
      res.send(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"));
    } catch (error) {
      console.error("Track viewable error:", error);
      res.status(500).end();
    }
  });

  app.get("/api/ads/track/click", async (req: Request, res: Response) => {
    try {
      const { z: zoneId, l: lineItemId, c: creativeId } = req.query;
      if (zoneId && lineItemId && creativeId) {
        await storage.recordClick(
          zoneId as string,
          lineItemId as string,
          creativeId as string
        );
      }
      res.status(204).end();
    } catch (error) {
      console.error("Track click error:", error);
      res.status(500).end();
    }
  });

  // Register OAuth routes (Google, Apple)
  registerOAuthRoutes(app);

  // Register saved searches routes
  registerSavedSearchRoutes(app);

  // Register deals routes (Build My Deal feature)
  registerDealRoutes(app);

  // Dealer Registration Routes
  app.post("/api/dealer/register", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).send("Not authenticated");
      }

      // Check if user already has a pending or approved registration
      const existingRequest = await db
        .select()
        .from(dealerRegistrationRequests)
        .where(
          and(
            eq(dealerRegistrationRequests.userId, userId),
            inArray(dealerRegistrationRequests.status, ["pending", "approved"])
          )
        )
        .limit(1);

      if (existingRequest.length > 0) {
        return res.status(400).send("You already have a pending or approved dealer registration request");
      }

      // Validate request body
      const data = insertDealerRegistrationRequestSchema.parse({
        ...req.body,
        userId,
        status: "pending",
      });

      // Insert registration request
      const [newRequest] = await db
        .insert(dealerRegistrationRequests)
        .values(data)
        .returning();

      // Also create a lead for tracking in admin leads section
      const leadData = {
        userId: userId,
        name: data.contactName,
        email: data.contactEmail,
        phone: data.contactPhone || null,
        message: `Dealer Registration Request\n\nBusiness: ${data.businessName}\nLocation: ${data.businessCity}, ${data.businessState} ${data.businessZipcode}`,
        leadType: "dealer_registration",
        status: "new" as const,
        notes: JSON.stringify({
          businessName: data.businessName,
          businessAddress: data.businessAddress,
          businessCity: data.businessCity,
          businessState: data.businessState,
          businessZipcode: data.businessZipcode,
          shopTypes: data.shopTypes,
          yearsInBusiness: data.yearsInBusiness,
          numberOfLocations: data.numberOfLocations,
          website: data.website,
          description: data.description,
          dealerRegistrationId: newRequest.id,
        }),
      };

      await db.insert(leads).values(leadData);

      res.json(newRequest);
    } catch (error: any) {
      console.error("Dealer registration error:", error);
      res.status(400).send(error.message || "Failed to submit registration");
    }
  });

  // Get all dealer registration requests (admin only)
  app.get("/api/admin/dealer-registrations", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { status } = req.query;
      
      // Build base query
      const baseQuery = db
        .select({
          id: dealerRegistrationRequests.id,
          userId: dealerRegistrationRequests.userId,
          businessName: dealerRegistrationRequests.businessName,
          businessAddress: dealerRegistrationRequests.businessAddress,
          businessCity: dealerRegistrationRequests.businessCity,
          businessState: dealerRegistrationRequests.businessState,
          businessZipcode: dealerRegistrationRequests.businessZipcode,
          contactName: dealerRegistrationRequests.contactName,
          contactPhone: dealerRegistrationRequests.contactPhone,
          contactEmail: dealerRegistrationRequests.contactEmail,
          shopTypes: dealerRegistrationRequests.shopTypes,
          yearsInBusiness: dealerRegistrationRequests.yearsInBusiness,
          numberOfLocations: dealerRegistrationRequests.numberOfLocations,
          website: dealerRegistrationRequests.website,
          taxId: dealerRegistrationRequests.taxId,
          description: dealerRegistrationRequests.description,
          requestNotes: dealerRegistrationRequests.requestNotes,
          status: dealerRegistrationRequests.status,
          adminNotes: dealerRegistrationRequests.adminNotes,
          reviewedBy: dealerRegistrationRequests.reviewedBy,
          reviewedAt: dealerRegistrationRequests.reviewedAt,
          dealerId: dealerRegistrationRequests.dealerId,
          createdAt: dealerRegistrationRequests.createdAt,
          updatedAt: dealerRegistrationRequests.updatedAt,
          username: users.username,
          userEmail: users.email,
        })
        .from(dealerRegistrationRequests)
        .leftJoin(users, eq(dealerRegistrationRequests.userId, users.id))
        .$dynamic();

      // Apply filters and ordering
      const requests = await baseQuery
        .where(status && typeof status === "string" ? eq(dealerRegistrationRequests.status, status as any) : undefined)
        .orderBy(desc(dealerRegistrationRequests.createdAt));
      
      res.json(requests);
    } catch (error: any) {
      console.error("Error fetching dealer registrations:", error);
      res.status(500).send("Failed to fetch dealer registrations");
    }
  });

  // Approve dealer registration (admin only)
  app.post("/api/admin/dealer-registrations/:id/approve", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { dealerId, feedConfigId } = req.body;
      const adminUserId = req.session.userId;

      // Validate required fields
      if (!dealerId || !feedConfigId) {
        return res.status(400).send("Both dealerId and feedConfigId are required for approval");
      }

      // Get registration request
      const [request] = await db
        .select()
        .from(dealerRegistrationRequests)
        .where(eq(dealerRegistrationRequests.id, id))
        .limit(1);

      if (!request) {
        return res.status(404).send("Registration request not found");
      }

      if (request.status !== "pending") {
        return res.status(400).send("Only pending requests can be approved");
      }

      // Verify dealer exists and is active
      const [dealer] = await db
        .select()
        .from(dealers)
        .where(and(
          eq(dealers.id, dealerId),
          eq(dealers.status, "active")
        ))
        .limit(1);

      if (!dealer) {
        return res.status(404).send("Active dealer not found");
      }

      // Verify feed exists, belongs to the dealer, and is active
      const [feed] = await db
        .select()
        .from(feedConfigs)
        .where(and(
          eq(feedConfigs.id, feedConfigId),
          eq(feedConfigs.dealerId, dealerId),
          eq(feedConfigs.status, "active")
        ))
        .limit(1);

      if (!feed) {
        return res.status(404).send("Active feed configuration not found for the selected dealer");
      }

      // Update user role to dealer_user and link to dealer
      await db
        .update(users)
        .set({
          role: "dealer_user",
          dealerId: dealer.id,
        })
        .where(eq(users.id, request.userId));

      // Update registration request status with assigned dealer and feed
      await db
        .update(dealerRegistrationRequests)
        .set({
          status: "approved",
          reviewedBy: adminUserId,
          reviewedAt: new Date(),
          dealerId: dealer.id,
          feedConfigId: feed.id,
          updatedAt: new Date(),
        })
        .where(eq(dealerRegistrationRequests.id, id));

      res.json({ 
        success: true, 
        dealer: dealer,
        feed: feed,
        message: "Dealer registration approved. User linked to dealer directory listing and feed configuration."
      });
    } catch (error: any) {
      console.error("Error approving dealer registration:", error);
      res.status(500).send(error.message || "Failed to approve registration");
    }
  });

  // Reject dealer registration (admin only)
  app.post("/api/admin/dealer-registrations/:id/reject", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { adminNotes } = req.body;
      const adminUserId = req.session.userId;

      const [request] = await db
        .select()
        .from(dealerRegistrationRequests)
        .where(eq(dealerRegistrationRequests.id, id))
        .limit(1);

      if (!request) {
        return res.status(404).send("Registration request not found");
      }

      if (request.status !== "pending") {
        return res.status(400).send("Only pending requests can be rejected");
      }

      await db
        .update(dealerRegistrationRequests)
        .set({
          status: "rejected",
          adminNotes: adminNotes || "Registration rejected",
          reviewedBy: adminUserId,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(dealerRegistrationRequests.id, id));

      res.json({ success: true, message: "Dealer registration rejected" });
    } catch (error: any) {
      console.error("Error rejecting dealer registration:", error);
      res.status(500).send("Failed to reject registration");
    }
  });

  // Register Vehiscore routes
  registerVehiscoreRoutes(app);

  // Register appointment booking routes
  registerAppointmentRoutes(app);

  // Register chat routes
  registerChatRoutes(app);

  // Register user activity routes (recently viewed, recent searches, welcome back)
  app.use(userActivityRouter);

  // Register AI popular searches routes (Google Trends + Gemini AI)
  app.use(aiPopularSearchesRouter);

  // Register collection boxes routes (Amazon-style curated displays)
  app.use("/api/collection-boxes", collectionBoxesRouter);

  // Get manufacturer model images from inventory with AI quality analysis
  app.get("/api/manufacturers/:slug/model-images", async (req: Request, res: Response) => {
    try {
      const { slug } = req.params;
      
      if (slug !== "grand-design-rv") {
        return res.json({ models: [] });
      }

      // First, find the Grand Design make ID
      const grandDesignMake = await db
        .select({ id: rvMakes.id })
        .from(rvMakes)
        .where(eq(rvMakes.displayName, "Grand Design"))
        .limit(1);

      if (!grandDesignMake.length) {
        return res.json({ models: [] });
      }

      const makeId = grandDesignMake[0].id;

      // Query vehicles for each Grand Design model
      const modelNames = ["Solitude", "Reflection", "Momentum", "Transcend Xplor", "Imagine", "Imagine XLS"];
      const modelImages = [];

      const { selectBestImage } = await import("./imageAnalysis.js");

      for (const modelName of modelNames) {
        console.log(`\n=== Analyzing images for ${modelName} ===`);
        
        // Find the model ID
        const modelRecords = await db
          .select({ id: rvModels.id })
          .from(rvModels)
          .where(
            and(
              eq(rvModels.rvMakeId, makeId),
              like(rvModels.displayName, `%${modelName}%`)
            )
          )
          .limit(1);

        if (!modelRecords.length) {
          console.log(`✗ No model found matching "${modelName}"`);
          continue;
        }

        const modelId = modelRecords[0].id;

        // Find vehicles matching this model with images
        const vehiclesForModel = await db
          .select({
            imageUrls: vehicles.imageUrls,
          })
          .from(vehicles)
          .where(
            and(
              eq(vehicles.rvMakeId, makeId),
              eq(vehicles.rvModelId, modelId)
            )
          )
          .limit(5); // Limit to 5 vehicles to analyze

        // Collect candidate images from multiple vehicles
        const candidateImages: string[] = [];
        for (const vehicle of vehiclesForModel) {
          if (vehicle.imageUrls && vehicle.imageUrls.length > 0) {
            // Skip technical drawings (often at index 1) and prioritize indices 0, 2, 3
            const indices = [0, 2, 3, 4, 5].filter(i => i < vehicle.imageUrls.length);
            for (const idx of indices) {
              const url = vehicle.imageUrls[idx];
              // Skip obvious technical drawings by URL pattern
              if (!url.includes('tech_drawing') && !url.includes('floorplan')) {
                candidateImages.push(url);
                if (candidateImages.length >= 6) break; // Analyze up to 6 candidates per model
              }
            }
            if (candidateImages.length >= 6) break;
          }
        }

        if (candidateImages.length === 0) {
          console.log(`✗ No candidate images found for ${modelName}`);
          continue;
        }

        // Use AI to select the best image
        const bestImage = await selectBestImage(candidateImages);

        if (bestImage && bestImage.score >= 50) {
          modelImages.push({
            name: modelName,
            imageUrl: bestImage.imageUrl,
          });
          console.log(`✓ Selected image for ${modelName} (score: ${bestImage.score})`);
        } else {
          console.log(`✗ No high-quality images found for ${modelName} (best score: ${bestImage?.score || 0})`);
        }
      }

      res.json({ models: modelImages });
    } catch (error) {
      console.error("Error fetching model images:", error);
      res.status(500).json({ error: "Failed to fetch model images" });
    }
  });

  // Background removal endpoint for manufacturer images
  app.post("/api/manufacturers/process-images", async (req: Request, res: Response) => {
    try {
      const imageUrls = req.body as { name: string; url: string }[];
      
      if (!imageUrls || !Array.isArray(imageUrls)) {
        return res.status(400).json({ error: "Invalid request body" });
      }

      const { removeBackground } = await import("./backgroundRemoval.js");
      const processedImages = [];

      for (const model of imageUrls) {
        console.log(`Processing ${model.name}...`);
        
        try {
          const { imageData, mimeType } = await removeBackground(model.url);
          const base64Image = `data:${mimeType};base64,${imageData.toString("base64")}`;
          
          processedImages.push({
            name: model.name,
            base64Image,
          });
          
          console.log(`✓ ${model.name} processed successfully`);
          
          // Rate limiting - wait 1 second between requests
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          console.error(`✗ Error processing ${model.name}:`, error);
        }
      }

      res.json({ success: true, images: processedImages });
    } catch (error) {
      console.error("Error processing manufacturer images:", error);
      res.status(500).json({ error: "Failed to process images" });
    }
  });

  // ============================================================================
  // PRIVATE SELLER LISTING ROUTES
  // ============================================================================

  // Create Stripe payment intent for listing package
  app.post("/api/create-listing-payment-intent", async (req: Request, res: Response) => {
    try {
      if (!stripe) {
        return res.status(503).json({ 
          error: "Payment processing is currently unavailable. Please contact support." 
        });
      }

      const { amount, packageTier, dealerExchangeAccess } = req.body;

      if (!amount || amount < 1) {
        return res.status(400).json({ error: "Invalid amount" });
      }

      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert dollars to cents
        currency: "usd",
        metadata: {
          packageTier,
          dealerExchangeAccess: dealerExchangeAccess ? "true" : "false",
        },
      });

      res.json({ clientSecret: paymentIntent.client_secret });
    } catch (error: any) {
      console.error("Error creating payment intent:", error);
      res.status(500).json({ 
        error: "Failed to create payment intent: " + error.message 
      });
    }
  });

  // Create private seller listing after payment
  app.post("/api/private-seller-listings", async (req: Request, res: Response) => {
    try {
      let user = req.user as SelectUser | undefined;
      let userId = user?.id;
      
      // If user is not logged in and password is provided, create account
      if (!userId && req.body.password && req.body.sellerEmail) {
        // Check if email already exists
        const existingUser = await db.query.users.findFirst({
          where: eq(users.email, req.body.sellerEmail),
        });

        if (existingUser) {
          return res.status(400).json({ 
            error: "An account with this email already exists. Please log in first." 
          });
        }

        // Create new user account
        const hashedPassword = await bcrypt.hash(req.body.password, SALT_ROUNDS);
        const [newUser] = await db.insert(users).values({
          email: req.body.sellerEmail,
          password: hashedPassword,
          role: 'consumer', // Default role for private sellers
        }).returning();

        // Set session for newly created user
        req.session.userId = newUser.id;
        req.session.role = newUser.role;
        
        userId = newUser.id;
        user = newUser;
      }
      
      if (!userId) {
        return res.status(401).json({ 
          error: "Authentication required. Please log in or provide account credentials." 
        });
      }

      const listingData = req.body;

      // Calculate expiration date based on package tier
      const durationDays: Record<string, number> = {
        starter: 30,
        premium: 60,
        pro: 90,
        elite: 120,
      };
      
      const duration = durationDays[listingData.packageTier] || 30;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + duration);

      // Insert listing into database
      const [listing] = await db.insert(privateSellerListings).values({
        userId,
        packageTier: listingData.packageTier,
        dealerExchangeAccess: listingData.dealerExchangeAccess || false,
        status: 'pending_approval',
        stripePaymentIntentId: listingData.stripePaymentIntentId,
        stripePaymentStatus: 'succeeded',
        paidAmount: listingData.paidAmount,
        paidAt: new Date(),
        year: listingData.year,
        make: listingData.make,
        model: listingData.model,
        rvType: listingData.rvType,
        condition: listingData.condition,
        vin: listingData.vin,
        mileage: listingData.mileage,
        length: listingData.length,
        sleeps: listingData.sleeps,
        floorplan: listingData.floorplan,
        price: listingData.price,
        title: listingData.title,
        description: listingData.description,
        features: listingData.features || [],
        primaryImageUrl: listingData.primaryImageUrl,
        videoUrl: listingData.videoUrl,
        city: listingData.city,
        state: listingData.state,
        zipcode: listingData.zipcode,
        sellerPhone: listingData.sellerPhone,
        sellerEmail: listingData.sellerEmail,
        preferredContact: listingData.preferredContact || 'email',
        expiresAt,
      }).returning();

      // Log package purchase
      await db.insert(privateSellerPackages).values({
        userId,
        listingId: listing.id,
        packageTier: listingData.packageTier,
        dealerExchangeAddon: listingData.dealerExchangeAccess || false,
        basePrice: getPackagePrice(listingData.packageTier).toString(),
        addonPrice: listingData.dealerExchangeAccess ? "99" : "0",
        totalPrice: listingData.paidAmount.toString(),
        stripePaymentIntentId: listingData.stripePaymentIntentId,
        stripePaymentStatus: 'succeeded',
      });

      // Create a lead for tracking in admin leads section
      const leadData = {
        userId: userId,
        name: user?.username || listingData.sellerEmail.split('@')[0],
        email: listingData.sellerEmail,
        phone: listingData.sellerPhone || null,
        message: `Private Seller Listing\n\nVehicle: ${listingData.year} ${listingData.make} ${listingData.model}\nPrice: $${listingData.price}\nLocation: ${listingData.city}, ${listingData.state}`,
        leadType: "seller",
        status: "new" as const,
        notes: JSON.stringify({
          listingId: listing.id,
          packageTier: listingData.packageTier,
          dealerExchangeAccess: listingData.dealerExchangeAccess,
          vin: listingData.vin,
          condition: listingData.condition,
          preferredContact: listingData.preferredContact,
        }),
      };

      await db.insert(leads).values(leadData);

      res.json({ success: true, listing });
    } catch (error: any) {
      console.error("Error creating private seller listing:", error);
      res.status(500).json({ 
        error: "Failed to create listing: " + error.message 
      });
    }
  });

  // Get user's private seller listings
  app.get("/api/private-seller-listings", async (req: Request, res: Response) => {
    try {
      const user = req.user as SelectUser | undefined;
      if (!user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const listings = await db.query.privateSellerListings.findMany({
        where: eq(privateSellerListings.userId, user.id),
        orderBy: desc(privateSellerListings.createdAt),
      });

      res.json(listings);
    } catch (error: any) {
      console.error("Error fetching private seller listings:", error);
      res.status(500).json({ 
        error: "Failed to fetch listings: " + error.message 
      });
    }
  });

  // Get single private seller listing (owner/admin only)
  app.get("/api/private-seller-listings/:id", async (req: Request, res: Response) => {
    try {
      const listing = await db.query.privateSellerListings.findFirst({
        where: eq(privateSellerListings.id, req.params.id),
      });

      if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
      }

      const user = req.user as SelectUser | undefined;
      // Check if user has permission to view
      if (listing.userId !== user?.id && user?.role !== 'admin') {
        return res.status(403).json({ error: "Permission denied" });
      }

      res.json(listing);
    } catch (error: any) {
      console.error("Error fetching private seller listing:", error);
      res.status(500).json({ 
        error: "Failed to fetch listing: " + error.message 
      });
    }
  });

  // Get public listing details (approved listings only, no auth required)
  app.get("/api/private-seller-listings/public/:id", async (req: Request, res: Response) => {
    try {
      const listing = await db.query.privateSellerListings.findFirst({
        where: and(
          eq(privateSellerListings.id, req.params.id),
          eq(privateSellerListings.status, 'live')
        ),
      });

      if (!listing) {
        return res.status(404).json({ error: "Listing not found or not available" });
      }

      res.json(listing);
    } catch (error: any) {
      console.error("Error fetching public listing:", error);
      res.status(500).json({ 
        error: "Failed to fetch listing: " + error.message 
      });
    }
  });

  // Submit inquiry for a listing
  app.post("/api/private-seller-listings/:id/inquiries", async (req: Request, res: Response) => {
    try {
      const listingId = req.params.id;
      const { name, email, phone, message } = req.body;

      if (!name || !email || !message) {
        return res.status(400).json({ error: "Name, email, and message are required" });
      }

      // Verify listing exists and is live
      const listing = await db.query.privateSellerListings.findFirst({
        where: and(
          eq(privateSellerListings.id, listingId),
          eq(privateSellerListings.status, 'live')
        ),
      });

      if (!listing) {
        return res.status(404).json({ error: "Listing not found or not available" });
      }

      // Insert inquiry
      const [inquiry] = await db.insert(listingInquiries).values({
        listingId,
        buyerName: name,
        buyerEmail: email,
        buyerPhone: phone || null,
        message,
        status: 'new',
      }).returning();

      // TODO: Send email notification to seller

      res.json({ success: true, inquiry });
    } catch (error: any) {
      console.error("Error submitting inquiry:", error);
      res.status(500).json({ 
        error: "Failed to submit inquiry: " + error.message 
      });
    }
  });

  // Upload photos for private seller listing
  app.post("/api/private-seller-listings/:id/photos", upload.array('photos', 50), async (req: Request, res: Response) => {
    try {
      const user = req.user as SelectUser | undefined;
      if (!user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const listing = await db.query.privateSellerListings.findFirst({
        where: eq(privateSellerListings.id, req.params.id),
      });

      if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
      }

      if (listing.userId !== user.id && user.role !== 'admin') {
        return res.status(403).json({ error: "Permission denied" });
      }

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "No photos uploaded" });
      }

      const uploadedPhotos = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isPrimary = req.body[`isPrimary_${i}`] === 'true';
        
        // Process image with sharp (resize, optimize)
        const outputPath = `uploads/listings/${listing.id}_${Date.now()}_${i}.jpg`;
        await sharp(file.buffer)
          .resize(1200, 800, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toFile(outputPath);

        // Save to database
        const [photo] = await db.insert(listingPhotos).values({
          listingId: listing.id,
          imageUrl: `/${outputPath}`,
          isPrimary,
          displayOrder: i,
        }).returning();

        uploadedPhotos.push(photo);
      }

      // Update listing's primary image URL if any photo is marked as primary
      const primaryPhoto = uploadedPhotos.find(p => p.isPrimary);
      if (primaryPhoto) {
        await db.update(privateSellerListings)
          .set({ primaryImageUrl: primaryPhoto.imageUrl })
          .where(eq(privateSellerListings.id, listing.id));
      }

      res.json({ success: true, photos: uploadedPhotos });
    } catch (error: any) {
      console.error("Error uploading photos:", error);
      res.status(500).json({ 
        error: "Failed to upload photos: " + error.message 
      });
    }
  });

  // Get photos for a listing
  app.get("/api/private-seller-listings/:id/photos", async (req: Request, res: Response) => {
    try {
      const photos = await db.query.listingPhotos.findMany({
        where: eq(listingPhotos.listingId, req.params.id),
        orderBy: [asc(listingPhotos.displayOrder)],
      });

      res.json(photos);
    } catch (error: any) {
      console.error("Error fetching photos:", error);
      res.status(500).json({ 
        error: "Failed to fetch photos: " + error.message 
      });
    }
  });

  // Delete photo
  app.delete("/api/private-seller-listings/:listingId/photos/:photoId", async (req: Request, res: Response) => {
    try {
      const user = req.user as SelectUser | undefined;
      if (!user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const listing = await db.query.privateSellerListings.findFirst({
        where: eq(privateSellerListings.id, req.params.listingId),
      });

      if (!listing) {
        return res.status(404).json({ error: "Listing not found" });
      }

      if (listing.userId !== user.id && user.role !== 'admin') {
        return res.status(403).json({ error: "Permission denied" });
      }

      await db.delete(listingPhotos)
        .where(eq(listingPhotos.id, req.params.photoId));

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting photo:", error);
      res.status(500).json({ 
        error: "Failed to delete photo: " + error.message 
      });
    }
  });

  // Helper function to get package prices
  function getPackagePrice(tier: string): number {
    const prices: Record<string, number> = {
      starter: 49,
      premium: 99,
      pro: 199,
      elite: 349,
    };
    return prices[tier] || 49;
  }

  // ============================================================================
  // ADMIN ROUTES FOR PRIVATE SELLER LISTINGS
  // ============================================================================

  // Get all private seller listings (admin only)
  app.get("/api/admin/private-seller-listings", async (req: Request, res: Response) => {
    try {
      const user = req.user as SelectUser | undefined;
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const listings = await db.query.privateSellerListings.findMany({
        orderBy: desc(privateSellerListings.createdAt),
      });

      res.json(listings);
    } catch (error: any) {
      console.error("Error fetching admin private seller listings:", error);
      res.status(500).json({ 
        error: "Failed to fetch listings: " + error.message 
      });
    }
  });

  // Approve private seller listing (admin only)
  app.post("/api/admin/private-seller-listings/:id/approve", async (req: Request, res: Response) => {
    try {
      const user = req.user as SelectUser | undefined;
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const { adminNotes } = req.body;

      const [listing] = await db.update(privateSellerListings)
        .set({
          status: 'live',
          reviewedBy: user.id,
          reviewedAt: new Date(),
          adminNotes,
          publishedAt: new Date(),
        })
        .where(eq(privateSellerListings.id, req.params.id))
        .returning();

      res.json({ success: true, listing });
    } catch (error: any) {
      console.error("Error approving private seller listing:", error);
      res.status(500).json({ 
        error: "Failed to approve listing: " + error.message 
      });
    }
  });

  // Reject private seller listing (admin only)
  app.post("/api/admin/private-seller-listings/:id/reject", async (req: Request, res: Response) => {
    try {
      const user = req.user as SelectUser | undefined;
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: "Admin access required" });
      }

      const { rejectionReason, adminNotes } = req.body;

      if (!rejectionReason) {
        return res.status(400).json({ error: "Rejection reason is required" });
      }

      const [listing] = await db.update(privateSellerListings)
        .set({
          status: 'rejected',
          reviewedBy: user.id,
          reviewedAt: new Date(),
          adminNotes,
          rejectionReason,
        })
        .where(eq(privateSellerListings.id, req.params.id))
        .returning();

      res.json({ success: true, listing });
    } catch (error: any) {
      console.error("Error rejecting private seller listing:", error);
      res.status(500).json({ 
        error: "Failed to reject listing: " + error.message 
      });
    }
  });

  // ============================================================================
  // FIELD VISIBILITY ROUTES (Admin)
  // ============================================================================

  // PUBLIC: Get field visibility settings for a specific vertical
  // This is used by vehicle detail pages to determine which fields to display
  app.get("/api/field-visibility/:vertical", async (req: Request, res: Response) => {
    try {
      const { vertical } = req.params;
      
      // Validate vertical
      const validVerticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      if (!validVerticals.includes(vertical)) {
        return res.status(400).json({ error: "Invalid vertical" });
      }
      
      // Fetch all field visibility settings
      const fields = await db.query.fieldVisibility.findMany({
        orderBy: [asc(fieldVisibility.fieldCategory), asc(fieldVisibility.fieldOrder)],
      });
      
      // Core vehicle fields (from vehicles table)
      const coreFields = [
        'length', 'width', 'height', 'weight', 'sleeps', 'slideouts', 'mileage',
        'doors', 'exteriorColor', 'interiorColor', 'fuelType', 'transmission',
        'engineMake', 'engineModel', 'axles', 'tires'
      ];
      
      // If field_visibility table is empty (not configured yet), return all attribute definitions as visible
      if (fields.length === 0) {
        // Fallback: Get all attribute definitions and mark them as visible
        const allDefinitions = await db.query.attributeDefinitions.findMany({
          orderBy: [asc(attributeDefinitions.name)],
        });
        
        // Transform to match field visibility format with frontend-expected structure
        const defaultVisibleFields = allDefinitions.map((def: any) => ({
          id: def.id,
          fieldId: def.id,
          fieldName: def.name,
          displayLabel: def.displayName || def.label,
          fieldCategory: def.category || 'Other',
          fieldOrder: def.sortOrder || 999,
          isCoreField: coreFields.includes(def.name),
          isCustomField: !coreFields.includes(def.name),
        }));
        
        return res.json({ fields: defaultVisibleFields });
      }
      
      // Filter to only fields that are enabled (visible) for this vertical
      const enabledFields = fields.filter((field: any) => {
        // Check if this field is enabled for the requested vertical
        return field[`enabledFor${vertical.charAt(0).toUpperCase() + vertical.slice(1)}`] === true;
      }).map((field: any) => ({
        id: field.id,
        fieldId: field.fieldId || field.id,
        fieldName: field.fieldName,
        displayLabel: field.displayLabel || field.fieldName,
        fieldCategory: field.fieldCategory || 'Other',
        fieldOrder: field.fieldOrder || 999,
        isCoreField: field.isCoreField || coreFields.includes(field.fieldName),
        isCustomField: field.isCustomField || !coreFields.includes(field.fieldName),
      }));
      
      res.json({ fields: enabledFields });
    } catch (error: any) {
      console.error("Error fetching field visibility for vertical:", error);
      res.status(500).json({ 
        error: "Failed to fetch field visibility: " + error.message 
      });
    }
  });

  // Get all field visibility settings
  app.get("/api/admin/field-visibility", requireAdmin, async (req: Request, res: Response) => {
    try {
      const fields = await db.query.fieldVisibility.findMany({
        orderBy: [asc(fieldVisibility.fieldCategory), asc(fieldVisibility.fieldOrder)],
      });

      res.json({ fields });
    } catch (error: any) {
      console.error("Error fetching field visibility:", error);
      res.status(500).json({ 
        error: "Failed to fetch field visibility: " + error.message 
      });
    }
  });

  // Update a specific field's visibility settings
  app.put("/api/admin/field-visibility/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const [updatedField] = await db.update(fieldVisibility)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(fieldVisibility.id, id))
        .returning();

      if (!updatedField) {
        return res.status(404).json({ error: "Field not found" });
      }

      res.json({ field: updatedField });
    } catch (error: any) {
      console.error("Error updating field visibility:", error);
      res.status(500).json({ 
        error: "Failed to update field visibility: " + error.message 
      });
    }
  });

  // Bulk update multiple fields' visibility settings
  app.post("/api/admin/field-visibility/bulk", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { updates } = req.body; // Array of { id, ...updates }

      if (!Array.isArray(updates)) {
        return res.status(400).json({ error: "Updates must be an array" });
      }

      const updatedFields = [];
      for (const update of updates) {
        const { id, ...fieldUpdates } = update;
        const [updatedField] = await db.update(fieldVisibility)
          .set({
            ...fieldUpdates,
            updatedAt: new Date(),
          })
          .where(eq(fieldVisibility.id, id))
          .returning();
        
        if (updatedField) {
          updatedFields.push(updatedField);
        }
      }

      res.json({ fields: updatedFields, count: updatedFields.length });
    } catch (error: any) {
      console.error("Error bulk updating field visibility:", error);
      res.status(500).json({ 
        error: "Failed to bulk update field visibility: " + error.message 
      });
    }
  });

  // Update field position (for drag-and-drop reordering)
  app.patch("/api/admin/field-visibility/:id/position", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { fieldCategory, fieldOrder } = req.body;

      // Update the field's category and/or order
      const [updatedField] = await db.update(fieldVisibility)
        .set({
          fieldCategory,
          fieldOrder,
          updatedAt: new Date(),
        })
        .where(eq(fieldVisibility.id, id))
        .returning();

      if (!updatedField) {
        return res.status(404).json({ error: "Field not found" });
      }

      res.json({ field: updatedField });
    } catch (error: any) {
      console.error("Error updating field position:", error);
      res.status(500).json({ 
        error: "Failed to update field position: " + error.message 
      });
    }
  });

  // Rename category - updates all fields in that category
  app.patch("/api/admin/field-visibility/category/rename", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { oldName, newName } = req.body;

      if (!oldName || !newName) {
        return res.status(400).json({ error: "Both oldName and newName are required" });
      }

      if (oldName === newName) {
        return res.status(400).json({ error: "New name must be different from old name" });
      }

      // Update all fields with the old category name to the new category name
      const updatedFields = await db.update(fieldVisibility)
        .set({
          fieldCategory: newName,
          updatedAt: new Date(),
        })
        .where(eq(fieldVisibility.fieldCategory, oldName))
        .returning();

      if (updatedFields.length === 0) {
        return res.status(404).json({ error: "No fields found with that category name" });
      }

      res.json({ 
        success: true, 
        message: `Renamed category "${oldName}" to "${newName}"`,
        updatedCount: updatedFields.length,
        fields: updatedFields
      });
    } catch (error: any) {
      console.error("Error renaming category:", error);
      res.status(500).json({ 
        error: "Failed to rename category: " + error.message 
      });
    }
  });

  // Sync all vehicle table fields into field_visibility table
  app.post("/api/admin/field-visibility/sync", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Define all vehicle fields with metadata
      const vehicleFieldDefinitions = [
        // System fields (not configurable)
        { fieldName: 'id', displayLabel: 'Vehicle ID', category: 'System', exclude: true },
        { fieldName: 'dealer_id', displayLabel: 'Dealer ID', category: 'System', exclude: true },
        { fieldName: 'status', displayLabel: 'Status', category: 'System', exclude: true },
        { fieldName: 'sold_date', displayLabel: 'Sold Date', category: 'System', exclude: true },
        { fieldName: 'created_at', displayLabel: 'Created At', category: 'System', exclude: true },
        { fieldName: 'updated_at', displayLabel: 'Updated At', category: 'System', exclude: true },
        { fieldName: 'views', displayLabel: 'View Count', category: 'System', exclude: true },
        { fieldName: 'saves', displayLabel: 'Save Count', category: 'System', exclude: true },
        { fieldName: 'search_vector', displayLabel: 'Search Vector', category: 'System', exclude: true },
        
        // Basic Information
        { fieldName: 'vertical', displayLabel: 'Vertical', category: 'Basic Information', order: 1 },
        { fieldName: 'title', displayLabel: 'Title', category: 'Basic Information', order: 2 },
        { fieldName: 'type', displayLabel: 'Type', category: 'Basic Information', order: 3 },
        { fieldName: 'stock_number', displayLabel: 'Stock Number', category: 'Basic Information', order: 4 },
        { fieldName: 'condition', displayLabel: 'Condition', category: 'Basic Information', order: 5 },
        { fieldName: 'year', displayLabel: 'Year', category: 'Basic Information', order: 6 },
        { fieldName: 'make', displayLabel: 'Make', category: 'Basic Information', order: 7 },
        { fieldName: 'model', displayLabel: 'Model', category: 'Basic Information', order: 8 },
        { fieldName: 'floorplan', displayLabel: 'Floorplan', category: 'Basic Information', order: 9 },
        { fieldName: 'trim', displayLabel: 'Trim', category: 'Basic Information', order: 10 },
        { fieldName: 'mileage', displayLabel: 'Mileage', category: 'Basic Information', order: 11 },
        
        // Normalized Foreign Keys (excluded - not in column mapping, created via normalization)
        { fieldName: 'rv_type_id', displayLabel: 'RV Type (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'rv_make_id', displayLabel: 'RV Make (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'rv_model_id', displayLabel: 'RV Model (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'rv_floorplan_id', displayLabel: 'RV Floorplan (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'boat_type_id', displayLabel: 'Boat Type (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'boat_make_id', displayLabel: 'Boat Make (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'boat_model_id', displayLabel: 'Boat Model (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'cycle_type_id', displayLabel: 'Cycle Type (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'cycle_make_id', displayLabel: 'Cycle Make (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'cycle_model_id', displayLabel: 'Cycle Model (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'atv_type_id', displayLabel: 'ATV Type (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'atv_make_id', displayLabel: 'ATV Make (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'atv_model_id', displayLabel: 'ATV Model (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'auto_type_id', displayLabel: 'Auto Type (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'auto_make_id', displayLabel: 'Auto Make (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'auto_model_id', displayLabel: 'Auto Model (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'snowmobile_type_id', displayLabel: 'Snowmobile Type (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'snowmobile_make_id', displayLabel: 'Snowmobile Make (Normalized)', category: 'Internal Fields', exclude: true },
        { fieldName: 'snowmobile_model_id', displayLabel: 'Snowmobile Model (Normalized)', category: 'Internal Fields', exclude: true },
        
        // Pricing
        { fieldName: 'price', displayLabel: 'Price', category: 'Pricing', order: 1 },
        { fieldName: 'retail_price', displayLabel: 'Retail Price', category: 'Pricing', order: 2 },
        { fieldName: 'advertised_price', displayLabel: 'Advertised Price', category: 'Pricing', order: 3 },
        { fieldName: 'invoice_price', displayLabel: 'Invoice Price', category: 'Pricing', order: 4 },
        { fieldName: 'msrp', displayLabel: 'MSRP', category: 'Pricing', order: 5 },
        { fieldName: 'sticker_price', displayLabel: 'Sticker Price', category: 'Pricing', order: 6 },
        
        // Identification
        { fieldName: 'vin', displayLabel: 'VIN', category: 'Identification', order: 1 },
        { fieldName: 'model_code', displayLabel: 'Model Code', category: 'Identification', order: 2 },
        
        // Dimensions
        { fieldName: 'length', displayLabel: 'Length', category: 'Dimensions', order: 1 },
        { fieldName: 'width', displayLabel: 'Width', category: 'Dimensions', order: 2 },
        { fieldName: 'interior_height', displayLabel: 'Interior Height', category: 'Dimensions', order: 3 },
        { fieldName: 'exterior_height', displayLabel: 'Exterior Height', category: 'Dimensions', order: 4 },
        { fieldName: 'seat_height', displayLabel: 'Seat Height', category: 'Dimensions', order: 5 },
        { fieldName: 'ground_clearance', displayLabel: 'Ground Clearance', category: 'Dimensions', order: 6 },
        { fieldName: 'wheelbase', displayLabel: 'Wheelbase', category: 'Dimensions', order: 7 },
        { fieldName: 'weight', displayLabel: 'Weight', category: 'Dimensions', order: 8 },
        
        // Capacity & Interior
        { fieldName: 'sleeps', displayLabel: 'Sleeps', category: 'Capacity & Interior', order: 1 },
        { fieldName: 'doors', displayLabel: 'Doors', category: 'Capacity & Interior', order: 2 },
        
        // Engine & Drivetrain
        { fieldName: 'engine', displayLabel: 'Engine', category: 'Engine & Drivetrain', order: 1 },
        { fieldName: 'engine_type', displayLabel: 'Engine Type', category: 'Engine & Drivetrain', order: 2 },
        { fieldName: 'engine_description', displayLabel: 'Engine Description', category: 'Engine & Drivetrain', order: 3 },
        { fieldName: 'engine_cc', displayLabel: 'Engine CC', category: 'Engine & Drivetrain', order: 4 },
        { fieldName: 'horsepower', displayLabel: 'Horsepower', category: 'Engine & Drivetrain', order: 5 },
        { fieldName: 'transmission', displayLabel: 'Transmission', category: 'Engine & Drivetrain', order: 6 },
        { fieldName: 'drive_train', displayLabel: 'Drive Train', category: 'Engine & Drivetrain', order: 7 },
        { fieldName: 'drive', displayLabel: 'Drive', category: 'Engine & Drivetrain', order: 8 },
        { fieldName: 'starter', displayLabel: 'Starter', category: 'Engine & Drivetrain', order: 9 },
        { fieldName: 'fuel_type', displayLabel: 'Fuel Type', category: 'Engine & Drivetrain', order: 10 },
        { fieldName: 'mpg_city', displayLabel: 'MPG City', category: 'Engine & Drivetrain', order: 11 },
        { fieldName: 'mpg_highway', displayLabel: 'MPG Highway', category: 'Engine & Drivetrain', order: 12 },
        
        // Colors
        { fieldName: 'interior_color', displayLabel: 'Interior Color', category: 'Colors', order: 1 },
        { fieldName: 'exterior_color', displayLabel: 'Exterior Color', category: 'Colors', order: 2 },
        
        // Features
        { fieldName: 'description', displayLabel: 'Description', category: 'Features', order: 1 },
        { fieldName: 'features', displayLabel: 'Features', category: 'Features', order: 2 },
        { fieldName: 'standard_features', displayLabel: 'Standard Features', category: 'Features', order: 3 },
        { fieldName: 'optional_features', displayLabel: 'Optional Features', category: 'Features', order: 4 },
        
        // Media & Marketing
        { fieldName: 'image_urls', displayLabel: 'Image URLs', category: 'Media & Marketing', order: 1 },
        { fieldName: 'video_link', displayLabel: 'Video Link', category: 'Media & Marketing', order: 2 },
        { fieldName: 'video_embed_code', displayLabel: 'Video Embed Code', category: 'Media & Marketing', order: 3 },
        { fieldName: 'inventory_url', displayLabel: 'Inventory URL', category: 'Media & Marketing', order: 4 },
        
        // Special Attributes
        { fieldName: 'oem_certified', displayLabel: 'OEM Certified', category: 'Special Attributes', order: 1 },
        { fieldName: 'carfax_highlights', displayLabel: 'CARFAX Highlights', category: 'Special Attributes', order: 2 },
        
        // Location & Dealer
        { fieldName: 'location', displayLabel: 'Location', category: 'Location & Dealer', order: 1 },
        { fieldName: 'inventory_since', displayLabel: 'Inventory Since', category: 'Location & Dealer', order: 2 },
        
        // Marketing Flags
        { fieldName: 'featured', displayLabel: 'Featured', category: 'Marketing Flags', order: 1 },
        { fieldName: 'home_delivery', displayLabel: 'Home Delivery', category: 'Marketing Flags', order: 2 },
      ];

      // Get existing fields
      const existingFields = await db.query.fieldVisibility.findMany();
      const existingFieldNames = new Set(existingFields.map(f => f.fieldName));

      // Get list of excluded field names
      const excludedFieldNames = vehicleFieldDefinitions
        .filter(f => f.exclude)
        .map(f => f.fieldName);

      // Delete excluded fields from database
      let deletedCount = 0;
      for (const excludedFieldName of excludedFieldNames) {
        if (existingFieldNames.has(excludedFieldName)) {
          await db.delete(fieldVisibility)
            .where(eq(fieldVisibility.fieldName, excludedFieldName));
          deletedCount++;
        }
      }

      // Insert missing core fields
      let addedCount = 0;
      for (const fieldDef of vehicleFieldDefinitions) {
        // Skip excluded fields
        if (fieldDef.exclude) continue;
        
        // Skip if already exists
        if (existingFieldNames.has(fieldDef.fieldName)) continue;

        await db.insert(fieldVisibility).values({
          fieldName: fieldDef.fieldName,
          displayLabel: fieldDef.displayLabel,
          fieldCategory: fieldDef.category,
          fieldOrder: fieldDef.order || 0,
          description: null,
          enabledForRv: true,
          enabledForBoat: true,
          enabledForCycle: true,
          enabledForAtv: true,
          enabledForAuto: true,
          enabledForSnowmobile: true,
          isCustomField: false,
          isCoreField: true,
        });
        
        addedCount++;
      }

      // Get all core field names (including excluded system fields)
      const allCoreFieldNames = new Set(vehicleFieldDefinitions.map(f => f.fieldName));
      
      // Delete orphaned core fields (fields in DB but not in definition)
      let orphanedCount = 0;
      for (const existingField of existingFields) {
        if (existingField.isCoreField && !allCoreFieldNames.has(existingField.fieldName)) {
          await db.delete(fieldVisibility)
            .where(eq(fieldVisibility.id, existingField.id));
          orphanedCount++;
        }
      }
      
      // Get all extended attributes from attribute_definitions
      const extendedAttributes = await db.query.attributeDefinitions.findMany();
      
      // Add extended attributes to field_visibility
      let extendedAddedCount = 0;
      let skippedDuplicates = 0;
      for (const attr of extendedAttributes) {
        // Skip if conflicts with core field name (case-insensitive)
        const conflictsWithCore = Array.from(allCoreFieldNames).some(
          coreName => coreName.toLowerCase() === attr.name.toLowerCase()
        );
        if (conflictsWithCore) {
          skippedDuplicates++;
          continue;
        }
        
        // Skip if already exists in field_visibility
        if (existingFieldNames.has(attr.name)) continue;

        await db.insert(fieldVisibility).values({
          fieldName: attr.name,
          displayLabel: attr.label || attr.name,
          fieldCategory: 'Other',
          fieldOrder: 0,
          description: attr.description,
          enabledForRv: true,
          enabledForBoat: true,
          enabledForCycle: true,
          enabledForAtv: true,
          enabledForAuto: true,
          enabledForSnowmobile: true,
          isCustomField: true,
          isCoreField: false,
        });
        
        extendedAddedCount++;
      }

      const totalAdded = addedCount + extendedAddedCount;
      const finalCount = await db.select({ count: sql<number>`count(*)` })
        .from(fieldVisibility);

      // Update sync timestamp
      await db
        .insert(fieldVisibilitySyncMetadata)
        .values({ id: 1, lastSyncedAt: new Date() })
        .onConflictDoUpdate({
          target: fieldVisibilitySyncMetadata.id,
          set: { lastSyncedAt: new Date() }
        });

      const syncMeta = await db.query.fieldVisibilitySyncMetadata.findFirst();

      // Refresh stats cache in background after sync (don't await)
      console.log("Triggering stats cache refresh after sync...");
      calculateFieldVisibilityStats().then(stats => {
        return db.insert(statsCache).values({
          cacheKey: 'field_visibility_stats',
          data: stats as any
        }).onConflictDoUpdate({
          target: statsCache.cacheKey,
          set: {
            data: stats as any,
            updatedAt: new Date()
          }
        });
      }).then(() => {
        console.log("Stats cache refreshed successfully after sync");
      }).catch(error => {
        console.error("Error refreshing stats cache after sync:", error);
      });

      res.json({ 
        message: `Sync complete. Added ${addedCount} core fields, ${extendedAddedCount} extended attributes, removed ${deletedCount} excluded + ${orphanedCount} orphaned fields (${skippedDuplicates} duplicates skipped). Stats cache is being refreshed in the background.`,
        totalFields: finalCount[0].count,
        addedCoreFields: addedCount,
        addedExtendedAttributes: extendedAddedCount,
        deletedCount,
        orphanedCount,
        skippedDuplicates,
        existingCount: existingFields.length,
        lastSyncedAt: syncMeta?.lastSyncedAt
      });
    } catch (error: any) {
      console.error("Error syncing field visibility:", error);
      res.status(500).json({ 
        error: "Failed to sync field visibility: " + error.message 
      });
    }
  });

  // Reorganize all fields into 66 standardized categories based on field names
  app.post("/api/admin/field-visibility/reorganize", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Get all fields
      const allFields = await db.query.fieldVisibility.findMany();
      let updatedCount = 0;
      
      // Helper function to categorize field based on its name
      const categorizeField = (fieldName: string): string => {
        const lower = fieldName.toLowerCase();
        
        // Universal Categories (11)
        if (lower.match(/^(id|vin|stock|year|make|model|trim|condition|status|type|class|category|price|msrp|sale|discount|dealer|location|city|state|zip|country|lat|lon|latitude|longitude|video|photo|image|listing|featured|special)/)) {
          return 'General Information';
        }
        if (lower.match(/(engine|motor|cylinder|displacement|horsepower|hp|torque|fuel_type|propulsion|power)/)) {
          return 'Engine / Powertrain / Performance';
        }
        if (lower.match(/(transmission|drivetrain|drive|axle|differential|4wd|awd|fwd|rwd|chassis|suspension|frame)/)) {
          return 'Drivetrain / Transmission / Chassis / Suspension';
        }
        if (lower.match(/(length|width|height|weight|capacity|tank|cargo|payload|towing|gvwr|gcwr|sleeps|seats|passengers)/)) {
          return 'Dimensions & Capacities / Weight';
        }
        if (lower.match(/(electrical|battery|voltage|lighting|headlight|taillight|fog|led|control|steering|throttle)/)) {
          return 'Electrical & Lighting / Controls';
        }
        if (lower.match(/(comfort|ergonomic|seat|ride|handlebar|grip|windshield)/)) {
          return 'Comfort & Ergonomics / Convenience';
        }
        if (lower.match(/(safety|security|alarm|abs|airbag|stability|traction|emergency|fire|smoke|detector|lock)/)) {
          return 'Safety & Security / Protection';
        }
        if (lower.match(/(gps|navigation|infotainment|stereo|audio|bluetooth|usb|tech|display|screen|gauge|instrument|speedometer|tachometer)/)) {
          return 'Technology & Infotainment / Instrumentation';
        }
        if (lower.match(/(package|option|feature|color|paint|accessory|upgrade|trim_level)/)) {
          return 'Packages & Options';
        }
        if (lower.match(/(warranty|compliance|emission|certification|maintenance|service)/)) {
          return 'Warranty & Compliance / Maintenance';
        }
        if (lower.match(/(dealer|seller|contact|phone|email|website|hours|marketing|promotion|description|comments|notes)/)) {
          return 'Dealer / Marketing Data';
        }
        
        // RV-Specific (8)
        if (lower.match(/(hvac|heater|ac|air_conditioner|furnace|insulation|ventilation|climate)/)) {
          return 'HVAC & Insulation';
        }
        if (lower.match(/(kitchen|stove|oven|refrigerator|fridge|microwave|sink|cabinet|counter)/)) {
          return 'Kitchen & Appliances';
        }
        if (lower.match(/(bathroom|toilet|shower|tub|vanity|plumbing|water_heater|holding_tank)/)) {
          return 'Bathroom & Plumbing';
        }
        if (lower.match(/(bedroom|bed|mattress|bunk|sleep)/)) {
          return 'Bedroom & Comfort';
        }
        if (lower.match(/(interior|floor|ceiling|wall|window|door|sofa|dinette|table|storage|closet|cabinet)/)) {
          return 'Interior Features';
        }
        if (lower.match(/(exterior|siding|roof|awning|slide|slideout|hitch|jack|stabilizer|step|ladder)/)) {
          return 'Exterior & Construction';
        }
        if (lower.match(/(tow|hitch|ball|fifth_wheel|gooseneck|brake_controller)/)) {
          return 'Towing & Handling';
        }
        if (lower.match(/(fresh_water|gray_water|black_water|propane|generator|solar|inverter)/)) {
          return 'Dimensions & Capacities (Detailed)';
        }
        
        // Auto-Specific (6)
        if (lower.match(/(body|exterior_color|paint|grille|bumper|mirror|spoiler|sunroof|convertible)/)) {
          return 'Exterior Features';
        }
        if (lower.match(/(upholstery|leather|cloth|dashboard|console|cuphold)/)) {
          return 'Interior Features';
        }
        if (lower.match(/(wheel|tire|rim|tpms)/)) {
          return 'Wheels & Tires';
        }
        if (lower.match(/(mpg|fuel_economy|emission|hybrid|electric|ev|range)/)) {
          return 'Fuel Economy & Emissions';
        }
        if (lower.match(/(adaptive_cruise|lane|blind_spot|collision|parking|camera|sensor)/)) {
          return 'Safety & Driver Assistance';
        }
        if (lower.match(/(carplay|android_auto|wifi|hotspot|usb|charging)/)) {
          return 'Infotainment & Connectivity';
        }
        
        // Boat & PWC-Specific (10)
        if (lower.match(/(hull|beam|draft|construction|material|fiberglass|aluminum)/)) {
          return 'Hull & Construction';
        }
        if (lower.match(/(deck|cockpit|seating|console|hardtop|bimini|canvas)/)) {
          return 'Deck & Cockpit Features';
        }
        if (lower.match(/(cabin|berth|galley|head|salon)/)) {
          return 'Cabin & Interior';
        }
        if (lower.match(/(outboard|inboard|stern|jet|propeller|shaft)/)) {
          return 'Engine & Propulsion';
        }
        if (lower.match(/(fuel_capacity|range|cruise_speed|max_speed)/)) {
          return 'Fuel & Performance';
        }
        if (lower.match(/(bilge|pump|switch|panel|shore_power)/)) {
          return 'Electrical & Controls';
        }
        if (lower.match(/(chartplotter|fishfinder|radar|vhf|radio|compass|autopilot)/)) {
          return 'Navigation & Electronics';
        }
        if (lower.match(/(freshwater|holding|livewell|washdown)/)) {
          return 'Plumbing & Water Systems';
        }
        if (lower.match(/(trailer|hitch|winch|tongue)/)) {
          return 'Trailer & Transport';
        }
        if (lower.match(/(lifejacket|extinguisher|flare|anchor|line|fender)/)) {
          return 'Safety & Equipment';
        }
        
        // Cycle-Specific (9)
        if (lower.match(/(cc|stroke|valve|carb|injection|rpm)/)) {
          return 'Engine & Performance';
        }
        if (lower.match(/(gear|clutch|chain|sprocket|belt)/)) {
          return 'Transmission & Drivetrain';
        }
        if (lower.match(/(fork|shock|swing|travel)/)) {
          return 'Chassis & Suspension';
        }
        if (lower.match(/(brake|disc|caliper|abs|rim|spoke)/)) {
          return 'Brakes & Wheels';
        }
        if (lower.match(/(mpg|fuel_consumption|tank_capacity)/)) {
          return 'Fuel & Efficiency';
        }
        if (lower.match(/(seat_height|handlebar|footpeg|windscreen)/)) {
          return 'Comfort & Ergonomics';
        }
        if (lower.match(/(headlight|tail|turn_signal|led|bulb)/)) {
          return 'Electrical & Lighting';
        }
        if (lower.match(/(digital|analog|display|trip|odometer)/)) {
          return 'Technology & Instrumentation';
        }
        if (lower.match(/(helmet|guard|crash|protection|armor)/)) {
          return 'Safety & Protection';
        }
        
        // ATV & UTV-Specific (11)
        if (lower.match(/(cc|efi|carbureted|cooling)/)) {
          return 'Engine & Powertrain';
        }
        if (lower.match(/(cvt|automatic|manual|differential|locker)/)) {
          return 'Transmission & Driveline';
        }
        if (lower.match(/(suspension|shock|travel|adjustable)/)) {
          return 'Chassis & Suspension';
        }
        if (lower.match(/(tire|wheel|bead)/)) {
          return 'Wheels & Tires';
        }
        if (lower.match(/(brake|hydraulic|mechanical)/)) {
          return 'Braking System';
        }
        if (lower.match(/(power_steering|rack|pinion)/)) {
          return 'Steering & Handling';
        }
        if (lower.match(/(cargo|bed|dump|rack|winch|tow)/)) {
          return 'Cargo & Towing';
        }
        if (lower.match(/(light|headlight|taillight)/)) {
          return 'Electrical & Lighting';
        }
        if (lower.match(/(seat|handlebar|footrest|grip)/)) {
          return 'Comfort & Ergonomics';
        }
        if (lower.match(/(gauge|meter|indicator|display)/)) {
          return 'Technology & Displays';
        }
        if (lower.match(/(guard|bumper|protection|net|flag)/)) {
          return 'Safety & Protection';
        }
        
        // Snowmobile-Specific (11)
        if (lower.match(/(stroke|cc|turbo|supercharger)/)) {
          return 'Engine & Performance';
        }
        if (lower.match(/(track|length|width|lug|stud)/)) {
          return 'Drive System & Track';
        }
        if (lower.match(/(front_suspension|rear_suspension|ski)/)) {
          return 'Chassis & Suspension';
        }
        if (lower.match(/(dimension|height|width)/)) {
          return 'Dimensions & Weight';
        }
        if (lower.match(/(fuel_tank|consumption)/)) {
          return 'Fuel & Range';
        }
        if (lower.match(/(steering|handlebar)/)) {
          return 'Steering & Handling';
        }
        if (lower.match(/(brake)/)) {
          return 'Brakes';
        }
        if (lower.match(/(electric_start|battery|alternator)/)) {
          return 'Electrical & Lighting';
        }
        if (lower.match(/(grip|hand_warmer|thumb_warmer)/)) {
          return 'Comfort & Controls';
        }
        if (lower.match(/(speedometer|tachometer|digital)/)) {
          return 'Technology & Instrumentation';
        }
        if (lower.match(/(guard|bumper)/)) {
          return 'Safety & Protection';
        }
        
        // Default to Other if no match
        return 'Other';
      };
      
      // Update each field
      for (const field of allFields) {
        const newCategory = categorizeField(field.fieldName);
        if (newCategory !== field.fieldCategory) {
          await db.update(fieldVisibility)
            .set({ fieldCategory: newCategory })
            .where(eq(fieldVisibility.id, field.id));
          updatedCount++;
        }
      }
      
      // Invalidate stats cache after reorganization
      await db.delete(statsCache).where(eq(statsCache.cacheKey, 'field_visibility_stats'));
      
      res.json({
        message: `Successfully categorized ${allFields.length} fields into 66 standardized categories. ${updatedCount} fields were recategorized.`,
        totalFields: allFields.length,
        updatedCount,
        note: 'Click "Refresh Stats" to recalculate statistics with new categories'
      });
      
    } catch (error: any) {
      console.error("Error reorganizing field categories:", error);
      res.status(500).json({
        error: "Failed to reorganize categories: " + error.message
      });
    }
  });

  // Get last sync timestamp
  app.get("/api/admin/field-visibility/last-sync", requireAdmin, async (req: Request, res: Response) => {
    try {
      const syncMeta = await db.query.fieldVisibilitySyncMetadata.findFirst();
      res.json({ lastSyncedAt: syncMeta?.lastSyncedAt || null });
    } catch (error: any) {
      console.error("Error fetching last sync timestamp:", error);
      res.status(500).json({ 
        error: "Failed to fetch last sync timestamp: " + error.message 
      });
    }
  });

  // Helper function to calculate field visibility stats
  async function calculateFieldVisibilityStats() {
    // Get vehicle counts per vertical (only active inventory)
    const verticalCounts = await db
      .select({
        vertical: vehicles.vertical,
        count: sql<number>`COUNT(*)::int`
      })
      .from(vehicles)
      .where(or(
        eq(vehicles.status, 'In Stock'),
        isNull(vehicles.status)
      ))
      .groupBy(vehicles.vertical);

    const counts: Record<string, number> = {};
    verticalCounts.forEach(row => {
      if (row.vertical) {
        counts[row.vertical] = row.count;
      }
    });

    // Get field completion stats
    // For each field, count how many vehicles in each vertical have that field populated
    const fieldStats: Record<string, Record<string, { count: number; percentage: number }>> = {};
    
    const fields = await db.query.fieldVisibility.findMany();
    
    for (const field of fields) {
      fieldStats[field.id] = {};
      
      // Check each vertical
      const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
      
      for (const vertical of verticals) {
        const totalVehicles = counts[vertical] || 0;
        
        if (totalVehicles === 0) {
          fieldStats[field.id][vertical] = { count: 0, percentage: 0 };
          continue;
        }
        
        try {
          let count = 0;
          
          // Custom fields are stored in vehicle_extended_attributes table
          if (field.isCustomField) {
            // Query vehicle_extended_attributes table for custom fields
            // Join with attribute_definitions to match by attribute name
            const result = await db
              .select({ count: sql<number>`COUNT(DISTINCT ${vehicleExtendedAttributes.vehicleId})::int` })
              .from(vehicleExtendedAttributes)
              .innerJoin(vehicles, eq(vehicleExtendedAttributes.vehicleId, vehicles.id))
              .innerJoin(attributeDefinitions, eq(vehicleExtendedAttributes.attributeId, attributeDefinitions.id))
              .where(and(
                eq(vehicles.vertical, vertical),
                or(
                  eq(vehicles.status, 'In Stock'),
                  isNull(vehicles.status)
                ),
                eq(attributeDefinitions.name, field.fieldName),
                isNotNull(vehicleExtendedAttributes.value),
                sql`COALESCE(${vehicleExtendedAttributes.value}, '') != ''`
              ));
            count = result[0]?.count || 0;
          } else {
            // Core fields are columns in vehicles table
            // Properly quote field names to handle special characters
            const quotedFieldName = `"${field.fieldName.replace(/"/g, '""')}"`;
            const result = await db
              .select({ count: sql<number>`COUNT(*)::int` })
              .from(vehicles)
              .where(and(
                eq(vehicles.vertical, vertical),
                or(
                  eq(vehicles.status, 'In Stock'),
                  isNull(vehicles.status)
                ),
                sql.raw(`${quotedFieldName} IS NOT NULL AND COALESCE(${quotedFieldName}::text, '') != ''`)
              ));
            count = result[0]?.count || 0;
          }
          
          const percentage = totalVehicles > 0 ? Math.round((count / totalVehicles) * 100) : 0;
          fieldStats[field.id][vertical] = { count, percentage };
        } catch (error: any) {
          // Field doesn't exist in vehicles table or other SQL error - mark as 0
          if (error.code === '42703' || error.code === '42601') { // Column does not exist or syntax error
            fieldStats[field.id][vertical] = { count: 0, percentage: 0 };
          } else {
            throw error; // Re-throw other errors
          }
        }
      }
    }

    return { 
      verticalCounts: counts,
      fieldStats
    };
  }

  // Get field visibility statistics (from cache for instant loads)
  app.get("/api/admin/field-visibility/stats", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Check cache first
      const cached = await db.query.statsCache.findFirst({
        where: eq(statsCache.cacheKey, 'field_visibility_stats')
      });

      if (cached) {
        // Return cached data
        res.json(cached.data);
      } else {
        // No cache - calculate and cache stats
        const stats = await calculateFieldVisibilityStats();
        
        // Save to cache
        await db.insert(statsCache).values({
          cacheKey: 'field_visibility_stats',
          data: stats as any
        }).onConflictDoUpdate({
          target: statsCache.cacheKey,
          set: {
            data: stats as any,
            updatedAt: new Date()
          }
        });
        
        res.json(stats);
      }
    } catch (error: any) {
      console.error("Error fetching field visibility stats:", error);
      res.status(500).json({ 
        error: "Failed to fetch field visibility stats: " + error.message 
      });
    }
  });

  // Refresh field visibility stats cache (expensive operation)
  app.post("/api/admin/field-visibility/stats/refresh", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("Refreshing field visibility stats cache...");
      
      // Calculate fresh stats (this takes 50-60 seconds)
      const stats = await calculateFieldVisibilityStats();
      
      // Update cache
      await db.insert(statsCache).values({
        cacheKey: 'field_visibility_stats',
        data: stats as any
      }).onConflictDoUpdate({
        target: statsCache.cacheKey,
        set: {
          data: stats as any,
          updatedAt: new Date()
        }
      });
      
      console.log("Field visibility stats cache refreshed successfully");
      
      res.json({ 
        message: "Stats cache refreshed successfully",
        stats
      });
    } catch (error: any) {
      console.error("Error refreshing field visibility stats:", error);
      res.status(500).json({ 
        error: "Failed to refresh stats cache: " + error.message 
      });
    }
  });

  // ============================================================================
  // SCRAPER INVENTORY MANAGEMENT ROUTES
  // ============================================================================

  // Get inventory from scraper API
  app.get("/api/admin/scraper/inventory", requireAdmin, async (req: Request, res: Response) => {
    try {
      const dealer = req.query.dealer as string | undefined;
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;

      const data = await fetchScraperInventory(dealer, limit, offset);
      
      res.json(data);
    } catch (error: any) {
      console.error("Error fetching scraper inventory:", error);
      
      // Enhanced error response with diagnostics
      const errorResponse: any = {
        error: error.message,
        type: error.isTimeout ? 'timeout' : 'api_error'
      };
      
      if (error.endpoint) errorResponse.endpoint = error.endpoint;
      if (error.statusCode) errorResponse.statusCode = error.statusCode;
      if (error.statusText) errorResponse.statusText = error.statusText;
      if (error.retryAttempt) errorResponse.retriesAttempted = error.retryAttempt;
      if (error.responseBody) errorResponse.details = error.responseBody.substring(0, 200);
      
      res.status(500).json(errorResponse);
    }
  });

  // Get unique dealer names from scraper API and database
  app.get("/api/admin/scraper/dealers", requireAdmin, async (req: Request, res: Response) => {
    try {
      const dealerNamesSet = new Set<string>();
      
      // Try to fetch from scraper API
      const apiDealerNames = await getScraperDealerNames();
      console.log('[SCRAPER DEALERS] API dealer names:', apiDealerNames.length);
      apiDealerNames.forEach(name => dealerNamesSet.add(name));
      
      // Also fetch from database (vehicles that were already scraped)
      const dbVehicles = await db
        .selectDistinct({ scraperName: vehicles.scraperName })
        .from(vehicles)
        .where(and(
          isNotNull(vehicles.scraperName),
          ne(vehicles.scraperName, '')
        ));
      
      console.log('[SCRAPER DEALERS] DB unique scraper names:', dbVehicles.length);
      dbVehicles.forEach(v => {
        if (v.scraperName) {
          dealerNamesSet.add(v.scraperName);
        }
      });
      
      const dealerNames = Array.from(dealerNamesSet).sort();
      console.log('[SCRAPER DEALERS] Total unique dealer names:', dealerNames.length, dealerNames);
      res.json({ dealers: dealerNames });
    } catch (error: any) {
      console.error("Error fetching scraper dealers:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get all dealer mappings
  app.get("/api/admin/scraper/dealer-mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const mappings = await db
        .select({
          id: scraperDealerMappings.id,
          scraperDealerName: scraperDealerMappings.scraperDealerName,
          dealerId: scraperDealerMappings.dealerId,
          dealerName: dealers.name,
          isActive: scraperDealerMappings.isActive,
          notes: scraperDealerMappings.notes,
          lastImportAt: scraperDealerMappings.lastImportAt,
          newRecordsCount: scraperDealerMappings.newRecordsCount,
          recordsMarkedSoldCount: scraperDealerMappings.recordsMarkedSoldCount,
          totalRecordsMapped: scraperDealerMappings.totalRecordsMapped,
          createdAt: scraperDealerMappings.createdAt,
          updatedAt: scraperDealerMappings.updatedAt,
        })
        .from(scraperDealerMappings)
        .leftJoin(dealers, eq(scraperDealerMappings.dealerId, dealers.id))
        .orderBy(asc(scraperDealerMappings.scraperDealerName));

      res.json({ mappings });
    } catch (error: any) {
      console.error("Error fetching dealer mappings:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Create dealer mapping
  app.post("/api/admin/scraper/dealer-mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertScraperDealerMappingSchema.parse(req.body);
      
      const [mapping] = await db
        .insert(scraperDealerMappings)
        .values({
          ...validatedData,
          updatedAt: new Date(),
        })
        .returning();

      res.json({ mapping });
    } catch (error: any) {
      console.error("Error creating dealer mapping:", error);
      if (error.name === 'ZodError') {
        res.status(400).json({ error: "Invalid input data", details: error.errors });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  });

  // Update dealer mapping
  app.put("/api/admin/scraper/dealer-mappings/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updateData = insertScraperDealerMappingSchema.partial().parse(req.body);
      
      const [mapping] = await db
        .update(scraperDealerMappings)
        .set({
          ...updateData,
          updatedAt: new Date(),
        })
        .where(eq(scraperDealerMappings.id, id))
        .returning();

      if (!mapping) {
        return res.status(404).json({ error: "Dealer mapping not found" });
      }

      res.json({ mapping });
    } catch (error: any) {
      console.error("Error updating dealer mapping:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Delete dealer mapping
  app.delete("/api/admin/scraper/dealer-mappings/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // First, get the mapping to find the scraperDealerName
      const [mapping] = await db
        .select()
        .from(scraperDealerMappings)
        .where(eq(scraperDealerMappings.id, id))
        .limit(1);

      if (!mapping) {
        return res.status(404).json({ error: "Dealer mapping not found" });
      }

      // Find all vehicles that were imported using this mapping
      // These vehicles will have scraperName matching the dealer name
      const affectedVehicles = await db
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.dealerId, mapping.dealerId),
            isNotNull(vehicles.scraperName)
          )
        );

      console.log(`[DEALER MAPPING DELETE] Found ${affectedVehicles.length} vehicles to disconnect from dealer mapping "${mapping.scraperDealerName}"`);

      // Disconnect these vehicles from the dealer by setting dealerId to null
      // Mark them as "Sold" since they're no longer managed and will never be activated
      if (affectedVehicles.length > 0) {
        await db
          .update(vehicles)
          .set({ 
            dealerId: null,
            status: "Sold",
            soldDate: new Date(),
            updatedAt: new Date()
          })
          .where(
            and(
              eq(vehicles.dealerId, mapping.dealerId),
              isNotNull(vehicles.scraperName)
            )
          );
        
        console.log(`[DEALER MAPPING DELETE] Disconnected ${affectedVehicles.length} vehicles - marked as Sold (unmapped)`);
      }

      // Now delete the mapping
      await db
        .delete(scraperDealerMappings)
        .where(eq(scraperDealerMappings.id, id));

      res.json({ 
        success: true, 
        vehiclesDisconnected: affectedVehicles.length,
        message: `Dealer mapping deleted. ${affectedVehicles.length} vehicle(s) marked as unmapped.`
      });
    } catch (error: any) {
      console.error("Error deleting dealer mapping:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== Dealer Mapping Rules (Flexible Field-Based) =====
  
  // Get all dealer mapping rules
  app.get("/api/admin/scraper/mapping-rules", requireAdmin, async (req: Request, res: Response) => {
    try {
      const rules = await db
        .select({
          id: scraperDealerMappingRules.id,
          ruleName: scraperDealerMappingRules.ruleName,
          sourceField: scraperDealerMappingRules.sourceField,
          matchType: scraperDealerMappingRules.matchType,
          matchValue: scraperDealerMappingRules.matchValue,
          dealerId: scraperDealerMappingRules.dealerId,
          dealerName: dealers.name,
          priority: scraperDealerMappingRules.priority,
          isActive: scraperDealerMappingRules.isActive,
          notes: scraperDealerMappingRules.notes,
          lastAppliedAt: scraperDealerMappingRules.lastAppliedAt,
          createdAt: scraperDealerMappingRules.createdAt,
          updatedAt: scraperDealerMappingRules.updatedAt,
          vehicleCount: sql<number>`(
            SELECT COUNT(*)::int 
            FROM ${vehicles} 
            WHERE ${vehicles.dealerId} = ${scraperDealerMappingRules.dealerId}
            AND ${vehicles.scraperName} IS NOT NULL
          )`.as('vehicleCount'),
        })
        .from(scraperDealerMappingRules)
        .leftJoin(dealers, eq(scraperDealerMappingRules.dealerId, dealers.id))
        .orderBy(desc(scraperDealerMappingRules.priority), asc(scraperDealerMappingRules.ruleName));

      res.json({ rules });
    } catch (error: any) {
      console.error("Error fetching mapping rules:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Create dealer mapping rule
  app.post("/api/admin/scraper/mapping-rules", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertScraperDealerMappingRuleSchema.parse(req.body);
      
      const [rule] = await db
        .insert(scraperDealerMappingRules)
        .values(validatedData)
        .returning();

      // Invalidate dealer breakdown cache so new rule shows immediately
      dealerBreakdownCache = null;

      res.json({ rule });
    } catch (error: any) {
      console.error("Error creating mapping rule:", error);
      if (error.name === 'ZodError') {
        res.status(400).json({ error: "Invalid input data", details: error.errors });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  });

  // Update dealer mapping rule
  app.put("/api/admin/scraper/mapping-rules/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updateData = insertScraperDealerMappingRuleSchema.partial().parse(req.body);
      
      const [rule] = await db
        .update(scraperDealerMappingRules)
        .set({
          ...updateData,
          updatedAt: new Date(),
        })
        .where(eq(scraperDealerMappingRules.id, id))
        .returning();

      if (!rule) {
        return res.status(404).json({ error: "Mapping rule not found" });
      }

      // Invalidate dealer breakdown cache so updated rule shows immediately
      dealerBreakdownCache = null;

      res.json({ rule });
    } catch (error: any) {
      console.error("Error updating mapping rule:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Delete dealer mapping rule
  app.delete("/api/admin/scraper/mapping-rules/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // First, get the rule to find which dealer it maps to
      const [rule] = await db
        .select()
        .from(scraperDealerMappingRules)
        .where(eq(scraperDealerMappingRules.id, id))
        .limit(1);

      if (!rule) {
        return res.status(404).json({ error: "Mapping rule not found" });
      }

      // Find all vehicles that were imported using this rule
      // These vehicles will have scraperName set and belong to the rule's dealer
      const affectedVehicles = await db
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.dealerId, rule.dealerId),
            isNotNull(vehicles.scraperName)
          )
        );

      console.log(`[DEALER MAPPING RULE DELETE] Found ${affectedVehicles.length} vehicles to disconnect from rule "${rule.ruleName}"`);

      // Disconnect these vehicles from the dealer by setting dealerId to null
      // Mark them as "Sold" since they're no longer managed and will never be activated
      if (affectedVehicles.length > 0) {
        await db
          .update(vehicles)
          .set({ 
            dealerId: null,
            status: "Sold",
            soldDate: new Date(),
            updatedAt: new Date()
          })
          .where(
            and(
              eq(vehicles.dealerId, rule.dealerId),
              isNotNull(vehicles.scraperName)
            )
          );
        
        console.log(`[DEALER MAPPING RULE DELETE] Disconnected ${affectedVehicles.length} vehicles - marked as Sold (unmapped)`);
      }

      // Now delete the rule
      await db
        .delete(scraperDealerMappingRules)
        .where(eq(scraperDealerMappingRules.id, id));

      // Invalidate dealer breakdown cache
      dealerBreakdownCache = null;

      res.json({ 
        success: true, 
        vehiclesDisconnected: affectedVehicles.length,
        message: `Mapping rule deleted. ${affectedVehicles.length} vehicle(s) marked as unmapped.`
      });
    } catch (error: any) {
      console.error("Error deleting mapping rule:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Apply a specific dealer mapping rule
  app.post("/api/admin/scraper/mapping-rules/:id/apply", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get the specific mapping rule
      const [rule] = await db
        .select()
        .from(scraperDealerMappingRules)
        .where(eq(scraperDealerMappingRules.id, id))
        .limit(1);
      
      if (!rule) {
        return res.status(404).json({ error: "Mapping rule not found" });
      }

      if (!rule.isActive) {
        return res.status(400).json({ error: "Cannot apply inactive mapping rule" });
      }

      // Find the "Scraper Imports (Unmapped)" dealer
      const [unmappedDealer] = await db
        .select()
        .from(dealers)
        .where(eq(dealers.name, "Scraper Imports (Unmapped)"))
        .limit(1);

      if (!unmappedDealer) {
        return res.status(404).json({ error: "Unmapped dealer not found" });
      }

      // OPTIMIZED: Build a direct SQL update based on the rule's match criteria
      // This avoids loading all vehicles into memory
      let updatedCount = 0;
      let activatedCount = 0;

      // Build match condition based on rule type
      const sourceField = rule.sourceField.toLowerCase();
      const matchValue = rule.matchValue || '';
      const matchType = rule.matchType;
      
      // Only support Dealer_Name matching for now (most common case)
      if (sourceField === 'dealer_name') {
        // Find vehicles that match this rule but are NOT already assigned to this dealer
        // This uses the index on raw_api_data->>'Dealer_Name'
        let matchCondition: ReturnType<typeof sql>;
        if (matchType === 'equals') {
          matchCondition = sql`LOWER(raw_api_data->>'Dealer_Name') = LOWER(${matchValue})`;
        } else if (matchType === 'contains') {
          matchCondition = sql`LOWER(raw_api_data->>'Dealer_Name') LIKE LOWER(${'%' + matchValue + '%'})`;
        } else {
          return res.status(400).json({ error: `Unsupported match type: ${matchType}` });
        }
        
        // Count vehicles to update (for reporting)
        const countResult = await db.execute(sql`
          SELECT count(*)::int as count 
          FROM vehicles 
          WHERE scraper_name IS NOT NULL 
            AND ${matchCondition}
            AND (dealer_id IS NULL OR dealer_id != ${rule.dealerId})
        `) as { rows: Array<{ count: number }> };
        
        const vehiclesToUpdate = countResult.rows[0]?.count || 0;
        
        if (vehiclesToUpdate > 0) {
          // Perform bulk update - much faster than row-by-row
          // Update vehicles to assign dealer_id, then activate only those meeting quality criteria:
          // - Has price > 0
          // - Has images
          // - Has stock number
          // - Has vertical-specific taxonomy IDs (type and make for the given vertical)
          await db.execute(sql`
            UPDATE vehicles 
            SET 
              dealer_id = ${rule.dealerId},
              is_active = CASE 
                WHEN (dealer_id IS NULL OR dealer_id = ${unmappedDealer.id})
                  AND (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0)
                  AND image_urls IS NOT NULL AND array_length(image_urls, 1) > 0
                  AND stock_number IS NOT NULL AND stock_number != ''
                  AND (
                    (LOWER(vertical) = 'rv' AND rv_type_id IS NOT NULL AND rv_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'boat' AND boat_type_id IS NOT NULL AND boat_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'cycle' AND cycle_type_id IS NOT NULL AND cycle_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'atv' AND atv_type_id IS NOT NULL AND atv_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'auto' AND auto_type_id IS NOT NULL AND auto_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'snowmobile' AND snowmobile_type_id IS NOT NULL AND snowmobile_make_id IS NOT NULL)
                    OR LOWER(vertical) NOT IN ('rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile')
                  )
                THEN true 
                ELSE is_active 
              END,
              status = CASE 
                WHEN (dealer_id IS NULL OR dealer_id = ${unmappedDealer.id})
                  AND (COALESCE(advertised_price::numeric, 0) > 0 OR COALESCE(retail_price::numeric, 0) > 0)
                  AND image_urls IS NOT NULL AND array_length(image_urls, 1) > 0
                  AND stock_number IS NOT NULL AND stock_number != ''
                  AND (
                    (LOWER(vertical) = 'rv' AND rv_type_id IS NOT NULL AND rv_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'boat' AND boat_type_id IS NOT NULL AND boat_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'cycle' AND cycle_type_id IS NOT NULL AND cycle_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'atv' AND atv_type_id IS NOT NULL AND atv_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'auto' AND auto_type_id IS NOT NULL AND auto_make_id IS NOT NULL)
                    OR (LOWER(vertical) = 'snowmobile' AND snowmobile_type_id IS NOT NULL AND snowmobile_make_id IS NOT NULL)
                    OR LOWER(vertical) NOT IN ('rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile')
                  )
                THEN 'In Stock' 
                ELSE status 
              END,
              updated_at = NOW()
            WHERE scraper_name IS NOT NULL 
              AND ${matchCondition}
              AND (dealer_id IS NULL OR dealer_id != ${rule.dealerId})
          `);
          
          updatedCount = vehiclesToUpdate;
          
          // Count how many were activated (meet all quality criteria)
          const activatedResult = await db.execute(sql`
            SELECT count(*)::int as count 
            FROM vehicles 
            WHERE scraper_name IS NOT NULL 
              AND ${matchCondition}
              AND dealer_id = ${rule.dealerId}
              AND is_active = true
          `) as { rows: Array<{ count: number }> };
          activatedCount = activatedResult.rows[0]?.count || 0;
        }
      } else {
        return res.status(400).json({ error: `Unsupported source field: ${sourceField}. Only 'dealer_name' is currently supported.` });
      }

      // Update the rule's lastAppliedAt timestamp
      await db
        .update(scraperDealerMappingRules)
        .set({ lastAppliedAt: new Date() })
        .where(eq(scraperDealerMappingRules.id, id));

      // Update dealer mapping statistics
      try {
        // Get all unique scraper dealer names with their assigned dealer IDs
        const dealerAssignments = await db
          .select({
            scraperDealerName: sql<string>`${vehicles.rawApiData}->>'Dealer_Name'`,
            dealerId: vehicles.dealerId,
          })
          .from(vehicles)
          .where(
            sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.rawApiData}->>'Dealer_Name' IS NOT NULL`
          )
          .groupBy(sql`${vehicles.rawApiData}->>'Dealer_Name'`, vehicles.dealerId);

        // Update or insert dealer mappings
        for (const assignment of dealerAssignments) {
          if (!assignment.scraperDealerName || !assignment.dealerId) continue;

          // Count vehicles for this scraper dealer name + dealer ID combination
          const vehicleCount = await db
            .select({ count: sql<number>`count(*)` })
            .from(vehicles)
            .where(and(
              sql`${vehicles.rawApiData}->>'Dealer_Name' = ${assignment.scraperDealerName}`,
              eq(vehicles.dealerId, assignment.dealerId)
            ))
            .then(result => Number(result[0]?.count || 0));

          // Upsert dealer mapping
          await db
            .insert(scraperDealerMappings)
            .values({
              scraperDealerName: assignment.scraperDealerName,
              dealerId: assignment.dealerId,
              isActive: true,
              totalRecordsMapped: vehicleCount,
              lastImportAt: new Date(),
            })
            .onConflictDoUpdate({
              target: scraperDealerMappings.scraperDealerName,
              set: {
                dealerId: assignment.dealerId,
                totalRecordsMapped: vehicleCount,
                lastImportAt: new Date(),
                updatedAt: new Date(),
              },
            });
        }
      } catch (error) {
        console.error("Error updating dealer mapping statistics:", error);
        // Don't fail the whole operation if stats update fails
      }

      // Invalidate cache
      cacheService.invalidateAll();
      
      // Invalidate dealer breakdown cache
      dealerBreakdownCache = { data: null, timestamp: 0 };

      const message = `Applied mapping rule "${rule.ruleName}": ${updatedCount} vehicle(s) mapped to dealer${activatedCount > 0 ? `, ${activatedCount} activated` : ''}`;

      res.json({
        success: true,
        message,
        updatedCount,
        activatedCount,
      });
    } catch (error: any) {
      console.error("Error applying mapping rule:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ===== Vehicle Activation =====
  
  // Get vehicles pending activation (for review dashboard)
  app.get("/api/admin/scraper/vehicles/pending", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const offset = parseInt(req.query.offset as string) || 0;
      const mappingStatus = req.query.mappingStatus as string | undefined; // "mapped" | "unmapped"
      const dealerId = req.query.dealerId as string | undefined; // Filter by specific dealer

      let conditions: any[] = [
        eq(vehicles.isActive, false),
        eq(vehicles.status, "pending")
      ];

      // Filter by mapping status
      if (mappingStatus === "mapped") {
        // Vehicles assigned to a dealer other than the default unmapped dealer
        const [unmappedDealer] = await db
          .select({ id: dealers.id })
          .from(dealers)
          .where(eq(dealers.name, "Scraper Imports (Unmapped)"))
          .limit(1);
        
        if (unmappedDealer) {
          conditions.push(sql`${vehicles.dealerId} != ${unmappedDealer.id}`);
        }
      } else if (mappingStatus === "unmapped") {
        // Vehicles assigned to the default unmapped dealer
        const [unmappedDealer] = await db
          .select({ id: dealers.id })
          .from(dealers)
          .where(eq(dealers.name, "Scraper Imports (Unmapped)"))
          .limit(1);
        
        if (unmappedDealer) {
          conditions.push(eq(vehicles.dealerId, unmappedDealer.id));
        }
      }

      // Filter by specific dealer
      if (dealerId) {
        conditions.push(eq(vehicles.dealerId, dealerId));
      }

      const pendingVehicles = await db
        .select({
          id: vehicles.id,
          title: vehicles.title,
          description: vehicles.description,
          vin: vehicles.vin,
          stockNumber: vehicles.stockNumber,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          type: vehicles.type,
          condition: vehicles.condition,
          vertical: vehicles.vertical,
          advertisedPrice: vehicles.advertisedPrice,
          retailPrice: vehicles.retailPrice,
          mileage: vehicles.mileage,
          length: vehicles.length,
          sleeps: vehicles.sleeps,
          fuelType: vehicles.fuelType,
          trim: vehicles.trim,
          floorplan: vehicles.floorplan,
          engine: vehicles.engine,
          transmission: vehicles.transmission,
          exteriorColor: vehicles.exteriorColor,
          interiorColor: vehicles.interiorColor,
          features: vehicles.features,
          standardFeatures: vehicles.standardFeatures,
          dealerId: vehicles.dealerId,
          dealerName: dealers.name,
          feedConfigId: vehicles.feedConfigId,
          scraperName: vehicles.scraperName,
          rawApiData: vehicles.rawApiData,
          imageUrls: vehicles.imageUrls,
          createdAt: vehicles.createdAt,
        })
        .from(vehicles)
        .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(and(...conditions))
        .orderBy(desc(vehicles.createdAt))
        .limit(limit)
        .offset(offset);

      // Get total count
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(and(...conditions));

      // Get mapped/unmapped counts
      const [unmappedDealer] = await db
        .select({ id: dealers.id })
        .from(dealers)
        .where(eq(dealers.name, "Scraper Imports (Unmapped)"))
        .limit(1);

      let mappedCount = 0;
      let unmappedCount = 0;

      if (unmappedDealer) {
        const [{ mapped }] = await db
          .select({ mapped: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            eq(vehicles.isActive, false),
            eq(vehicles.status, "pending"),
            sql`${vehicles.dealerId} != ${unmappedDealer.id}`
          ));
        
        const [{ unmapped }] = await db
          .select({ unmapped: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            eq(vehicles.isActive, false),
            eq(vehicles.status, "pending"),
            eq(vehicles.dealerId, unmappedDealer.id)
          ));

        mappedCount = mapped || 0;
        unmappedCount = unmapped || 0;
      }

      // Get list of dealers with mapped vehicles (for dealer filter dropdown)
      const dealersWithMapped = await db
        .select({
          id: dealers.id,
          name: dealers.name,
          vehicleCount: sql<number>`count(${vehicles.id})::int`
        })
        .from(vehicles)
        .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(and(
          eq(vehicles.isActive, false),
          eq(vehicles.status, "pending"),
          sql`${dealers.name} != 'Scraper Imports (Unmapped)'`
        ))
        .groupBy(dealers.id, dealers.name)
        .orderBy(dealers.name); // Sort alphabetically

      // Process vehicles to extract best image URL using pattern detection
      const processedVehicles = pendingVehicles.map(v => {
        let bestImageUrl: string | null = null;
        let allImageUrls: string[] = [];
        
        // Extract all image URLs from rawApiData.Images
        const rawImages = (v.rawApiData as any)?.Images;
        if (rawImages && typeof rawImages === 'string') {
          if (rawImages.includes('|')) {
            allImageUrls = rawImages.split('|')
              .map(u => u.trim())
              .filter(u => u.startsWith('http') && u.length < 500);
          } else if (rawImages.startsWith('[') && rawImages.includes('"http')) {
            try {
              const parsed = JSON.parse(rawImages);
              if (Array.isArray(parsed)) {
                allImageUrls = parsed.filter(u => typeof u === 'string' && u.startsWith('http'));
              }
            } catch (e) {}
          } else if (rawImages.startsWith('http') && rawImages.length < 500) {
            allImageUrls = [rawImages];
          }
        }
        
        // Fallback to imageUrls array
        if (allImageUrls.length === 0 && v.imageUrls && v.imageUrls.length > 0) {
          let firstEntry = v.imageUrls[0];
          if (firstEntry && firstEntry.startsWith('{') && firstEntry.endsWith('}')) {
            firstEntry = firstEntry.slice(1, -1);
          }
          if (firstEntry && firstEntry.includes('|')) {
            allImageUrls = firstEntry.split('|')
              .map(u => u.trim())
              .filter(u => u.startsWith('http') && u.length < 500);
          } else if (firstEntry && firstEntry.startsWith('http') && firstEntry.length < 500) {
            allImageUrls = [firstEntry];
          }
        }
        
        // Apply URL pattern scoring to find best front exterior image
        if (allImageUrls.length > 0) {
          const scored = allImageUrls.map(url => {
            const lowerUrl = url.toLowerCase();
            let score = 50;
            
            // Boost front/exterior keywords
            const frontKeywords = ['front', 'exterior', 'main', 'hero', 'primary', '01', '_1_', '-1-', '_1.', '-1.'];
            for (const kw of frontKeywords) {
              if (lowerUrl.includes(kw)) { score += 20; break; }
            }
            
            // Penalize interior/rear/detail shots
            const interiorKw = ['interior', 'inside', 'cabin', 'bedroom', 'bathroom', 'kitchen', 'living'];
            for (const kw of interiorKw) {
              if (lowerUrl.includes(kw)) { score -= 30; break; }
            }
            
            const rearKw = ['rear', 'back', 'behind', 'tail', 'hitch'];
            for (const kw of rearKw) {
              if (lowerUrl.includes(kw)) { score -= 15; break; }
            }
            
            const detailKw = ['wheel', 'engine', 'detail', 'close', 'logo', 'dashboard', 'console'];
            for (const kw of detailKw) {
              if (lowerUrl.includes(kw)) { score -= 20; break; }
            }
            
            // Heavily penalize floorplans
            const floorplanKw = ['floorplan', 'floor_plan', 'layout', 'blueprint', 'diagram', 'tech_drawing'];
            for (const kw of floorplanKw) {
              if (lowerUrl.includes(kw)) { score -= 80; break; }
            }
            
            // Position indicators
            const posMatch = lowerUrl.match(/[\/\-_](\d{1,2})[\/\-_\.]/);
            if (posMatch) {
              const pos = parseInt(posMatch[1], 10);
              if (pos === 1 || pos === 0) score += 15;
              else if (pos <= 3) score += 5;
              else if (pos > 10) score -= 10;
            }
            
            return { url, score };
          });
          
          scored.sort((a, b) => b.score - a.score);
          bestImageUrl = scored[0].url;
        }
        
        // Log first vehicle's extraction for debugging
        if (pendingVehicles.indexOf(v) === 0) {
          console.log('[PENDING-VEHICLES] First vehicle URL extraction:',
            'total images:', allImageUrls.length,
            'bestImageUrl:', bestImageUrl?.slice(0, 80));
        }
        
        return {
          ...v,
          firstImageUrl: bestImageUrl,
          imageUrls: undefined,
          rawApiData: undefined
        };
      });

      res.json({ 
        vehicles: processedVehicles, 
        total: count,
        mappedCount,
        unmappedCount,
        dealersWithMapped
      });
    } catch (error: any) {
      console.error("Error fetching pending vehicles:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Cache for dealer breakdown (expensive query) - long TTL since data changes infrequently
  let dealerBreakdownCache: { data: any; timestamp: number } | null = null;
  const DEALER_BREAKDOWN_CACHE_TTL = 1800000; // 30 minute cache (expensive query, data changes infrequently)
  const DEALER_BREAKDOWN_STALE_TTL = 3600000; // 1 hour - serve stale cache if refresh fails
  let dealerBreakdownInProgress = false; // Prevent concurrent rebuilds

  // Get dealer breakdown from scraper API data - shows all API dealers and their mapping status
  app.get("/api/admin/scraper/dealer-breakdown", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Check cache first (return fresh data if available)
      const forceRefresh = req.query.refresh === 'true';
      const cacheAge = dealerBreakdownCache ? Date.now() - dealerBreakdownCache.timestamp : Infinity;
      
      if (!forceRefresh && dealerBreakdownCache && cacheAge < DEALER_BREAKDOWN_CACHE_TTL) {
        return res.json(dealerBreakdownCache.data);
      }
      
      // If cache is expired but still within stale TTL and refresh in progress, return stale
      if (dealerBreakdownInProgress && dealerBreakdownCache && cacheAge < DEALER_BREAKDOWN_STALE_TTL) {
        console.log('[DEALER BREAKDOWN] Returning stale cache while refresh in progress');
        return res.json({ ...dealerBreakdownCache.data, _stale: true });
      }
      
      dealerBreakdownInProgress = true;
      console.log('[DEALER BREAKDOWN] Starting query...');

      // ULTRA-OPTIMIZED: Simple count-only query first, then enrich
      // This uses the index on raw_api_data->>'Dealer_Name'
      const apiDealerStats = await db.execute(sql`
        SELECT 
          raw_api_data->>'Dealer_Name' as "apiDealerName",
          count(*)::int as "totalVehicles",
          sum(CASE WHEN dealer_id IS NOT NULL THEN 1 ELSE 0 END)::int as "mappedVehicles",
          sum(CASE WHEN dealer_id IS NULL THEN 1 ELSE 0 END)::int as "unmappedVehicles",
          sum(CASE WHEN is_active = true THEN 1 ELSE 0 END)::int as "activeVehicles",
          sum(CASE WHEN status = 'pending' THEN 1 ELSE 0 END)::int as "pendingVehicles",
          max(raw_api_data->>'Source_URL') as "sampleSourceUrl",
          max(dealer_id::text) as "sampleDealerId"
        FROM vehicles 
        WHERE scraper_name IS NOT NULL 
          AND raw_api_data->>'Dealer_Name' IS NOT NULL
          AND raw_api_data->>'Dealer_Name' != ''
        GROUP BY raw_api_data->>'Dealer_Name'
        ORDER BY count(*) DESC
        LIMIT 200
      `) as { rows: Array<{
        apiDealerName: string;
        totalVehicles: number;
        mappedVehicles: number;
        unmappedVehicles: number;
        activeVehicles: number;
        pendingVehicles: number;
        sampleSourceUrl: string | null;
        sampleDealerId: string | null;
      }> };
      
      console.log('[DEALER BREAKDOWN] Query complete, got', apiDealerStats.rows.length, 'dealers');
      dealerBreakdownInProgress = false;

      // Get dealer names for auto-mapped dealers (those with dealerId but no rule)
      const statsRows = apiDealerStats.rows;
      const autoMappedDealerIds = statsRows
        .map(s => s.sampleDealerId)
        .filter((id): id is string => id !== null && id !== undefined);
      
      const dealerNamesMap = new Map<string, string>();
      if (autoMappedDealerIds.length > 0) {
        const uniqueIds = Array.from(new Set(autoMappedDealerIds));
        const dealerRecords = await db
          .select({ id: dealers.id, name: dealers.name })
          .from(dealers)
          .where(sql`${dealers.id} IN (${sql.join(uniqueIds.map(id => sql`${id}`), sql`, `)})`);
        
        for (const d of dealerRecords) {
          dealerNamesMap.set(d.id, d.name);
        }
      }

      // Get mapping rules to show which API dealers are mapped to which internal dealers
      const mappingRules = await db
        .select({
          id: scraperDealerMappingRules.id,
          ruleName: scraperDealerMappingRules.ruleName,
          sourceField: scraperDealerMappingRules.sourceField,
          matchType: scraperDealerMappingRules.matchType,
          matchValue: scraperDealerMappingRules.matchValue,
          dealerId: scraperDealerMappingRules.dealerId,
          dealerName: dealers.name,
          isActive: scraperDealerMappingRules.isActive,
        })
        .from(scraperDealerMappingRules)
        .leftJoin(dealers, eq(scraperDealerMappingRules.dealerId, dealers.id))
        .where(eq(scraperDealerMappingRules.isActive, true))
        .orderBy(desc(scraperDealerMappingRules.priority));

      // Helper function to extract website domain from URL
      const extractWebsiteDomain = (url: string | null): string | null => {
        if (!url) return null;
        try {
          const urlObj = new URL(url);
          return urlObj.hostname.replace(/^www\./, '');
        } catch {
          // Try to extract domain from malformed URL
          const match = url.match(/(?:https?:\/\/)?(?:www\.)?([^\/\s]+)/i);
          return match ? match[1].replace(/^www\./, '') : null;
        }
      };

      // Build enriched dealer stats with mapping info
      const enrichedStats = statsRows.map((stat) => {
        // Find if there's a mapping rule for this API dealer
        const matchingRule = mappingRules.find((rule) => {
          if (rule.sourceField.toLowerCase() === 'dealer_name') {
            const apiName = (stat.apiDealerName || '').toLowerCase();
            const ruleValue = (rule.matchValue || '').toLowerCase();
            if (rule.matchType === 'equals') {
              return apiName === ruleValue;
            } else if (rule.matchType === 'contains') {
              return apiName.includes(ruleValue);
            }
          }
          return false;
        });

        // A dealer is considered "mapped" if:
        // 1. There's an explicit mapping rule, OR
        // 2. Vehicles have dealerId assigned (e.g., via website domain auto-mapping)
        const isAutoMapped = !matchingRule && stat.mappedVehicles > 0 && stat.sampleDealerId;
        const isMapped = !!matchingRule || isAutoMapped;
        
        // Get dealer info from rule or from auto-mapping lookup
        const dealerId = matchingRule?.dealerId || (isAutoMapped ? stat.sampleDealerId : null);
        const dealerName = matchingRule?.dealerName || (isAutoMapped && stat.sampleDealerId ? dealerNamesMap.get(stat.sampleDealerId) : null);

        return {
          apiDealerName: stat.apiDealerName || 'Unknown',
          totalVehicles: stat.totalVehicles,
          mappedVehicles: stat.mappedVehicles,
          unmappedVehicles: stat.unmappedVehicles,
          activeVehicles: stat.activeVehicles,
          pendingVehicles: stat.pendingVehicles,
          sampleSourceUrl: stat.sampleSourceUrl || null,
          websiteDomain: extractWebsiteDomain(stat.sampleSourceUrl),
          mappedToDealerId: dealerId || null,
          mappedToDealerName: dealerName || null,
          mappingRuleName: matchingRule?.ruleName || (isAutoMapped ? 'Auto (Website Domain)' : null),
          hasMappingRule: isMapped,
        };
      });

      // Separate into mapped and unmapped based on actual vehicle mapping status
      const mappedDealers = enrichedStats.filter((s) => s.hasMappingRule);
      const unmappedDealers = enrichedStats.filter((s) => !s.hasMappingRule);

      // Calculate totals
      const totalApiDealers = enrichedStats.length;
      const totalMappedDealers = mappedDealers.length;
      const totalUnmappedDealers = unmappedDealers.length;
      const totalVehicles = enrichedStats.reduce((sum, s) => sum + s.totalVehicles, 0);
      const totalMappedVehicles = enrichedStats.reduce((sum, s) => sum + s.mappedVehicles, 0);
      const totalUnmappedVehicles = enrichedStats.reduce((sum, s) => sum + s.unmappedVehicles, 0);
      // Success rate based on dealers mapped, not vehicles
      const mappingSuccessRate = totalApiDealers > 0 ? Math.round((totalMappedDealers / totalApiDealers) * 100) : 0;

      const responseData = {
        dealers: enrichedStats,
        mappedDealers,
        unmappedDealers,
        summary: {
          totalApiDealers,
          totalMappedDealers,
          totalUnmappedDealers,
          totalVehicles,
          totalMappedVehicles,
          totalUnmappedVehicles,
          mappingSuccessRate,
        },
      };

      // Store in cache
      dealerBreakdownCache = { data: responseData, timestamp: Date.now() };

      res.json(responseData);
    } catch (error: any) {
      dealerBreakdownInProgress = false; // Reset on error
      console.error("[DEALER BREAKDOWN] Error:", error.message);
      // Always return cached data if available, even on error (any age)
      if (dealerBreakdownCache) {
        const ageMinutes = Math.round((Date.now() - dealerBreakdownCache.timestamp) / 60000);
        console.log(`[DEALER BREAKDOWN] Returning cached data (${ageMinutes}min old) after error`);
        return res.json({ ...dealerBreakdownCache.data, _stale: true, _cacheAge: ageMinutes });
      }
      res.status(500).json({ error: "Database temporarily unavailable. Please try again." });
    }
  });

  // Get vehicles by API dealer name
  app.get("/api/admin/scraper/vehicles/by-dealer", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { apiDealerName } = req.query;
      if (!apiDealerName || typeof apiDealerName !== 'string') {
        return res.status(400).json({ error: "apiDealerName required" });
      }

      const vehicleList = await db
        .select()
        .from(vehicles)
        .where(sql`${vehicles.rawApiData}->>'Dealer_Name' = ${apiDealerName}`)
        .limit(100);

      res.json({ vehicles: vehicleList });
    } catch (error: any) {
      console.error("Error fetching vehicles by dealer:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Activate vehicles (bulk or individual)
  app.post("/api/admin/scraper/vehicles/activate", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vehicleIds } = req.body;

      if (!vehicleIds || !Array.isArray(vehicleIds) || vehicleIds.length === 0) {
        return res.status(400).json({ error: "vehicleIds array is required" });
      }

      // Update vehicles to active - change status from "pending" to "In Stock"
      await db
        .update(vehicles)
        .set({ 
          isActive: true, 
          status: "In Stock",
          updatedAt: new Date() 
        })
        .where(inArray(vehicles.id, vehicleIds));

      // Invalidate cache to ensure newly activated vehicles appear
      cacheService.invalidateAll();

      res.json({ 
        success: true, 
        activatedCount: vehicleIds.length,
        message: `${vehicleIds.length} vehicle(s) activated successfully`
      });
    } catch (error: any) {
      console.error("Error activating vehicles:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Analyze vehicle images with AI to select best front exterior shot
  app.post("/api/admin/scraper/vehicles/:id/analyze-images", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Get the vehicle with its raw API data
      const [vehicle] = await db
        .select({ 
          id: vehicles.id, 
          rawApiData: vehicles.rawApiData,
          imageUrls: vehicles.imageUrls
        })
        .from(vehicles)
        .where(eq(vehicles.id, id))
        .limit(1);
      
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
      
      // Extract all image URLs
      let allImageUrls: string[] = [];
      const rawImages = (vehicle.rawApiData as any)?.Images;
      if (rawImages && typeof rawImages === 'string') {
        if (rawImages.includes('|')) {
          allImageUrls = rawImages.split('|')
            .map((u: string) => u.trim())
            .filter((u: string) => u.startsWith('http') && u.length < 500);
        } else if (rawImages.startsWith('[')) {
          try {
            const parsed = JSON.parse(rawImages);
            if (Array.isArray(parsed)) {
              allImageUrls = parsed.filter((u: any) => typeof u === 'string' && u.startsWith('http'));
            }
          } catch (e) {}
        }
      }
      
      if (allImageUrls.length === 0) {
        return res.json({ 
          success: false, 
          message: "No images found for this vehicle",
          imageCount: 0
        });
      }
      
      // Import AI analysis function
      const { selectBestImage } = await import('./imageAnalysis.js');
      
      console.log(`[AI-IMAGE] Analyzing ${allImageUrls.length} images for vehicle ${id}...`);
      
      // Analyze up to 10 images
      const urlsToAnalyze = allImageUrls.slice(0, 10);
      const result = await selectBestImage(urlsToAnalyze);
      
      if (result && result.score >= 50) {
        res.json({
          success: true,
          bestImageUrl: result.imageUrl,
          score: result.score,
          analysis: result.analysis,
          totalImages: allImageUrls.length,
          analyzedImages: urlsToAnalyze.length
        });
      } else {
        res.json({
          success: false,
          message: "No suitable front exterior image found",
          bestScore: result?.score || 0,
          bestAnalysis: result?.analysis,
          totalImages: allImageUrls.length,
          analyzedImages: urlsToAnalyze.length
        });
      }
    } catch (error: any) {
      console.error("Error analyzing vehicle images:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Bulk analyze vehicle images with AI - process multiple vehicles
  let bulkAnalysisProgress: { 
    inProgress: boolean; 
    total: number; 
    processed: number;
    imagesAnalyzed: number;
    startTime: number;
    lastVehicleId?: string;
  } | null = null;

  app.post("/api/admin/image-analysis/bulk-analyze", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, limit = 50 } = req.body;
      
      // Check if already running
      if (bulkAnalysisProgress?.inProgress) {
        return res.json({
          success: true,
          inProgress: true,
          progress: bulkAnalysisProgress,
          message: `Analysis in progress: ${bulkAnalysisProgress.processed}/${bulkAnalysisProgress.total} vehicles processed`
        });
      }
      
      // Get vehicles that need image analysis (those without cached analysis)
      let vehicleQuery = db
        .select({ 
          id: vehicles.id, 
          imageUrls: vehicles.imageUrls,
          vertical: vehicles.vertical 
        })
        .from(vehicles)
        .where(and(
          eq(vehicles.isActive, true),
          sql`${vehicles.imageUrls} IS NOT NULL`,
          sql`array_length(${vehicles.imageUrls}, 1) > 1`
        ))
        .limit(Math.min(limit, 200));
      
      // Add vertical filter if specified
      if (vertical) {
        vehicleQuery = db
          .select({ 
            id: vehicles.id, 
            imageUrls: vehicles.imageUrls,
            vertical: vehicles.vertical 
          })
          .from(vehicles)
          .where(and(
            eq(vehicles.isActive, true),
            eq(vehicles.vertical, vertical),
            sql`${vehicles.imageUrls} IS NOT NULL`,
            sql`array_length(${vehicles.imageUrls}, 1) > 1`
          ))
          .limit(Math.min(limit, 200));
      }
      
      const vehiclesToAnalyze = await vehicleQuery;
      
      if (vehiclesToAnalyze.length === 0) {
        return res.json({
          success: true,
          message: "No vehicles found that need image analysis",
          processed: 0
        });
      }
      
      // Initialize progress
      bulkAnalysisProgress = {
        inProgress: true,
        total: vehiclesToAnalyze.length,
        processed: 0,
        imagesAnalyzed: 0,
        startTime: Date.now()
      };
      
      // Send immediate response
      res.json({
        success: true,
        inProgress: true,
        totalToProcess: vehiclesToAnalyze.length,
        message: `Started analyzing images for ${vehiclesToAnalyze.length} vehicles...`
      });
      
      // Process in background
      const { analyzeImageQuality } = await import('./imageAnalysis.js');
      
      for (const vehicle of vehiclesToAnalyze) {
        try {
          const imageUrls = vehicle.imageUrls || [];
          const urlsToAnalyze = imageUrls.slice(0, 5); // Analyze first 5 images per vehicle
          
          // Check which images need analysis
          const cached = await db
            .select({ imageUrl: imageAnalysisCache.imageUrl })
            .from(imageAnalysisCache)
            .where(inArray(imageAnalysisCache.imageUrl, urlsToAnalyze));
          
          const cachedUrls = new Set(cached.map(c => c.imageUrl));
          const uncachedUrls = urlsToAnalyze.filter(url => !cachedUrls.has(url));
          
          for (const url of uncachedUrls) {
            try {
              const analysis = await analyzeImageQuality(url);
              
              await db.insert(imageAnalysisCache)
                .values({
                  imageUrl: url,
                  score: analysis.score,
                  isExteriorShot: analysis.isExteriorShot,
                  angle: analysis.angle,
                  wheelsVisible: analysis.wheelsVisible,
                  reasoning: analysis.reasoning,
                })
                .onConflictDoNothing();
              
              bulkAnalysisProgress!.imagesAnalyzed++;
              
              // Rate limit
              await new Promise(resolve => setTimeout(resolve, 300));
            } catch (imgError: any) {
              console.error(`[BULK-AI] Failed to analyze image: ${url}`, imgError);
              // Cache failed images to skip them next time
              const errorMsg = imgError?.message || String(imgError);
              if (errorMsg.includes("Too Large") || errorMsg.includes("Not Found")) {
                await db.insert(imageAnalysisCache)
                  .values({
                    imageUrl: url,
                    score: 0,
                    isExteriorShot: false,
                    angle: "other",
                    reasoning: errorMsg.slice(0, 200),
                  })
                  .onConflictDoNothing();
              }
            }
          }
          
          bulkAnalysisProgress!.processed++;
          bulkAnalysisProgress!.lastVehicleId = vehicle.id;
          
        } catch (vehError) {
          console.error(`[BULK-AI] Failed to process vehicle ${vehicle.id}:`, vehError);
          bulkAnalysisProgress!.processed++;
        }
      }
      
      // Mark complete
      bulkAnalysisProgress!.inProgress = false;
      console.log(`[BULK-AI] Completed: ${bulkAnalysisProgress!.processed} vehicles, ${bulkAnalysisProgress!.imagesAnalyzed} images analyzed`);
      
    } catch (error: any) {
      console.error("Error in bulk image analysis:", error);
      if (bulkAnalysisProgress) {
        bulkAnalysisProgress.inProgress = false;
      }
      res.status(500).json({ error: error.message });
    }
  });

  // Get bulk analysis progress
  app.get("/api/admin/image-analysis/bulk-analyze/progress", requireAdmin, async (_req: Request, res: Response) => {
    res.json({
      success: true,
      progress: bulkAnalysisProgress || { inProgress: false, total: 0, processed: 0, imagesAnalyzed: 0 }
    });
  });

  // Get image analysis cache stats
  app.get("/api/admin/image-analysis/stats", requireAdmin, async (_req: Request, res: Response) => {
    try {
      const [stats] = await db
        .select({
          totalCached: sql`count(*)::int`,
          avgScore: sql`round(avg(score)::numeric, 1)`,
          exteriorCount: sql`count(*) filter (where is_exterior_shot = true)::int`,
          frontAngleCount: sql`count(*) filter (where angle in ('front', 'front-three-quarter', 'three-quarter'))::int`
        })
        .from(imageAnalysisCache);
      
      const [angleBreakdown] = await db
        .select({
          front: sql`count(*) filter (where angle = 'front')::int`,
          frontThreeQuarter: sql`count(*) filter (where angle in ('front-three-quarter', 'three-quarter'))::int`,
          side: sql`count(*) filter (where angle = 'side')::int`,
          rear: sql`count(*) filter (where angle = 'rear')::int`,
          other: sql`count(*) filter (where angle = 'other')::int`
        })
        .from(imageAnalysisCache);
      
      res.json({
        success: true,
        stats: {
          totalCached: stats?.totalCached || 0,
          avgScore: stats?.avgScore || 0,
          exteriorCount: stats?.exteriorCount || 0,
          frontAngleCount: stats?.frontAngleCount || 0,
          angleBreakdown
        }
      });
    } catch (error: any) {
      console.error("Error getting image analysis stats:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Track apply-mappings progress
  let applyMappingsProgress: { 
    inProgress: boolean; 
    total: number; 
    processed: number; 
    updated: number; 
    activated: number;
    startTime: number;
  } | null = null;

  // Apply mapping rules to unmapped scraper vehicles (faster, focused approach)
  app.post("/api/admin/scraper/vehicles/apply-mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Check if already running
      if (applyMappingsProgress?.inProgress) {
        return res.json({ 
          success: true, 
          inProgress: true,
          progress: applyMappingsProgress,
          message: `Mapping in progress: ${applyMappingsProgress.processed}/${applyMappingsProgress.total} processed`
        });
      }
      
      // Import the applyDealerMappingRules function from scraper-import-processor
      const { applyDealerMappingRules } = await import('./scraper-import-processor.js');
      
      // Find the "Scraper Imports (Unmapped)" dealer
      const [unmappedDealer] = await db
        .select()
        .from(dealers)
        .where(eq(dealers.name, "Scraper Imports (Unmapped)"))
        .limit(1);
      
      if (!unmappedDealer) {
        return res.status(404).json({ error: "Unmapped dealer not found" });
      }

      // OPTIMIZED: Only get UNMAPPED scraper vehicles (those with null dealer_id or assigned to unmapped dealer)
      // This is much faster than processing all vehicles
      const unmappedVehicles = await db
        .select({ id: vehicles.id, rawApiData: vehicles.rawApiData, dealerId: vehicles.dealerId })
        .from(vehicles)
        .where(and(
          sql`${vehicles.scraperName} IS NOT NULL`,
          or(
            isNull(vehicles.dealerId),
            eq(vehicles.dealerId, unmappedDealer.id)
          )
        ))
        .limit(1000); // Limit to prevent timeout

      // Initialize progress tracking
      applyMappingsProgress = {
        inProgress: true,
        total: unmappedVehicles.length,
        processed: 0,
        updated: 0,
        activated: 0,
        startTime: Date.now()
      };

      // Send immediate response - processing will continue in background
      res.json({ 
        success: true, 
        inProgress: true,
        totalToProcess: unmappedVehicles.length,
        message: `Started processing ${unmappedVehicles.length} unmapped vehicles...`
      });

      // Process in background after response sent
      let updatedCount = 0;
      let activatedCount = 0;
      
      // Cache dealer lookups to avoid repeated queries
      const dealerCache = new Map<string, { id: string; name: string }>();

      for (const vehicle of unmappedVehicles) {
        try {
          const scraperVehicle = vehicle.rawApiData as any || {};
          const newDealerId = await applyDealerMappingRules(scraperVehicle);
          
          if (newDealerId && newDealerId !== unmappedDealer.id) {
            // Get dealer name from cache or database
            let targetDealer = dealerCache.get(newDealerId);
            if (!targetDealer) {
              const [dealer] = await db
                .select({ id: dealers.id, name: dealers.name })
                .from(dealers)
                .where(eq(dealers.id, newDealerId))
                .limit(1);
              if (dealer) {
                targetDealer = dealer;
                dealerCache.set(newDealerId, dealer);
              }
            }
            
            if (targetDealer) {
              await db
                .update(vehicles)
                .set({ 
                  dealerId: newDealerId,
                  isActive: true,
                  status: "In Stock",
                  updatedAt: new Date() 
                })
                .where(eq(vehicles.id, vehicle.id));
              
              updatedCount++;
              activatedCount++;
              console.log(`Re-mapped and ACTIVATED vehicle ${vehicle.id} → ${targetDealer.name}`);
            }
          }
          
          applyMappingsProgress.processed++;
          applyMappingsProgress.updated = updatedCount;
          applyMappingsProgress.activated = activatedCount;
          
        } catch (error) {
          console.error(`Failed to re-map vehicle ${vehicle.id}:`, error);
        }
      }

      // Clear progress and invalidate cache
      applyMappingsProgress.inProgress = false;
      dealerBreakdownCache = null; // Invalidate cache after mapping
      console.log(`[APPLY MAPPINGS] Completed: ${updatedCount} updated, ${activatedCount} activated`);

    } catch (error: any) {
      if (applyMappingsProgress) {
        applyMappingsProgress.inProgress = false;
      }
      console.error("Error applying mappings:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: error.message });
      }
    }
  });
  
  // Get apply-mappings progress
  app.get("/api/admin/scraper/vehicles/apply-mappings/progress", requireAdmin, async (req: Request, res: Response) => {
    res.json({ progress: applyMappingsProgress });
  });

  // Update dealer mapping statistics (separate endpoint for manual trigger if needed)
  app.post("/api/admin/scraper/update-mapping-stats", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Get all unique scraper dealer names with their assigned dealer IDs
      const dealerAssignments = await db
        .select({
          scraperDealerName: sql<string>`${vehicles.rawApiData}->>'Dealer_Name'`,
          dealerId: vehicles.dealerId,
        })
        .from(vehicles)
        .where(
          sql`${vehicles.scraperName} IS NOT NULL AND ${vehicles.rawApiData}->>'Dealer_Name' IS NOT NULL AND dealer_id IS NOT NULL`
        )
        .groupBy(sql`${vehicles.rawApiData}->>'Dealer_Name'`, vehicles.dealerId)
        .limit(200);

      let statsUpdated = 0;
      
      // Update or insert dealer mappings
      for (const assignment of dealerAssignments) {
        if (!assignment.scraperDealerName || !assignment.dealerId) continue;

        // Count vehicles for this scraper dealer name + dealer ID combination
        const vehicleCount = await db
          .select({ count: sql<number>`count(*)` })
          .from(vehicles)
          .where(and(
            sql`${vehicles.rawApiData}->>'Dealer_Name' = ${assignment.scraperDealerName}`,
            eq(vehicles.dealerId, assignment.dealerId)
          ))
          .then(result => Number(result[0]?.count || 0));

        // Upsert dealer mapping
        await db
          .insert(scraperDealerMappings)
          .values({
            scraperDealerName: assignment.scraperDealerName,
            dealerId: assignment.dealerId,
            isActive: true,
            totalRecordsMapped: vehicleCount,
            lastImportAt: new Date(),
          })
          .onConflictDoUpdate({
              target: scraperDealerMappings.scraperDealerName,
              set: {
                dealerId: assignment.dealerId,
                totalRecordsMapped: vehicleCount,
                lastImportAt: new Date(),
                updatedAt: new Date(),
              },
            });
        statsUpdated++;
        }

      // Invalidate cache
      dealerBreakdownCache = null;

      res.json({ 
        success: true,
        statsUpdated,
        message: `Updated ${statsUpdated} dealer mapping statistics`
      });
    } catch (error: any) {
      console.error("Error updating mapping stats:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get all field mappings
  app.get("/api/admin/scraper/field-mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const mappings = await db
        .select()
        .from(scraperFieldMappings)
        .orderBy(asc(scraperFieldMappings.scraperFieldName));

      res.json({ mappings });
    } catch (error: any) {
      console.error("Error fetching field mappings:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get custom fields from fieldVisibility table
  app.get("/api/admin/scraper/custom-fields", requireAdmin, async (req: Request, res: Response) => {
    try {
      const customFields = await db
        .select({
          fieldName: fieldVisibility.fieldName,
          displayLabel: fieldVisibility.displayLabel,
          fieldCategory: fieldVisibility.fieldCategory,
        })
        .from(fieldVisibility)
        .where(eq(fieldVisibility.isCustomField, true))
        .orderBy(asc(fieldVisibility.fieldCategory), asc(fieldVisibility.fieldOrder));

      res.json({ customFields });
    } catch (error: any) {
      console.error("Error fetching custom fields:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get available scraper API fields from a sample response
  app.get("/api/admin/scraper/available-fields", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Get a larger sample of vehicles (100) from the scraper API to extract ALL field names
      // Different vehicles may have different fields populated, so we need multiple samples
      const response = await fetchScraperInventory(undefined, 100);
      
      const allFields = new Set<string>();
      
      // Extract all unique field names from all sample vehicles
      if (response && response.vehicles && response.vehicles.length > 0) {
        for (const vehicle of response.vehicles) {
          Object.keys(vehicle).forEach(key => allFields.add(key));
        }
      }
      
      // Convert to sorted array
      const fieldsArray = Array.from(allFields).sort((a, b) => a.localeCompare(b));
      
      // Auto-cleanup: Remove orphaned mappings for fields that no longer exist in the API
      const existingMappings = await db
        .select({ scraperFieldName: scraperFieldMappings.scraperFieldName })
        .from(scraperFieldMappings);
      
      const orphanedFields = existingMappings
        .map(m => m.scraperFieldName)
        .filter(fieldName => !allFields.has(fieldName));
      
      let cleanupCount = 0;
      if (orphanedFields.length > 0) {
        // Delete mappings for fields that no longer exist in the API
        for (const fieldName of orphanedFields) {
          await db
            .delete(scraperFieldMappings)
            .where(eq(scraperFieldMappings.scraperFieldName, fieldName));
        }
        cleanupCount = orphanedFields.length;
        console.log(`[Scraper Field Cleanup] Removed ${cleanupCount} orphaned field mappings: ${orphanedFields.join(', ')}`);
      }
      
      console.log(`[Scraper Field Discovery] Analyzed ${response.vehicles?.length || 0} vehicles, found ${fieldsArray.length} unique fields`);
      
      res.json({ 
        fields: fieldsArray,
        cleanedUp: cleanupCount,
        removedFields: orphanedFields
      });
    } catch (error: any) {
      console.error("Error fetching available scraper fields:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get unique dealer names from scraper API inventory data
  app.get("/api/admin/scraper/dealer-names", requireAdmin, async (req: Request, res: Response) => {
    try {
      // Fetch all vehicles from the scraper API to get complete dealer name list
      const response = await fetchScraperInventory(undefined, 1000);
      
      const dealerNamesSet = new Set<string>();
      
      // Extract all unique dealer names
      if (response && response.vehicles && response.vehicles.length > 0) {
        for (const vehicle of response.vehicles) {
          if (vehicle.Dealer_Name && typeof vehicle.Dealer_Name === 'string') {
            dealerNamesSet.add(vehicle.Dealer_Name.trim());
          }
        }
      }
      
      // Convert to sorted array (ascending order)
      const dealerNames = Array.from(dealerNamesSet).sort((a, b) => a.localeCompare(b));
      
      console.log(`[Scraper Dealer Discovery] Analyzed ${response.vehicles?.length || 0} vehicles, found ${dealerNames.length} unique dealer names`);
      
      res.json({ dealerNames });
    } catch (error: any) {
      console.error("Error fetching scraper dealer names:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Bulk save field mappings
  app.post("/api/admin/scraper/field-mappings/bulk", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { mappings } = req.body;
      
      if (!Array.isArray(mappings)) {
        return res.status(400).json({ error: "Mappings must be an array" });
      }

      // Validate each mapping
      const validatedMappings = mappings.map(m => insertScraperFieldMappingSchema.parse(m));
      
      // Delete all existing mappings first
      await db.delete(scraperFieldMappings);
      
      // Insert new mappings
      if (validatedMappings.length > 0) {
        await db.insert(scraperFieldMappings).values(
          validatedMappings.map(m => ({
            ...m,
            updatedAt: new Date(),
          }))
        );
      }

      res.json({ 
        success: true, 
        message: `Saved ${validatedMappings.length} field mapping(s)` 
      });
    } catch (error: any) {
      console.error("Error bulk saving field mappings:", error);
      if (error.name === 'ZodError') {
        res.status(400).json({ error: "Invalid input data", details: error.errors });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  });

  // Create or update field mapping
  app.post("/api/admin/scraper/field-mappings", requireAdmin, async (req: Request, res: Response) => {
    try {
      const validatedData = insertScraperFieldMappingSchema.parse(req.body);
      
      const [mapping] = await db
        .insert(scraperFieldMappings)
        .values({
          ...validatedData,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: scraperFieldMappings.scraperFieldName,
          set: {
            ...validatedData,
            updatedAt: new Date(),
          },
        })
        .returning();

      res.json({ mapping });
    } catch (error: any) {
      console.error("Error creating/updating field mapping:", error);
      if (error.name === 'ZodError') {
        res.status(400).json({ error: "Invalid input data", details: error.errors });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  });

  // Get import logs
  app.get("/api/admin/scraper/import-logs", requireAdmin, async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const logs = await db
        .select({
          id: scraperImportLogs.id,
          status: scraperImportLogs.status,
          startedAt: scraperImportLogs.startedAt,
          completedAt: scraperImportLogs.completedAt,
          vehiclesProcessed: scraperImportLogs.vehiclesProcessed,
          vehiclesCreated: scraperImportLogs.vehiclesCreated,
          vehiclesUpdated: scraperImportLogs.vehiclesUpdated,
          vehiclesSkipped: scraperImportLogs.vehiclesSkipped,
          vehiclesFailed: scraperImportLogs.vehiclesFailed,
          totalCountBefore: scraperImportLogs.totalCountBefore,
          totalCountAfter: scraperImportLogs.totalCountAfter,
          errorMessage: scraperImportLogs.errorMessage,
          errorDetails: scraperImportLogs.errorDetails,
          importedBy: users.username,
          createdAt: scraperImportLogs.createdAt,
        })
        .from(scraperImportLogs)
        .leftJoin(users, eq(scraperImportLogs.importedBy, users.id))
        .orderBy(desc(scraperImportLogs.startedAt))
        .limit(limit)
        .offset(offset);

      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(scraperImportLogs);

      res.json({ logs, total: count });
    } catch (error: any) {
      console.error("Error fetching import logs:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get single import log with details
  app.get("/api/admin/scraper/import-logs/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const [log] = await db
        .select()
        .from(scraperImportLogs)
        .where(eq(scraperImportLogs.id, id));

      if (!log) {
        return res.status(404).json({ error: "Import log not found" });
      }

      res.json({ log });
    } catch (error: any) {
      console.error("Error fetching import log:", error);
      res.status(500).json({ error: error.message });
    }
  });
  
  // Stop/cancel an active import
  app.post("/api/admin/scraper/import-logs/:id/cancel", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      // Check if import exists and is running
      const [log] = await db
        .select()
        .from(scraperImportLogs)
        .where(eq(scraperImportLogs.id, id));
      
      if (!log) {
        return res.status(404).json({ error: "Import log not found" });
      }
      
      if (log.status !== "running") {
        return res.status(400).json({ error: `Cannot cancel import with status: ${log.status}` });
      }
      
      // Import the cancelImport function
      const { cancelImport } = await import('./scraper-import-processor.js');
      
      // Request cancellation
      cancelImport(id);
      
      res.json({ 
        success: true, 
        message: "Cancel request sent. Import will stop after current batch completes." 
      });
    } catch (error: any) {
      console.error("Error cancelling import:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get detailed import statistics with dealer breakdowns
  app.get("/api/admin/scraper/import-logs/:id/details", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const [log] = await db
        .select()
        .from(scraperImportLogs)
        .where(eq(scraperImportLogs.id, id));

      if (!log) {
        return res.status(404).json({ error: "Import log not found" });
      }

      // Use the dealer stats from the import log if available (new format)
      // Otherwise fall back to calculating from vehicles table (legacy imports)
      let dealerStats = [];
      
      if (log.dealerStats && Array.isArray(log.dealerStats)) {
        // New format - use stored dealer stats with before/after counts and update details
        dealerStats = (log.dealerStats as any[]).map((stat: any) => ({
          dealerId: stat.dealerId,
          dealerName: stat.dealerName,
          countBefore: stat.countBefore,
          countAfter: stat.countAfter,
          created: stat.created,
          updated: stat.updated,
          updatedFieldsSummary: stat.updatedFieldsSummary || {},
          // Backwards compatibility fields
          totalVehicles: stat.countAfter,
          createdVehicles: stat.created,
          updatedVehicles: stat.updated,
        }));
      } else {
        // Legacy format - calculate from vehicles table
        const endTime = log.completedAt || new Date();
        dealerStats = await db
          .select({
            dealerId: vehicles.dealerId,
            dealerName: dealers.name,
            totalVehicles: sql<number>`count(*)::int`,
            createdVehicles: sql<number>`count(CASE WHEN ${vehicles.createdAt} >= ${log.startedAt} AND ${vehicles.createdAt} <= ${endTime} THEN 1 END)::int`,
            updatedVehicles: sql<number>`count(CASE WHEN ${vehicles.updatedAt} >= ${log.startedAt} AND ${vehicles.updatedAt} <= ${endTime} AND ${vehicles.updatedAt} != ${vehicles.createdAt} THEN 1 END)::int`,
          })
          .from(vehicles)
          .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
          .where(
            and(
              sql`${vehicles.scraperName} IS NOT NULL`,
              or(
                and(
                  sql`${vehicles.createdAt} >= ${log.startedAt}`,
                  sql`${vehicles.createdAt} <= ${endTime}`
                ),
                and(
                  sql`${vehicles.updatedAt} >= ${log.startedAt}`,
                  sql`${vehicles.updatedAt} <= ${endTime}`
                )
              )
            )
          )
          .groupBy(vehicles.dealerId, dealers.name)
          .orderBy(desc(sql<number>`count(*)`));
      }

      const details = {
        log,
        dealerStats,
        totalCountBefore: log.totalCountBefore || 0,
        totalCountAfter: log.totalCountAfter || 0,
        soldVehiclesCount: 0,
        summary: {
          totalDealersAffected: dealerStats.length,
          vehiclesCreated: log.vehiclesCreated,
          vehiclesUpdated: log.vehiclesUpdated,
          vehiclesSkipped: log.vehiclesSkipped,
          vehiclesFailed: log.vehiclesFailed,
          vehiclesProcessed: log.vehiclesProcessed,
        }
      };

      res.json(details);
    } catch (error: any) {
      console.error("Error fetching import details:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Delete import log
  app.delete("/api/admin/scraper/import-logs/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const [log] = await db
        .select()
        .from(scraperImportLogs)
        .where(eq(scraperImportLogs.id, id));

      if (!log) {
        return res.status(404).json({ error: "Import log not found" });
      }
      
      // Don't allow deleting running imports
      if (log.status === "running") {
        return res.status(400).json({ error: "Cannot delete a running import. Cancel it first." });
      }

      await db
        .delete(scraperImportLogs)
        .where(eq(scraperImportLogs.id, id));

      console.log(`[SCRAPER IMPORT] Deleted import log: ${id}`);
      res.json({ success: true, message: "Import log deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting import log:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Health check for scraper API
  app.get("/api/admin/scraper/health", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { checkScraperAPIHealth } = await import("./scraper-api-service");
      const health = await checkScraperAPIHealth();
      
      res.json(health);
    } catch (error: any) {
      console.error("Error checking scraper API health:", error);
      res.status(500).json({ 
        error: error.message,
        isHealthy: false,
        mappingsEndpoint: { status: 'error', error: 'Health check failed' },
        inventoryEndpoint: { status: 'error', error: 'Health check failed' },
      });
    }
  });

  // Debug: Sample raw scraper data
  app.get("/api/admin/scraper/sample", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { fetchScraperInventory } = await import("./scraper-api-service");
      const data = await fetchScraperInventory("all", 1);
      
      // Return first vehicle with all its fields
      const sampleVehicle = data.vehicles[0] || null;
      const hasImages = sampleVehicle?.Images_List ? true : false;
      
      res.json({ 
        sampleVehicle,
        hasImages,
        imagesField: sampleVehicle?.Images_List || null,
        availableFields: sampleVehicle ? Object.keys(sampleVehicle) : []
      });
    } catch (error: any) {
      console.error("Error fetching scraper sample:", error);
      res.status(500).json({ 
        error: error.message,
        endpoint: error.endpoint,
        statusCode: error.statusCode,
        details: error.responseBody
      });
    }
  });

  // Start scraper import
  app.post("/api/admin/scraper/import", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { dealer, vertical, limit, offset, dryRun, mode } = req.body;
      const userId = (req.user as any)?.id;
      
      // mode: "fresh" = start from beginning (ignore saved cursors)
      // mode: "resume" = try to resume from last available cursor (even from older imports)
      const forceNew = mode === "fresh";

      // Check for already running imports to prevent concurrent imports
      const [runningImport] = await db
        .select({ id: scraperImportLogs.id })
        .from(scraperImportLogs)
        .where(eq(scraperImportLogs.status, "running"))
        .limit(1);
      
      if (runningImport) {
        return res.status(409).json({ 
          error: "An import is already running. Please wait for it to complete or cancel it first.",
          runningImportId: runningImport.id
        });
      }

      // Create import log record immediately to get importId
      const [importLog] = await db
        .insert(scraperImportLogs)
        .values({
          status: "running",
          startedAt: new Date(),
          vehiclesProcessed: 0,
          vehiclesCreated: 0,
          vehiclesUpdated: 0,
          vehiclesSkipped: 0,
          vehiclesFailed: 0,
          importedBy: userId || null,
          importSettings: {
            dealer,
            vertical: vertical || "rv",
            limit: limit || 500,
            offset,
            dryRun: dryRun || false,
          } as any,
        })
        .returning();

      const importId = importLog.id;

      // Start import as background job - no await, runs independently
      // Pass the importId so the import function can update the existing log record
      importScraperInventory({
        dealer,
        vertical: vertical || "rv",
        limit: limit || 500,
        // Only pass offset if explicitly provided (otherwise use cursor pagination to fetch ALL pages)
        ...(offset !== undefined && { offset }),
        dryRun: dryRun || false,
        userId,
        importId, // Pass the pre-created importId
        forceNew, // If true, start fresh (ignore saved cursors); if false, try to resume
      }).catch((error) => {
        console.error(`[Background Import ${importId}] Failed:`, error);
        // Error is already logged to scraperImportLogs by the import function
      });

      res.json({ 
        importId,
        message: "Import started successfully. You can navigate away - monitor progress at /api/admin/scraper/import-logs/" + importId 
      });
    } catch (error: any) {
      console.error("Error starting import:", error);
      
      // Enhanced error response with diagnostics
      const errorResponse: any = {
        error: error.message,
        type: error.isTimeout ? 'timeout' : 'api_error'
      };
      
      if (error.endpoint) errorResponse.endpoint = error.endpoint;
      if (error.statusCode) errorResponse.statusCode = error.statusCode;
      if (error.statusText) errorResponse.statusText = error.statusText;
      if (error.retryAttempt) errorResponse.retriesAttempted = error.retryAttempt;
      if (error.responseBody) errorResponse.details = error.responseBody.substring(0, 200);
      
      res.status(500).json(errorResponse);
    }
  });

  // Flush all scraped records (batched to avoid timeouts)
  app.delete("/api/admin/scraper/flush", requireAdmin, async (req: Request, res: Response) => {
    try {
      console.log("[SCRAPER FLUSH] Starting batched flush of all scraped records...");
      
      const BATCH_SIZE = 500;
      let totalDeleted = 0;
      let batchNumber = 0;
      
      // Delete in batches to avoid statement timeout
      while (true) {
        batchNumber++;
        
        // First, get IDs to delete in this batch
        const idsToDelete = await db
          .select({ id: vehicles.id })
          .from(vehicles)
          .where(isNotNull(vehicles.scraperName))
          .limit(BATCH_SIZE);
        
        if (idsToDelete.length === 0) {
          break; // No more records to delete
        }
        
        const ids = idsToDelete.map(r => r.id);
        
        // Delete this batch
        await db
          .delete(vehicles)
          .where(inArray(vehicles.id, ids));
        
        totalDeleted += ids.length;
        console.log(`[SCRAPER FLUSH] Batch ${batchNumber}: deleted ${ids.length} vehicles (total: ${totalDeleted})`);
        
        // Small delay to prevent overwhelming the database
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      console.log(`[SCRAPER FLUSH] Successfully deleted ${totalDeleted} scraped vehicles in ${batchNumber} batches`);
      
      // Clear all caches after flush (vehicles, searches, filters, etc.)
      cacheService.invalidateAll();
      
      res.json({
        success: true,
        deletedCount: totalDeleted,
        message: `Successfully deleted ${totalDeleted} scraped vehicles`
      });
    } catch (error: any) {
      console.error("[SCRAPER FLUSH] Error flushing scraped records:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // ========================
  // Model Review Routes
  // ========================

  // List all model reviews (admin)
  app.get("/api/admin/model-reviews", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, status, limit, offset } = req.query;
      const { getModelReviewsForAdmin } = await import("./modelContentGenerator.js");
      
      const result = await getModelReviewsForAdmin({
        vertical: vertical as string | undefined,
        status: status as string | undefined,
        limit: limit ? parseInt(limit as string) : 25,
        offset: offset ? parseInt(offset as string) : 0,
      });
      
      res.json(result);
    } catch (error: any) {
      console.error("Error fetching model reviews:", error);
      res.status(500).json({ error: "Failed to fetch model reviews" });
    }
  });

  // Get available models for content generation (from live inventory)
  // NOTE: This must be registered BEFORE the :id route to avoid matching "available-models" as an ID
  app.get("/api/admin/model-reviews/available-models", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical } = req.query;
      
      if (!vertical) {
        return res.status(400).json({ error: "Vertical is required" });
      }
      
      // Import vertical-specific make tables for manufacturer lookup
      const { rvMakes, boatMakes, cycleMakes, atvMakes, autoMakes, snowmobileMakes } = await import("@shared/schema.js");
      
      // Select the appropriate make table based on vertical
      const makeTableMap: Record<string, any> = {
        rv: rvMakes,
        boat: boatMakes,
        cycle: cycleMakes,
        atv: atvMakes,
        auto: autoMakes,
        snowmobile: snowmobileMakes,
      };
      
      const makeIdFieldMap: Record<string, any> = {
        rv: vehicles.rvMakeId,
        boat: vehicles.boatMakeId,
        cycle: vehicles.cycleMakeId,
        atv: vehicles.atvMakeId,
        auto: vehicles.autoMakeId,
        snowmobile: vehicles.snowmobileMakeId,
      };
      
      const makeTable = makeTableMap[vertical as string];
      const makeIdField = makeIdFieldMap[vertical as string];
      
      // Fetch distinct make/model combinations with manufacturer from normalized tables
      // Group by make/model only (not floorplan) and collect all distinct years
      const inventoryData = await db
        .select({
          manufacturer: makeTable ? makeTable.displayName : sql<string>`NULL`,
          make: vehicles.make,
          model: vehicles.model,
          minYear: sql<number>`MIN(${vehicles.year})::int`,
          maxYear: sql<number>`MAX(${vehicles.year})::int`,
          years: sql<string>`array_to_string(array_agg(DISTINCT ${vehicles.year}::int ORDER BY ${vehicles.year}::int DESC), ',')`,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(vehicles)
        .leftJoin(makeTable, makeTable && makeIdField ? eq(makeIdField, makeTable.id) : sql`false`)
        .where(
          and(
            eq(vehicles.vertical, vertical as string),
            eq(vehicles.isActive, true),
            isNotNull(vehicles.make),
            sql`${vehicles.make} != ''`
          )
        )
        .groupBy(makeTable ? makeTable.displayName : sql`NULL`, vehicles.make, vehicles.model)
        .orderBy(asc(vehicles.make), asc(vehicles.model));
      
      // Format the response - use manufacturer if available, otherwise fall back to make field
      const combinations = inventoryData.map((row, index) => ({
        id: `${row.make}-${row.model || ''}-${index}`,
        manufacturer: row.manufacturer || '',
        make: row.make || '',
        model: row.model || '',
        minYear: row.minYear,
        maxYear: row.maxYear,
        years: row.years ? row.years.split(',').map(y => parseInt(y)).filter(y => !isNaN(y)) : [],
        inventoryCount: row.count,
      }));
      
      res.json(combinations);
    } catch (error: any) {
      console.error("Error fetching available models:", error);
      res.status(500).json({ error: "Failed to fetch available models" });
    }
  });

  // List all generated model reviews (simplified for checking existence)
  app.get("/api/admin/model-reviews/list", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { modelReviews } = await import("@shared/schema.js");
      
      const reviews = await db
        .select({
          vertical: modelReviews.vertical,
          makeSlug: modelReviews.makeSlug,
          modelSlug: modelReviews.modelSlug,
          makeName: modelReviews.makeName,
          modelName: modelReviews.modelName,
        })
        .from(modelReviews);
      
      res.json({ reviews });
    } catch (error: any) {
      console.error("Error fetching model reviews list:", error);
      res.status(500).json({ error: "Failed to fetch model reviews list" });
    }
  });

  // Get single model review (admin)
  app.get("/api/admin/model-reviews/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { modelReviews } = await import("@shared/schema.js");
      const { eq } = await import("drizzle-orm");
      
      const [review] = await db
        .select()
        .from(modelReviews)
        .where(eq(modelReviews.id, id))
        .limit(1);
      
      if (!review) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      res.json(review);
    } catch (error: any) {
      console.error("Error fetching model review:", error);
      res.status(500).json({ error: "Failed to fetch model review" });
    }
  });

  // Generate model review content using AI
  app.post("/api/admin/model-reviews/generate", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { vertical, year, makeName, modelName, regenerate, fillMissingOnly, publishImmediately } = req.body;
      
      if (!vertical || !year || !makeName || !modelName) {
        return res.status(400).json({ 
          error: "Missing required fields: vertical, year, makeName, modelName" 
        });
      }
      
      const { generateModelReview } = await import("./modelContentGenerator.js");
      const result = await generateModelReview(vertical, parseInt(year), makeName, modelName, {
        regenerate: !!regenerate,
        fillMissingOnly: !!fillMissingOnly,
        publishImmediately: !!publishImmediately,
      });
      
      if (!result.success) {
        return res.status(500).json({ 
          error: result.error || "Failed to generate model review" 
        });
      }
      
      res.json({ 
        success: true, 
        reviewId: result.reviewId,
        fieldsUpdated: result.fieldsUpdated,
        message: fillMissingOnly 
          ? `Filled ${result.fieldsUpdated?.length || 0} missing fields`
          : "Model review content generated successfully" 
      });
    } catch (error: any) {
      console.error("Error generating model review:", error);
      res.status(500).json({ error: error.message || "Failed to generate model review" });
    }
  });

  // Update model review (admin)
  app.patch("/api/admin/model-reviews/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const { modelReviews } = await import("@shared/schema.js");
      const { eq } = await import("drizzle-orm");
      
      const [updated] = await db
        .update(modelReviews)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(modelReviews.id, id))
        .returning();
      
      if (!updated) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      res.json(updated);
    } catch (error: any) {
      console.error("Error updating model review:", error);
      res.status(500).json({ error: "Failed to update model review" });
    }
  });

  // Publish model review
  app.post("/api/admin/model-reviews/:id/publish", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { publishModelReview } = await import("./modelContentGenerator.js");
      
      const success = await publishModelReview(id);
      
      if (!success) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      res.json({ success: true, message: "Model review published" });
    } catch (error: any) {
      console.error("Error publishing model review:", error);
      res.status(500).json({ error: "Failed to publish model review" });
    }
  });

  // Unpublish model review
  app.post("/api/admin/model-reviews/:id/unpublish", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { unpublishModelReview } = await import("./modelContentGenerator.js");
      
      const success = await unpublishModelReview(id);
      
      if (!success) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      res.json({ success: true, message: "Model review unpublished" });
    } catch (error: any) {
      console.error("Error unpublishing model review:", error);
      res.status(500).json({ error: "Failed to unpublish model review" });
    }
  });

  // Sync inventory data for model review
  app.post("/api/admin/model-reviews/:id/sync-inventory", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { updateModelReviewInventory } = await import("./modelContentGenerator.js");
      
      await updateModelReviewInventory(id);
      
      res.json({ success: true, message: "Inventory data synced" });
    } catch (error: any) {
      console.error("Error syncing model review inventory:", error);
      res.status(500).json({ error: "Failed to sync inventory data" });
    }
  });

  // Delete model review (admin)
  app.delete("/api/admin/model-reviews/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { modelReviews } = await import("@shared/schema.js");
      const { eq } = await import("drizzle-orm");
      
      const [deleted] = await db
        .delete(modelReviews)
        .where(eq(modelReviews.id, id))
        .returning({ id: modelReviews.id });
      
      if (!deleted) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      res.json({ success: true, message: "Model review deleted" });
    } catch (error: any) {
      console.error("Error deleting model review:", error);
      res.status(500).json({ error: "Failed to delete model review" });
    }
  });

  // Public model review API (used by ModelPage.tsx)
  app.get("/api/model-reviews/:vertical/:makeSlug/:modelSlug", async (req: Request, res: Response) => {
    try {
      const { vertical, makeSlug, modelSlug } = req.params;
      const { modelReviews, manufacturers } = await import("@shared/schema.js");
      const { eq, and, ilike } = await import("drizzle-orm");
      
      const [review] = await db
        .select()
        .from(modelReviews)
        .where(
          and(
            eq(modelReviews.vertical, vertical),
            eq(modelReviews.makeSlug, makeSlug),
            eq(modelReviews.modelSlug, modelSlug)
          )
        )
        .limit(1);
      
      if (!review) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      // Get manufacturer logo - use flexible matching since make names may differ
      // e.g., "Forest River RV" vs "Forest River, Inc."
      const makeSearchTerm = review.makeName
        .replace(/\s+(RV|Inc\.?|LLC|Corp\.?|Co\.?|Manufacturing|Mfg\.?)\s*$/i, '')
        .trim();
      
      const [manufacturer] = await db
        .select({ logoUrl: manufacturers.logoUrl })
        .from(manufacturers)
        .where(sql`LOWER(${manufacturers.name}) LIKE LOWER(${'%' + makeSearchTerm + '%'})`)
        .limit(1);
      
      const manufacturerLogoUrl = manufacturer?.logoUrl || null;
      
      // Get live inventory count for this model
      const inventoryResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vertical, vertical),
            eq(vehicles.isActive, true),
            sql`LOWER(${vehicles.make}) = LOWER(${review.makeName})`,
            sql`LOWER(${vehicles.model}) = LOWER(${review.modelName})`
          )
        );
      
      const inventoryCount = Number(inventoryResult[0]?.count || 0);
      
      // Helper to parse text fields that might contain bullet points into arrays
      const parseTextToArray = (text: string | null): string[] | null => {
        if (!text) return null;
        // If it starts with numbered list like "1." or bullets, split by newlines
        const lines = text.split(/\n/).filter(line => line.trim());
        if (lines.length > 1) {
          return lines.map(line => line.replace(/^[\d]+\.\s*/, '').replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
        }
        return [text];
      };
      
      // Transform the response for the frontend
      res.json({
        id: review.id,
        vertical: review.vertical,
        year: review.year,
        makeSlug: review.makeSlug,
        modelSlug: review.modelSlug,
        makeName: review.makeName,
        modelName: review.modelName,
        status: review.status,
        overview: review.overview,
        keyHighlights: review.keyHighlights || [],
        pros: review.pros || [],
        cons: review.cons || [],
        faq: review.faq || [],
        buyingTips: parseTextToArray(review.buyingTips),
        targetAudience: review.targetAudience,
        competitorComparison: review.competitorComparison,
        valueAssessment: review.valueAssessment,
        commonIssues: review.commonIssues,
        maintenanceNotes: review.maintenanceNotes,
        resaleInsights: review.resaleInsights,
        lifestyleFit: review.lifestyleFit,
        modelHistory: review.modelHistory,
        bestUseCases: review.bestUseCases || [],
        expertTips: review.expertTips || [],
        alternatives: review.alternatives || [],
        inventoryCount,
        priceRangeMin: review.priceRangeMin,
        priceRangeMax: review.priceRangeMax,
        heroImageUrl: review.heroImageUrl,
        galleryImages: review.galleryImages || [],
        featuredVideoUrl: review.featuredVideoUrl,
        videoGallery: review.videoGallery || [],
        manufacturerUrl: review.manufacturerUrl,
        ownerForumLinks: review.ownerForumLinks || [],
        metaTitle: review.metaTitle,
        metaDescription: review.metaDescription,
        generatedAt: review.generatedAt,
        publishedAt: review.publishedAt,
        manufacturerLogoUrl,
      });
    } catch (error: any) {
      console.error("Error fetching public model review:", error);
      res.status(500).json({ error: "Failed to fetch model review" });
    }
  });

  // Public model review inventory API
  app.get("/api/model-reviews/:vertical/:makeSlug/:modelSlug/inventory", async (req: Request, res: Response) => {
    try {
      const { vertical, makeSlug, modelSlug } = req.params;
      const limit = parseInt(req.query.limit as string) || 12;
      const { modelReviews, dealers } = await import("@shared/schema.js");
      const { eq, and, desc } = await import("drizzle-orm");
      
      // First get the review to find the make/model names and year
      const [review] = await db
        .select({ 
          makeName: modelReviews.makeName, 
          modelName: modelReviews.modelName,
          year: modelReviews.year
        })
        .from(modelReviews)
        .where(
          and(
            eq(modelReviews.vertical, vertical),
            eq(modelReviews.makeSlug, makeSlug),
            eq(modelReviews.modelSlug, modelSlug)
          )
        )
        .limit(1);
      
      if (!review) {
        return res.json({ vehicles: [], total: 0 });
      }
      
      // Get matching vehicles with dealer info
      const matchingVehicles = await db
        .select({
          id: vehicles.id,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          advertisedPrice: vehicles.advertisedPrice,
          condition: vehicles.condition,
          mileage: vehicles.mileage,
          imageUrls: vehicles.imageUrls,
          location: vehicles.location,
          dealerName: dealers.name,
          type: vehicles.type,
          floorplan: vehicles.floorplan,
          length: vehicles.length,
          sleeps: vehicles.sleeps,
          weight: vehicles.weight,
          fuelType: vehicles.fuelType,
          engine: vehicles.engine,
          horsepower: vehicles.horsepower,
          transmission: vehicles.transmission,
          driveTrain: vehicles.driveTrain,
          exteriorColor: vehicles.exteriorColor,
          interiorColor: vehicles.interiorColor,
        })
        .from(vehicles)
        .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(
          and(
            eq(vehicles.vertical, vertical),
            eq(vehicles.isActive, true),
            eq(vehicles.year, review.year),
            sql`LOWER(${vehicles.make}) = LOWER(${review.makeName})`,
            sql`LOWER(${vehicles.model}) = LOWER(${review.modelName})`
          )
        )
        .orderBy(desc(vehicles.createdAt))
        .limit(limit);
      
      // Get total count
      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vertical, vertical),
            eq(vehicles.isActive, true),
            eq(vehicles.year, review.year),
            sql`LOWER(${vehicles.make}) = LOWER(${review.makeName})`,
            sql`LOWER(${vehicles.model}) = LOWER(${review.modelName})`
          )
        );
      
      res.json({
        vehicles: matchingVehicles,
        total: Number(countResult[0]?.count || 0),
      });
    } catch (error: any) {
      console.error("Error fetching model review inventory:", error);
      res.status(500).json({ error: "Failed to fetch inventory" });
    }
  });

  // Public model review page
  app.get("/api/:vertical/models/:makeSlug/:modelSlug", async (req: Request, res: Response) => {
    try {
      const { vertical, makeSlug, modelSlug } = req.params;
      const { getModelReview } = await import("./modelContentGenerator.js");
      
      const review = await getModelReview(vertical, makeSlug, modelSlug);
      
      if (!review) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      // Get live inventory count for this model
      const inventoryResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vertical, vertical),
            eq(vehicles.isActive, true),
            sql`LOWER(${vehicles.make}) = LOWER(${review.makeName})`,
            sql`LOWER(${vehicles.model}) = LOWER(${review.modelName})`
          )
        );
      
      const liveInventoryCount = Number(inventoryResult[0]?.count || 0);
      
      res.json({
        ...review,
        liveInventoryCount,
      });
    } catch (error: any) {
      console.error("Error fetching public model review:", error);
      res.status(500).json({ error: "Failed to fetch model review" });
    }
  });

  // Get matching vehicles for model review page
  app.get("/api/:vertical/models/:makeSlug/:modelSlug/vehicles", async (req: Request, res: Response) => {
    try {
      const { vertical, makeSlug, modelSlug } = req.params;
      const { limit = '12', offset = '0' } = req.query;
      const { getModelReview } = await import("./modelContentGenerator.js");
      
      const review = await getModelReview(vertical, makeSlug, modelSlug);
      
      if (!review) {
        return res.status(404).json({ error: "Model review not found" });
      }
      
      const matchingVehicles = await db
        .select()
        .from(vehicles)
        .where(
          and(
            eq(vehicles.vertical, vertical),
            eq(vehicles.isActive, true),
            sql`LOWER(${vehicles.make}) = LOWER(${review.makeName})`,
            sql`LOWER(${vehicles.model}) = LOWER(${review.modelName})`,
            hasValidImages()
          )
        )
        .orderBy(desc(vehicles.createdAt))
        .limit(parseInt(limit as string))
        .offset(parseInt(offset as string));
      
      res.json(matchingVehicles);
    } catch (error: any) {
      console.error("Error fetching model vehicles:", error);
      res.status(500).json({ error: "Failed to fetch model vehicles" });
    }
  });

  // Note: 404 Error Tracking is handled in server/index.ts AFTER Vite middleware
  // to avoid logging Vite asset requests as 404s

  // ========== EMAIL MARKETING ROUTES ==========
  app.use('/api/admin/marketing', marketingRoutes);
  app.use(facebookRoutes);

  // Email tracking routes (must be at root level for tracking pixels/links)
  app.get('/track/open/:token', async (req: Request, res: Response) => {
    try {
      const { token } = req.params;
      const TENANT_ID = '00000000-0000-0000-0000-000000000000';
      
      const result = await db.execute(sql`
        SELECT id, status, opened_at FROM marketing.campaign_recipients 
        WHERE tracking_token = ${token}::uuid AND tenant_id = ${TENANT_ID}
      `);
      
      if (result.rows.length > 0) {
        const recipient = result.rows[0] as any;
        
        if (!recipient.opened_at) {
          await db.execute(sql`
            UPDATE marketing.campaign_recipients 
            SET status = CASE WHEN status = 'sent' THEN 'opened' ELSE status END,
                opened_at = NOW(),
                updated_at = NOW()
            WHERE id = ${recipient.id}::uuid
          `);
          console.log(`[EMAIL TRACKING] Email opened: Token ${token}`);
        }
      }
      
      const transparentPixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );
      
      res.set({
        'Content-Type': 'image/png',
        'Content-Length': transparentPixel.length,
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      });
      
      res.send(transparentPixel);
    } catch (error) {
      console.error('[EMAIL TRACKING] Error tracking open:', error);
      const transparentPixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64'
      );
      res.set('Content-Type', 'image/png');
      res.send(transparentPixel);
    }
  });

  app.get('/track/click/:token', async (req: Request, res: Response) => {
    try {
      const { token } = req.params;
      const { url } = req.query;
      const TENANT_ID = '00000000-0000-0000-0000-000000000000';
      
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: 'Missing url parameter' });
      }
      
      const result = await db.execute(sql`
        SELECT id, status, clicked_at FROM marketing.campaign_recipients 
        WHERE tracking_token = ${token}::uuid AND tenant_id = ${TENANT_ID}
      `);
      
      if (result.rows.length > 0) {
        const recipient = result.rows[0] as any;
        
        if (!recipient.clicked_at) {
          await db.execute(sql`
            UPDATE marketing.campaign_recipients 
            SET status = 'clicked',
                clicked_at = NOW(),
                opened_at = COALESCE(opened_at, NOW()),
                updated_at = NOW()
            WHERE id = ${recipient.id}::uuid
          `);
          console.log(`[EMAIL TRACKING] Link clicked: Token ${token}, URL: ${url}`);
        }
      }
      
      const decodedUrl = decodeURIComponent(url);
      res.redirect(302, decodedUrl);
    } catch (error) {
      console.error('[EMAIL TRACKING] Error tracking click:', error);
      res.status(500).json({ error: 'Failed to track click' });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
