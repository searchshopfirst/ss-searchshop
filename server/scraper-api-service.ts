import type { Request, Response } from "express";

const SCRAPER_API_URL = 'https://ss-scraper.replit.app';
const SCRAPER_API_KEY = process.env.SCRAPER_API_KEY;
const DEFAULT_TIMEOUT = 30000; // 30 seconds
const MAX_RETRIES = 3;
const RETRY_DELAY_BASE = 1000; // 1 second base delay

// Track active abort controllers for imports
const activeImportAbortControllers = new Map<string, AbortController>();

/**
 * Create an abort controller for an import that can be triggered externally
 */
export function createImportAbortController(importId: string): AbortController {
  // Clean up any existing controller
  const existing = activeImportAbortControllers.get(importId);
  if (existing) {
    existing.abort();
  }
  
  const controller = new AbortController();
  activeImportAbortControllers.set(importId, controller);
  return controller;
}

/**
 * Abort an active import's API requests
 */
export function abortImportRequests(importId: string): boolean {
  const controller = activeImportAbortControllers.get(importId);
  if (controller) {
    controller.abort();
    activeImportAbortControllers.delete(importId);
    console.log(`[SCRAPER API] Aborted requests for import ${importId}`);
    return true;
  }
  return false;
}

/**
 * Clean up abort controller for an import
 */
export function cleanupImportAbortController(importId: string): void {
  activeImportAbortControllers.delete(importId);
}

interface ScraperVehicle {
  vin: string;
  Make?: string;
  Model?: string;
  Year?: string;
  Price?: string;
  Stock_Number?: string;
  Source_URL?: string;
  Images?: string; // Changed from Images_List to match API
  Dealer_Name?: string;
  Body_Style?: string;
  Description?: string;
  MSRP?: string;
  Condition?: string;
  [key: string]: any; // Allow other fields
}

interface ScraperInventoryResponse {
  vehicles: ScraperVehicle[];
  total: number;
  limit: number;
  offset: number;
  nextCursor?: string | null; // Cursor for next page (new cursor-based pagination)
}

interface ScraperFieldMapping {
  id: string;
  scraper_id: string;
  scraper_name: string;
  source_field: string;
  standard_field: string;
  custom_field_name: string | null;
  transformation: string | null;
}

interface ScraperMappingsResponse {
  mappings: ScraperFieldMapping[];
}

interface ScraperAPIError extends Error {
  endpoint?: string;
  statusCode?: number;
  statusText?: string;
  responseBody?: string;
  isTimeout?: boolean;
  retryAttempt?: number;
}

/**
 * Sleep utility for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Fetch with timeout and optional external abort signal
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout: number = DEFAULT_TIMEOUT,
  externalSignal?: AbortSignal
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // If external signal is provided, abort when it aborts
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
      // Check if it was cancelled externally vs timeout
      if (externalSignal?.aborted) {
        const cancelError = new Error('Request cancelled by user') as ScraperAPIError;
        (cancelError as any).isCancelled = true;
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

/**
 * Fetch vehicle inventory from the scraper API with retry logic
 * Supports both cursor-based (recommended) and offset-based pagination
 */
export async function fetchScraperInventory(
  dealer?: string,
  limit: number = 500, // Increased default to 500 for optimal performance
  offset?: number,
  cursor?: string | null,
  abortSignal?: AbortSignal
): Promise<ScraperInventoryResponse> {
  if (!SCRAPER_API_KEY) {
    throw new Error('SCRAPER_API_KEY environment variable is not set');
  }

  const params = new URLSearchParams({
    limit: limit.toString(),
  });

  // Use cursor-based pagination if cursor is provided (recommended)
  if (cursor) {
    params.append('cursor', cursor);
  } else if (offset !== undefined) {
    // Fall back to offset-based pagination (backward compatibility)
    params.append('offset', offset.toString());
  }

  if (dealer) {
    params.append('dealer', dealer);
  }

  const url = `${SCRAPER_API_URL}/api/public/inventory/feed?${params}`;

  let lastError: ScraperAPIError | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    // Check if aborted before each attempt
    if (abortSignal?.aborted) {
      const cancelError = new Error('Request cancelled by user') as ScraperAPIError;
      (cancelError as any).isCancelled = true;
      throw cancelError;
    }
    
    try {
      const paginationType = cursor ? 'cursor' : (offset !== undefined ? 'offset' : 'none');
      console.log(`[SCRAPER API] Attempt ${attempt}/${MAX_RETRIES}: Fetching inventory (dealer: ${dealer || 'all'}, limit: ${limit}, pagination: ${paginationType})`);

      const response = await fetchWithTimeout(url, {
        headers: {
          'x-api-key': SCRAPER_API_KEY,
        },
      }, DEFAULT_TIMEOUT, abortSignal);

      if (!response.ok) {
        const responseText = await response.text().catch(() => 'Unable to read response body');
        
        const error = new Error(`Scraper API error: ${response.status} ${response.statusText}`) as ScraperAPIError;
        error.endpoint = url;
        error.statusCode = response.status;
        error.statusText = response.statusText;
        error.responseBody = responseText.substring(0, 500); // First 500 chars
        error.retryAttempt = attempt;
        
        // Don't retry on client errors (4xx)
        if (response.status >= 400 && response.status < 500) {
          console.error(`[SCRAPER API] Client error (${response.status}), not retrying:`, error.responseBody);
          throw error;
        }
        
        lastError = error;
        
        if (attempt < MAX_RETRIES) {
          const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1); // Exponential backoff
          console.warn(`[SCRAPER API] Server error (${response.status}), retrying in ${delay}ms...`);
          await sleep(delay);
          continue;
        }
        
        throw error;
      }

      const data = await response.json();
      
      // Extract next cursor from response header (for cursor-based pagination)
      const nextCursor = response.headers.get('X-Next-Cursor');
      
      console.log(`[SCRAPER API] Success: Retrieved ${Array.isArray(data) ? data.length : 'unknown'} vehicles${nextCursor ? ', more pages available' : ''}`);
      
      // The API returns an array directly, not an object with vehicles property
      // Wrap it in the expected format
      if (Array.isArray(data)) {
        return {
          vehicles: data,
          total: data.length,
          limit,
          offset: offset || 0,
          nextCursor,
        };
      }
      
      // If it's already in the expected format, add cursor if not present
      return {
        ...data,
        nextCursor,
      };
      
    } catch (error: any) {
      lastError = error as ScraperAPIError;
      lastError.retryAttempt = attempt;
      
      // Don't retry if cancelled
      if ((error as any).isCancelled) {
        console.log(`[SCRAPER API] Request cancelled by user, not retrying`);
        throw error;
      }
      
      if (error.isTimeout) {
        console.error(`[SCRAPER API] Request timeout on attempt ${attempt}/${MAX_RETRIES}`);
        if (attempt < MAX_RETRIES) {
          const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
          console.log(`[SCRAPER API] Retrying after timeout in ${delay}ms...`);
          await sleep(delay);
          continue;
        }
      }
      
      // If it's not a retry-able error, throw immediately
      if (attempt === MAX_RETRIES || (!lastError.isTimeout && !lastError.statusCode)) {
        throw lastError;
      }
      
      // Otherwise retry with exponential backoff
      const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
      console.log(`[SCRAPER API] Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }

  // If we exhausted all retries, throw the last error
  throw lastError || new Error('Unknown error during scraper API fetch');
}

/**
 * Fetch field mappings from the scraper API with retry logic
 */
export async function fetchScraperFieldMappings(): Promise<ScraperMappingsResponse> {
  if (!SCRAPER_API_KEY) {
    throw new Error('SCRAPER_API_KEY environment variable is not set');
  }

  const url = `${SCRAPER_API_URL}/api/public/inventory/feed/mappings`;
  let lastError: ScraperAPIError | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      console.log(`[SCRAPER API] Attempt ${attempt}/${MAX_RETRIES}: Fetching field mappings`);

      const response = await fetchWithTimeout(url, {
        headers: {
          'x-api-key': SCRAPER_API_KEY,
        },
      }, DEFAULT_TIMEOUT);

      if (!response.ok) {
        const responseText = await response.text().catch(() => 'Unable to read response body');
        
        const error = new Error(`Scraper API error: ${response.status} ${response.statusText}`) as ScraperAPIError;
        error.endpoint = url;
        error.statusCode = response.status;
        error.statusText = response.statusText;
        error.responseBody = responseText.substring(0, 500);
        error.retryAttempt = attempt;
        
        // Don't retry on client errors (4xx)
        if (response.status >= 400 && response.status < 500) {
          console.error(`[SCRAPER API] Client error (${response.status}), not retrying`);
          throw error;
        }
        
        lastError = error;
        
        if (attempt < MAX_RETRIES) {
          const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
          console.warn(`[SCRAPER API] Server error (${response.status}), retrying in ${delay}ms...`);
          await sleep(delay);
          continue;
        }
        
        throw error;
      }

      const data = await response.json();
      console.log(`[SCRAPER API] Success: Retrieved field mappings`);
      return data;
      
    } catch (error: any) {
      lastError = error as ScraperAPIError;
      lastError.retryAttempt = attempt;
      
      if (error.isTimeout && attempt < MAX_RETRIES) {
        const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
        console.log(`[SCRAPER API] Retrying after timeout in ${delay}ms...`);
        await sleep(delay);
        continue;
      }
      
      if (attempt === MAX_RETRIES) {
        throw lastError;
      }
      
      const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
      console.log(`[SCRAPER API] Retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }

  throw lastError || new Error('Unknown error fetching field mappings');
}

/**
 * Get unique dealer names from scraper API
 */
export async function getScraperDealerNames(): Promise<string[]> {
  try {
    // Fetch a sample of vehicles to get dealer names
    const data = await fetchScraperInventory(undefined, 1000, 0);
    
    // Guard against missing vehicles array
    if (!data || !Array.isArray(data.vehicles)) {
      console.warn('No vehicles data returned from scraper API');
      return [];
    }
    
    // Extract unique dealer names
    const dealerNames = new Set<string>();
    data.vehicles.forEach(vehicle => {
      if (vehicle.Dealer_Name) {
        dealerNames.add(vehicle.Dealer_Name);
      }
    });
    
    return Array.from(dealerNames).sort();
  } catch (error) {
    console.error('Error fetching scraper dealer names:', error);
    return [];
  }
}

/**
 * Health check for scraper API - tests both endpoints
 */
export async function checkScraperAPIHealth(): Promise<{
  isHealthy: boolean;
  mappingsEndpoint: {
    status: 'ok' | 'error';
    statusCode?: number;
    error?: string;
  };
  inventoryEndpoint: {
    status: 'ok' | 'error';
    statusCode?: number;
    error?: string;
  };
  apiUrl: string;
  hasApiKey: boolean;
}> {
  const result: {
    isHealthy: boolean;
    mappingsEndpoint: { status: 'ok' | 'error'; statusCode?: number; error?: string };
    inventoryEndpoint: { status: 'ok' | 'error'; statusCode?: number; error?: string };
    apiUrl: string;
    hasApiKey: boolean;
  } = {
    isHealthy: false,
    mappingsEndpoint: { status: 'ok' },
    inventoryEndpoint: { status: 'ok' },
    apiUrl: SCRAPER_API_URL,
    hasApiKey: !!SCRAPER_API_KEY,
  };

  if (!SCRAPER_API_KEY) {
    result.mappingsEndpoint = { 
      status: 'error', 
      error: 'SCRAPER_API_KEY not configured' 
    };
    result.inventoryEndpoint = { 
      status: 'error', 
      error: 'SCRAPER_API_KEY not configured' 
    };
    return result;
  }

  // Test mappings endpoint (usually more reliable)
  try {
    const mappingsUrl = `${SCRAPER_API_URL}/api/public/inventory/feed/mappings`;
    const mappingsResponse = await fetchWithTimeout(mappingsUrl, {
      headers: { 'x-api-key': SCRAPER_API_KEY },
    }, 15000); // 15 second timeout for health check

    if (mappingsResponse.ok) {
      result.mappingsEndpoint = { status: 'ok', statusCode: mappingsResponse.status };
    } else {
      result.mappingsEndpoint = { 
        status: 'error', 
        statusCode: mappingsResponse.status,
        error: `${mappingsResponse.status} ${mappingsResponse.statusText}`
      };
    }
  } catch (error: any) {
    result.mappingsEndpoint = { 
      status: 'error', 
      error: error.isTimeout ? 'Request timeout' : error.message 
    };
  }

  // Test inventory endpoint (can take up to 30 seconds on first request)
  try {
    const inventoryUrl = `${SCRAPER_API_URL}/api/public/inventory/feed?limit=1`;
    const inventoryResponse = await fetchWithTimeout(inventoryUrl, {
      headers: { 'x-api-key': SCRAPER_API_KEY },
    }, 35000); // 35 second timeout - inventory can take up to 30 seconds

    if (inventoryResponse.ok) {
      result.inventoryEndpoint = { status: 'ok', statusCode: inventoryResponse.status };
    } else {
      result.inventoryEndpoint = { 
        status: 'error', 
        statusCode: inventoryResponse.status,
        error: `${inventoryResponse.status} ${inventoryResponse.statusText}`
      };
    }
  } catch (error: any) {
    result.inventoryEndpoint = { 
      status: 'error', 
      error: error.isTimeout ? 'Request timeout' : error.message 
    };
  }

  // API is healthy if both endpoints are OK
  result.isHealthy = 
    result.mappingsEndpoint.status === 'ok' && 
    result.inventoryEndpoint.status === 'ok';

  return result;
}
