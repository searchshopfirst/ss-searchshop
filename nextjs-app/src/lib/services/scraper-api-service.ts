const SCRAPER_API_BASE = 'https://ss-scraper.replit.app';
const PAGINATED_FEED_URL = `${SCRAPER_API_BASE}/api/feed`;
const FILE_INFO_URL = `${SCRAPER_API_BASE}/api/feed/file-info`;
const DIRECT_URL_ENDPOINT = `${SCRAPER_API_BASE}/api/feed/direct-url`;
const DEFAULT_TIMEOUT = 120000; // 120 seconds for paginated requests (increased for large pages)
const MAX_RETRIES = 30; // Increased retries for extended cold start handling
const RETRY_DELAY_BASE = 3000; // 3 second base delay (API returns retryAfter: 3)
const DEFAULT_PAGE_SIZE = 1000; // Larger page size for faster import
const MAX_PAGE_SIZE = 1000; // Allow full 1000 per page (API supports this)
const INTER_PAGE_DELAY = 200; // Small delay between pages to avoid rate limiting
const COLD_START_MAX_RETRIES = 20; // Extended retries for cold start loading responses
const SERVICE_UNAVAILABLE_DELAY = 10000; // 10 second delay for 503 errors after cold start exhausted

const activeAbortControllers = new Map<string, AbortController>();

// In-memory cache for paginated inventory data
let cachedInventoryData: {
  vehicles: ScraperVehicle[];
  metadata: { totalVehicles: number; exportedAt: string };
  fetchedAt: number;
} | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache

export function createImportAbortController(importId: string): AbortController {
  const existing = activeAbortControllers.get(importId);
  if (existing) {
    existing.abort();
  }
  const controller = new AbortController();
  activeAbortControllers.set(importId, controller);
  return controller;
}

export function abortImportRequests(importId: string): boolean {
  const controller = activeAbortControllers.get(importId);
  if (controller) {
    controller.abort();
    activeAbortControllers.delete(importId);
    console.log(`[SCRAPER API] Aborted requests for import ${importId}`);
    return true;
  }
  return false;
}

export function cleanupImportAbortController(importId: string): void {
  activeAbortControllers.delete(importId);
}

export function clearInventoryCache(): void {
  cachedInventoryData = null;
  console.log(`[SCRAPER API] Inventory cache cleared`);
}

export interface ScraperVehicle {
  vin: string;
  id?: string;
  Make?: string;
  make?: string;
  Model?: string;
  model?: string;
  Year?: string;
  year?: string | number;
  Price?: string;
  price?: string | number;
  'Advertised Price'?: string;
  advertisedPrice?: string | number;
  MSRP?: string;
  msrp?: string | number;
  Stock_Number?: string;
  stockNumber?: string;
  Source_URL?: string;
  sourceUrl?: string;
  Images?: string;
  images?: string;
  Dealer_Name?: string;
  dealerName?: string;
  Body_Style?: string;
  bodyStyle?: string;
  Type?: string;
  type?: string;
  Description?: string;
  description?: string;
  Condition?: string;
  condition?: string;
  Mileage?: string;
  mileage?: string | number;
  [key: string]: any;
}

export interface ScraperInventoryResponse {
  vehicles: ScraperVehicle[];
  total: number;
  limit: number;
  offset: number;
  nextCursor?: string | null;
  metadata?: { totalVehicles: number; exportedAt: string };
}

interface PaginatedFeedResponse {
  vehicles: ScraperVehicle[];
  pagination: {
    total: number;
    returned: number;
    nextCursor: string | null;
    hasMore: boolean;
  };
  metadata: {
    fetchedAt: string;
    durationMs: number;
  };
}

interface ScraperAPIError extends Error {
  endpoint?: string;
  statusCode?: number;
  statusText?: string;
  responseBody?: string;
  isTimeout?: boolean;
  isCancelled?: boolean;
  retryAttempt?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout: number = DEFAULT_TIMEOUT,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  const externalAbortHandler = () => controller.abort();
  if (externalSignal) {
    externalSignal.addEventListener('abort', externalAbortHandler);
  }

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', externalAbortHandler);
    }
    return response;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', externalAbortHandler);
    }
    if (error.name === 'AbortError') {
      if (externalSignal?.aborted) {
        const cancelError = new Error('Request cancelled by user') as ScraperAPIError;
        cancelError.isCancelled = true;
        cancelError.endpoint = url;
        throw cancelError;
      }
      const timeoutError = new Error(`Request timeout after ${timeout}ms`) as ScraperAPIError;
      timeoutError.isTimeout = true;
      timeoutError.endpoint = url;
      throw timeoutError;
    }
    throw error;
  }
}

async function fetchPaginatedPage(
  offset: number = 0,
  limit: number = DEFAULT_PAGE_SIZE,
  abortSignal?: AbortSignal
): Promise<PaginatedFeedResponse> {
  const url = new URL(PAGINATED_FEED_URL);
  url.searchParams.set('limit', String(Math.min(limit, MAX_PAGE_SIZE)));
  url.searchParams.set('offset', String(offset));

  let lastError: ScraperAPIError | null = null;
  let coldStartRetries = 0;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    if (abortSignal?.aborted) {
      const cancelError = new Error('Request cancelled by user') as ScraperAPIError;
      cancelError.isCancelled = true;
      throw cancelError;
    }

    try {
      console.log(`[SCRAPER API] Attempt ${attempt}/${MAX_RETRIES}: Fetching page from ${url.toString()}`);

      const response = await fetchWithTimeout(url.toString(), {
        headers: { 'Accept': 'application/json' },
      }, DEFAULT_TIMEOUT, abortSignal);

      // Handle 503 cold start response
      if (response.status === 503) {
        const responseText = await response.text().catch(() => '{}');
        let retryAfter = 3; // Default retry delay
        
        try {
          const coldStartData = JSON.parse(responseText);
          if (coldStartData.loading === true) {
            retryAfter = coldStartData.retryAfter || 3;
            coldStartRetries++;
            
            if (coldStartRetries <= COLD_START_MAX_RETRIES) {
              console.log(`[SCRAPER API] Server warming up (cold start ${coldStartRetries}/${COLD_START_MAX_RETRIES}), retrying in ${retryAfter}s...`);
              await sleep(retryAfter * 1000);
              continue;
            }
          }
        } catch {
          // Not JSON, treat as regular 503
        }
        
        console.warn(`[SCRAPER API] Server starting up (503), waiting ${SERVICE_UNAVAILABLE_DELAY / 1000}s before retry (attempt ${attempt}/${MAX_RETRIES})...`);
        await sleep(SERVICE_UNAVAILABLE_DELAY);
        continue;
      }

      if (!response.ok) {
        const responseText = await response.text().catch(() => 'Unable to read response body');
        const error = new Error(`Paginated feed error: ${response.status} ${response.statusText}`) as ScraperAPIError;
        error.endpoint = url.toString();
        error.statusCode = response.status;
        error.statusText = response.statusText;
        error.responseBody = responseText.substring(0, 500);
        error.retryAttempt = attempt;

        // Don't retry 4xx client errors
        if (response.status >= 400 && response.status < 500) {
          console.error(`[SCRAPER API] Client error (${response.status}), not retrying:`, error.responseBody);
          throw error;
        }

        lastError = error;

        if (attempt < MAX_RETRIES) {
          const baseDelay = Math.min(RETRY_DELAY_BASE * Math.pow(2, attempt - 1), 10000);
          const jitter = Math.random() * 1000;
          const delay = baseDelay + jitter;
          console.warn(`[SCRAPER API] Server error (${response.status}), retrying in ${Math.round(delay)}ms (attempt ${attempt}/${MAX_RETRIES})...`);
          await sleep(delay);
          continue;
        }

        throw error;
      }

      const data: PaginatedFeedResponse = await response.json();
      
      // Check for loading response in successful 200 response (shouldn't happen but be safe)
      if ((data as any).loading === true) {
        const retryAfter = (data as any).retryAfter || 3;
        coldStartRetries++;
        
        if (coldStartRetries <= COLD_START_MAX_RETRIES) {
          console.log(`[SCRAPER API] Server still loading, retrying in ${retryAfter}s...`);
          await sleep(retryAfter * 1000);
          continue;
        }
      }
      
      console.log(`[SCRAPER API] Page fetched: ${data.pagination.returned} vehicles (total: ${data.pagination.total}, hasMore: ${data.pagination.hasMore})`);

      return data;
    } catch (error: any) {
      lastError = error as ScraperAPIError;
      lastError.retryAttempt = attempt;

      if (error.isCancelled) {
        console.log(`[SCRAPER API] Request cancelled by user, not retrying`);
        throw error;
      }

      if (error.isTimeout) {
        console.error(`[SCRAPER API] Request timeout on attempt ${attempt}/${MAX_RETRIES}`);
        if (attempt < MAX_RETRIES) {
          const baseDelay = Math.min(RETRY_DELAY_BASE * Math.pow(2, attempt - 1), 10000);
          const jitter = Math.random() * 1000;
          const delay = baseDelay + jitter;
          console.log(`[SCRAPER API] Retrying after timeout in ${Math.round(delay)}ms...`);
          await sleep(delay);
          continue;
        }
      }

      if (attempt === MAX_RETRIES || (!lastError.isTimeout && !lastError.statusCode)) {
        throw lastError;
      }

      const baseDelay = Math.min(RETRY_DELAY_BASE * Math.pow(2, attempt - 1), 10000);
      const jitter = Math.random() * 1000;
      const delay = baseDelay + jitter;
      console.log(`[SCRAPER API] Retrying in ${Math.round(delay)}ms...`);
      await sleep(delay);
    }
  }

  throw lastError || new Error('Unknown error during paginated feed fetch');
}

async function fetchAllPaginatedInventory(
  abortSignal?: AbortSignal,
  onProgress?: (fetched: number, total: number) => void
): Promise<{
  vehicles: ScraperVehicle[];
  metadata: { totalVehicles: number; exportedAt: string };
}> {
  // Check cache first
  if (cachedInventoryData && (Date.now() - cachedInventoryData.fetchedAt) < CACHE_TTL) {
    console.log(`[SCRAPER API] Using cached inventory data (${cachedInventoryData.vehicles.length} vehicles)`);
    return {
      vehicles: cachedInventoryData.vehicles,
      metadata: cachedInventoryData.metadata,
    };
  }

  const allVehicles: ScraperVehicle[] = [];
  let offset = 0;
  let totalInDatabase = 0;
  let hasMore = true;
  let pageNum = 0;

  console.log(`[SCRAPER API] Starting full paginated inventory fetch (limit=${DEFAULT_PAGE_SIZE})...`);

  while (hasMore) {
    if (abortSignal?.aborted) {
      const cancelError = new Error('Request cancelled by user') as ScraperAPIError;
      cancelError.isCancelled = true;
      throw cancelError;
    }

    pageNum++;
    const page = await fetchPaginatedPage(offset, DEFAULT_PAGE_SIZE, abortSignal);
    
    allVehicles.push(...page.vehicles);
    totalInDatabase = page.pagination.total;
    hasMore = page.pagination.hasMore;
    offset += page.pagination.returned;

    if (onProgress) {
      onProgress(allVehicles.length, totalInDatabase);
    }

    console.log(`[SCRAPER API] Page ${pageNum}: fetched ${allVehicles.length}/${totalInDatabase} vehicles`);

    // Add delay between pages to be nice to the API
    if (hasMore && INTER_PAGE_DELAY > 0) {
      await sleep(INTER_PAGE_DELAY);
    }
  }

  console.log(`[SCRAPER API] Completed: fetched ${allVehicles.length} vehicles total from ${pageNum} pages`);

  const metadata = {
    totalVehicles: allVehicles.length,
    exportedAt: new Date().toISOString(),
  };

  // Cache the data
  cachedInventoryData = {
    vehicles: allVehicles,
    metadata,
    fetchedAt: Date.now(),
  };

  return { vehicles: allVehicles, metadata };
}

/**
 * Fetch a single page of vehicles directly from the API (streaming mode).
 * This does NOT cache the entire dataset - it fetches one page at a time.
 */
export async function fetchScraperInventory(
  dealer?: string,
  limit: number = 100,
  offset: number = 0,
  abortSignal?: AbortSignal,
  onProgress?: (fetched: number, total: number) => void
): Promise<ScraperInventoryResponse> {
  // Streaming mode: Fetch directly from the API one page at a time
  
  const pageLimit = Math.min(limit, MAX_PAGE_SIZE);
  
  console.log(`[SCRAPER API] Fetching page directly (offset: ${offset}, limit: ${pageLimit})`);
  
  const page = await fetchPaginatedPage(offset, pageLimit, abortSignal);
  
  let vehicles = page.vehicles;
  
  // Filter by dealer if specified (on this page only)
  if (dealer) {
    vehicles = vehicles.filter(v => {
      const dealerName = v.dealerName || v.Dealer_Name || '';
      return dealerName.toLowerCase().includes(dealer.toLowerCase());
    });
  }
  
  const nextCursor = page.pagination.nextCursor;
  
  console.log(`[SCRAPER API] Returning ${vehicles.length} vehicles (hasMore: ${page.pagination.hasMore})`);
  
  return {
    vehicles,
    total: page.pagination.total,
    limit: pageLimit,
    offset,
    nextCursor,
    metadata: {
      totalVehicles: page.pagination.total,
      exportedAt: new Date().toISOString(),
    },
  };
}

export async function fetchScraperFieldMappings(): Promise<{ mappings: any[] }> {
  console.log(`[SCRAPER API] Field mappings not available with paginated feed - using default mappings`);
  
  return {
    mappings: [
      { sourceField: 'vin', targetField: 'vin' },
      { sourceField: 'Make', targetField: 'make' },
      { sourceField: 'Model', targetField: 'model' },
      { sourceField: 'Year', targetField: 'year' },
      { sourceField: 'Advertised Price', targetField: 'price' },
      { sourceField: 'MSRP', targetField: 'msrp' },
      { sourceField: 'Stock_Number', targetField: 'stockNumber' },
      { sourceField: 'Images', targetField: 'images' },
      { sourceField: 'Dealer_Name', targetField: 'dealerName' },
      { sourceField: 'Description', targetField: 'description' },
      { sourceField: 'Condition', targetField: 'condition' },
      { sourceField: 'Type', targetField: 'type' },
      { sourceField: 'Mileage', targetField: 'mileage' },
      { sourceField: 'Source_URL', targetField: 'sourceUrl' },
    ]
  };
}

/**
 * Direct URL response from the scraper API.
 * This provides a signed URL to Google Cloud Storage that bypasses the app entirely.
 */
export interface DirectUrlResponse {
  exists: boolean;
  directUrl?: string;
  expiresIn?: string;
  note?: string;
  error?: string;
}

/**
 * Fetch a signed direct URL to the inventory feed from Google Cloud Storage.
 * This bypasses the app entirely and avoids cold start delays.
 * The URL is valid for 1 hour.
 */
export async function fetchDirectFeedUrl(): Promise<DirectUrlResponse> {
  console.log(`[SCRAPER API] Fetching direct URL from ${DIRECT_URL_ENDPOINT}...`);
  
  try {
    const response = await fetchWithTimeout(DIRECT_URL_ENDPOINT, {
      headers: { 'Accept': 'application/json' },
    }, 15000); // Short timeout since this should be fast
    
    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      console.error(`[SCRAPER API] Direct URL request failed: ${response.status} ${response.statusText}`);
      return {
        exists: false,
        error: `${response.status} ${response.statusText}: ${errorText}`,
      };
    }
    
    const data: DirectUrlResponse = await response.json();
    
    if (data.exists && data.directUrl) {
      console.log(`[SCRAPER API] Got direct URL (expires in: ${data.expiresIn || 'unknown'})`);
    } else {
      console.warn(`[SCRAPER API] Direct URL not available: ${data.error || 'Feed does not exist'}`);
    }
    
    return data;
  } catch (error: any) {
    console.error(`[SCRAPER API] Failed to fetch direct URL:`, error.message);
    return {
      exists: false,
      error: error.isTimeout ? 'Request timeout' : error.message,
    };
  }
}

/**
 * Fetch inventory using the direct Google Cloud Storage URL.
 * This is more reliable than the paginated API as it bypasses the app entirely.
 */
export async function fetchInventoryViaDirectUrl(
  abortSignal?: AbortSignal,
  onProgress?: (fetched: number, total: number) => void
): Promise<{
  vehicles: ScraperVehicle[];
  metadata: { totalVehicles: number; exportedAt: string };
} | null> {
  // Check cache first
  if (cachedInventoryData && (Date.now() - cachedInventoryData.fetchedAt) < CACHE_TTL) {
    console.log(`[SCRAPER API] Using cached inventory data (${cachedInventoryData.vehicles.length} vehicles)`);
    return {
      vehicles: cachedInventoryData.vehicles,
      metadata: cachedInventoryData.metadata,
    };
  }

  // Get the direct URL
  const directUrlResponse = await fetchDirectFeedUrl();
  
  if (!directUrlResponse.exists || !directUrlResponse.directUrl) {
    console.error(`[SCRAPER API] Direct URL not available, falling back to paginated API`);
    return null; // Caller should fall back to paginated API
  }
  
  console.log(`[SCRAPER API] Downloading feed from Google Cloud Storage...`);
  
  try {
    const response = await fetchWithTimeout(directUrlResponse.directUrl, {
      headers: { 'Accept': 'application/json' },
    }, 120000, abortSignal); // 2 minute timeout for large download
    
    if (!response.ok) {
      console.error(`[SCRAPER API] GCS download failed: ${response.status} ${response.statusText}`);
      return null;
    }
    
    const data = await response.json();
    
    // Handle different response formats
    let vehicles: ScraperVehicle[] = [];
    let exportedAt = new Date().toISOString();
    
    if (Array.isArray(data)) {
      vehicles = data;
    } else if (data.vehicles && Array.isArray(data.vehicles)) {
      vehicles = data.vehicles;
      if (data.metadata?.exportedAt) {
        exportedAt = data.metadata.exportedAt;
      } else if (data.exportedAt) {
        exportedAt = data.exportedAt;
      }
    } else if (data.data && Array.isArray(data.data)) {
      vehicles = data.data;
    }
    
    console.log(`[SCRAPER API] Downloaded ${vehicles.length} vehicles from GCS`);
    
    if (onProgress) {
      onProgress(vehicles.length, vehicles.length);
    }
    
    const metadata = {
      totalVehicles: vehicles.length,
      exportedAt,
    };
    
    // Cache the data
    cachedInventoryData = {
      vehicles,
      metadata,
      fetchedAt: Date.now(),
    };
    
    return { vehicles, metadata };
  } catch (error: any) {
    if (error.isCancelled) {
      throw error;
    }
    console.error(`[SCRAPER API] GCS download error:`, error.message);
    return null;
  }
}

export async function checkScraperAPIHealth(): Promise<{
  isHealthy: boolean;
  feedEndpoint: { status: 'ok' | 'error'; statusCode?: number; error?: string; vehicleCount?: number; exportedAt?: string; fileSize?: string };
  directUrlEndpoint: { status: 'ok' | 'error'; available?: boolean; expiresIn?: string; error?: string };
  apiUrl: string;
  directUrlAvailable: boolean;
}> {
  const result: {
    isHealthy: boolean;
    feedEndpoint: { status: 'ok' | 'error'; statusCode?: number; error?: string; vehicleCount?: number; exportedAt?: string; fileSize?: string };
    directUrlEndpoint: { status: 'ok' | 'error'; available?: boolean; expiresIn?: string; error?: string };
    apiUrl: string;
    directUrlAvailable: boolean;
  } = {
    isHealthy: false,
    feedEndpoint: { status: 'ok' },
    directUrlEndpoint: { status: 'ok' },
    apiUrl: PAGINATED_FEED_URL,
    directUrlAvailable: false,
  };

  try {
    // First check the direct URL endpoint (fastest, most reliable)
    console.log(`[SCRAPER API] Checking direct URL endpoint...`);
    const directUrlResponse = await fetchDirectFeedUrl();
    
    if (directUrlResponse.exists && directUrlResponse.directUrl) {
      result.directUrlEndpoint = {
        status: 'ok',
        available: true,
        expiresIn: directUrlResponse.expiresIn,
      };
      result.directUrlAvailable = true;
      result.isHealthy = true;
      console.log(`[SCRAPER API] Direct URL endpoint available (expires in: ${directUrlResponse.expiresIn})`);
    } else {
      result.directUrlEndpoint = {
        status: 'error',
        available: false,
        error: directUrlResponse.error || 'Feed not available',
      };
    }

    // Also check the file-info endpoint for metadata
    console.log(`[SCRAPER API] Checking health via file-info endpoint...`);
    const fileInfoResponse = await fetchWithTimeout(FILE_INFO_URL, {
      headers: { 'Accept': 'application/json' },
    }, 10000);

    let fileSize = 'Unknown';
    let exportedAt = 'Unknown';
    
    if (fileInfoResponse.ok) {
      const fileInfo = await fileInfoResponse.json();
      if (fileInfo.exists) {
        fileSize = fileInfo.sizeMB || 'Unknown';
        exportedAt = fileInfo.updated || 'Unknown';
      }
    }

    // Then test the paginated endpoint with a small request
    console.log(`[SCRAPER API] Testing paginated endpoint...`);
    const testResponse = await fetchWithTimeout(`${PAGINATED_FEED_URL}?limit=1&includeIncomplete=true`, {
      headers: { 'Accept': 'application/json' },
    }, 10000);

    if (testResponse.ok) {
      const data: PaginatedFeedResponse = await testResponse.json();
      
      result.feedEndpoint = { 
        status: 'ok', 
        statusCode: testResponse.status,
        vehicleCount: data.pagination.total,
        exportedAt,
        fileSize,
      };
      result.isHealthy = true;
      
      console.log(`[SCRAPER API] Health check passed: ${data.pagination.total} vehicles in database, file size: ${fileSize}, updated: ${exportedAt}`);
    } else {
      result.feedEndpoint = {
        status: 'error',
        statusCode: testResponse.status,
        error: `${testResponse.status} ${testResponse.statusText}`
      };
    }
  } catch (error: any) {
    result.feedEndpoint = {
      status: 'error',
      error: error.isTimeout ? 'Request timeout' : error.message
    };
  }

  return result;
}
