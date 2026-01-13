import { Request, Response, NextFunction } from 'express';

interface EndpointMetrics {
  path: string;
  method: string;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  callCount: number;
  lastCalled: Date;
  slowCallCount: number; // Calls over 500ms
  isCached: boolean;
  cachingRecommendation?: string;
}

// In-memory storage for endpoint metrics
const endpointMetrics = new Map<string, EndpointMetrics>();
const SLOW_THRESHOLD_MS = 500; // Consider caching if avg > 500ms
const FREQUENT_THRESHOLD = 10; // Consider caching if called > 10 times

// List of paths that are already cached
const CACHED_PATHS = new Set([
  '/api/location/detect',
  '/api/vehicles/inventory-counts',
  '/api/search/autocomplete',
  '/api/stats/platform',
  '/api/dealers/featured',
]);

export function performanceMonitorMiddleware(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();
  const path = req.route?.path || req.path;
  const method = req.method;
  
  // Only track GET requests (we don't cache mutations)
  if (method !== 'GET') {
    return next();
  }
  
  // Skip static assets and health checks
  if (path.includes('.') || path === '/health' || path.startsWith('/assets')) {
    return next();
  }

  // Capture the original end function
  const originalEnd = res.end;
  
  // Override res.end to capture response time
  res.end = function(this: Response, ...args: any[]): Response {
    const responseTime = Date.now() - startTime;
    const key = `${method}:${path}`;
    
    // Update metrics
    const existing = endpointMetrics.get(key);
    const isCached = CACHED_PATHS.has(path) || path.includes('/api/admin/cache-stats');
    
    if (existing) {
      const totalTime = (existing.avgResponseTime * existing.callCount) + responseTime;
      existing.callCount++;
      existing.avgResponseTime = Math.round(totalTime / existing.callCount);
      existing.maxResponseTime = Math.max(existing.maxResponseTime, responseTime);
      existing.minResponseTime = Math.min(existing.minResponseTime, responseTime);
      existing.lastCalled = new Date();
      if (responseTime > SLOW_THRESHOLD_MS) {
        existing.slowCallCount++;
      }
      existing.isCached = isCached;
    } else {
      endpointMetrics.set(key, {
        path,
        method,
        avgResponseTime: responseTime,
        maxResponseTime: responseTime,
        minResponseTime: responseTime,
        callCount: 1,
        lastCalled: new Date(),
        slowCallCount: responseTime > SLOW_THRESHOLD_MS ? 1 : 0,
        isCached,
      });
    }
    
    // Apply the original end function
    return originalEnd.apply(this, args);
  };
  
  next();
}

export function getCachingRecommendations(): EndpointMetrics[] {
  const recommendations: EndpointMetrics[] = [];
  
  for (const [key, metrics] of endpointMetrics.entries()) {
    // Skip already cached endpoints
    if (metrics.isCached) {
      continue;
    }
    
    let recommendation = '';
    let priority = 0;
    
    // High priority: Slow AND frequent
    if (metrics.avgResponseTime > SLOW_THRESHOLD_MS && metrics.callCount > FREQUENT_THRESHOLD) {
      recommendation = `🔴 HIGH: Slow (${metrics.avgResponseTime}ms avg) + Frequent (${metrics.callCount} calls)`;
      priority = 3;
    }
    // Medium priority: Either slow OR frequent
    else if (metrics.avgResponseTime > SLOW_THRESHOLD_MS) {
      recommendation = `🟡 MEDIUM: Slow response time (${metrics.avgResponseTime}ms avg)`;
      priority = 2;
    }
    else if (metrics.callCount > FREQUENT_THRESHOLD) {
      recommendation = `🟡 MEDIUM: High traffic (${metrics.callCount} calls)`;
      priority = 2;
    }
    // Low priority: Getting slower
    else if (metrics.slowCallCount > 0) {
      recommendation = `🟢 LOW: Some slow calls (${metrics.slowCallCount}/${metrics.callCount} > 500ms)`;
      priority = 1;
    }
    
    if (recommendation) {
      recommendations.push({
        ...metrics,
        cachingRecommendation: recommendation,
      });
    }
  }
  
  // Sort by priority (highest first)
  return recommendations.sort((a, b) => {
    const priorityA = a.cachingRecommendation?.startsWith('🔴') ? 3 : 
                     a.cachingRecommendation?.startsWith('🟡') ? 2 : 1;
    const priorityB = b.cachingRecommendation?.startsWith('🔴') ? 3 : 
                     b.cachingRecommendation?.startsWith('🟡') ? 2 : 1;
    return priorityB - priorityA;
  });
}

export function getAllEndpointMetrics(): EndpointMetrics[] {
  return Array.from(endpointMetrics.values())
    .sort((a, b) => b.callCount - a.callCount); // Sort by most called
}

export function resetPerformanceMetrics() {
  endpointMetrics.clear();
}
