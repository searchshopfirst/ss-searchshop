import NodeCache from 'node-cache';

export interface APIHealthMetrics {
  serviceName: string;
  endpoint: string;
  totalCalls: number;
  successCalls: number;
  errorCalls: number;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  lastSuccess?: Date;
  lastError?: Date;
  lastErrorMessage?: string;
  rateLimit?: {
    limit: number;
    used: number;
    resetTime?: Date;
  };
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
}

interface APICallRecord {
  serviceName: string;
  success: boolean;
  responseTime: number;
  timestamp: Date;
  errorMessage?: string;
}

// In-memory storage for API metrics
const apiMetrics = new Map<string, APIHealthMetrics>();
const recentCalls = new Map<string, APICallRecord[]>();
const MAX_RECENT_CALLS = 100; // Keep last 100 calls per service

// Rate limit tracking (resets daily)
const rateLimitCache = new NodeCache({ stdTTL: 86400, checkperiod: 3600 }); // 24 hours

// Known external services
export const EXTERNAL_SERVICES = {
  IP_GEOLOCATION: 'IP Geolocation API',
  SCRAPER_API: 'External Scraper API',
  GEMINI_AI: 'Google Gemini AI',
} as const;

export function trackAPICall(
  serviceName: string,
  endpoint: string,
  success: boolean,
  responseTime: number,
  errorMessage?: string
): void {
  const key = `${serviceName}:${endpoint}`;
  
  // Record the call
  const callRecord: APICallRecord = {
    serviceName,
    success,
    responseTime,
    timestamp: new Date(),
    errorMessage,
  };
  
  // Store in recent calls
  const calls = recentCalls.get(key) || [];
  calls.unshift(callRecord);
  if (calls.length > MAX_RECENT_CALLS) {
    calls.pop();
  }
  recentCalls.set(key, calls);
  
  // Update metrics
  const existing = apiMetrics.get(key);
  
  if (existing) {
    const totalTime = (existing.avgResponseTime * existing.totalCalls) + responseTime;
    existing.totalCalls++;
    existing.successCalls += success ? 1 : 0;
    existing.errorCalls += success ? 0 : 1;
    existing.avgResponseTime = Math.round(totalTime / existing.totalCalls);
    existing.maxResponseTime = Math.max(existing.maxResponseTime, responseTime);
    existing.minResponseTime = Math.min(existing.minResponseTime, responseTime);
    
    if (success) {
      existing.lastSuccess = new Date();
    } else {
      existing.lastError = new Date();
      existing.lastErrorMessage = errorMessage;
    }
    
    // Update status based on recent performance
    existing.status = calculateHealthStatus(key);
  } else {
    apiMetrics.set(key, {
      serviceName,
      endpoint,
      totalCalls: 1,
      successCalls: success ? 1 : 0,
      errorCalls: success ? 0 : 1,
      avgResponseTime: responseTime,
      maxResponseTime: responseTime,
      minResponseTime: responseTime,
      lastSuccess: success ? new Date() : undefined,
      lastError: success ? undefined : new Date(),
      lastErrorMessage: success ? undefined : errorMessage,
      status: success ? 'healthy' : 'down',
    });
  }
}

function calculateHealthStatus(key: string): 'healthy' | 'degraded' | 'down' | 'unknown' {
  const calls = recentCalls.get(key) || [];
  if (calls.length === 0) return 'unknown';
  
  // Look at last 20 calls (or all if less than 20)
  const recentCallsToCheck = calls.slice(0, 20);
  const successRate = recentCallsToCheck.filter(c => c.success).length / recentCallsToCheck.length;
  
  if (successRate >= 0.95) return 'healthy';
  if (successRate >= 0.7) return 'degraded';
  return 'down';
}

export function trackRateLimit(
  serviceName: string,
  limit: number,
  used: number,
  resetTime?: Date
): void {
  const key = `${serviceName}:ratelimit`;
  rateLimitCache.set(key, { limit, used, resetTime });
  
  // Update metrics with rate limit info
  for (const [metricKey, metric] of apiMetrics.entries()) {
    if (metricKey.startsWith(serviceName)) {
      metric.rateLimit = { limit, used, resetTime };
    }
  }
}

export function incrementRateLimitUsage(serviceName: string): void {
  const key = `${serviceName}:ratelimit`;
  const current = rateLimitCache.get<{ limit: number; used: number; resetTime?: Date }>(key);
  
  if (current) {
    const updated = {
      ...current,
      used: current.used + 1,
    };
    rateLimitCache.set(key, updated);
    
    // Update all metrics for this service
    for (const [metricKey, metric] of apiMetrics.entries()) {
      if (metricKey.startsWith(serviceName)) {
        metric.rateLimit = updated;
      }
    }
  }
}

export function getAPIHealthMetrics(): APIHealthMetrics[] {
  const metrics = Array.from(apiMetrics.values());
  
  // Sort by service name, then endpoint
  return metrics.sort((a, b) => {
    if (a.serviceName !== b.serviceName) {
      return a.serviceName.localeCompare(b.serviceName);
    }
    return a.endpoint.localeCompare(b.endpoint);
  });
}

export function getServiceSummary(): Record<string, {
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
  totalCalls: number;
  errorRate: number;
  avgResponseTime: number;
}> {
  const summary: Record<string, {
    status: 'healthy' | 'degraded' | 'down' | 'unknown';
    totalCalls: number;
    errorRate: number;
    avgResponseTime: number;
  }> = {};
  
  for (const metric of apiMetrics.values()) {
    if (!summary[metric.serviceName]) {
      summary[metric.serviceName] = {
        status: metric.status,
        totalCalls: 0,
        errorRate: 0,
        avgResponseTime: 0,
      };
    }
    
    const service = summary[metric.serviceName];
    service.totalCalls += metric.totalCalls;
    
    // Calculate weighted average response time
    const totalTime = service.avgResponseTime * (service.totalCalls - metric.totalCalls) + 
                     metric.avgResponseTime * metric.totalCalls;
    service.avgResponseTime = Math.round(totalTime / service.totalCalls);
    
    // Update worst status
    const statusPriority = { down: 3, degraded: 2, healthy: 1, unknown: 0 };
    if (statusPriority[metric.status] > statusPriority[service.status]) {
      service.status = metric.status;
    }
  }
  
  // Calculate error rates
  for (const [serviceName, service] of Object.entries(summary)) {
    const serviceMetrics = Array.from(apiMetrics.values())
      .filter(m => m.serviceName === serviceName);
    
    const totalErrors = serviceMetrics.reduce((sum, m) => sum + m.errorCalls, 0);
    const totalCalls = serviceMetrics.reduce((sum, m) => sum + m.totalCalls, 0);
    
    service.errorRate = totalCalls > 0 ? totalErrors / totalCalls : 0;
  }
  
  return summary;
}

export function resetAPIHealthMetrics(): void {
  apiMetrics.clear();
  recentCalls.clear();
  rateLimitCache.flushAll();
}

// Helper function to wrap external API calls with monitoring
export async function monitoredAPICall<T>(
  serviceName: string,
  endpoint: string,
  apiCall: () => Promise<T>
): Promise<T> {
  const startTime = Date.now();
  
  try {
    const result = await apiCall();
    const responseTime = Date.now() - startTime;
    trackAPICall(serviceName, endpoint, true, responseTime);
    return result;
  } catch (error) {
    const responseTime = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);
    trackAPICall(serviceName, endpoint, false, responseTime, errorMessage);
    throw error;
  }
}
