interface ErrorEvent {
  type: 'server' | 'frontend' | 'api';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  stack?: string;
  endpoint?: string;
  userId?: string;
  sessionId?: string;
  userAgent?: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

interface ErrorTrackingMetrics {
  errorRate: {
    lastHour: number;
    last24Hours: number;
    last7Days: number;
  };
  errorsBySeverity: Record<string, number>;
  errorsByType: Record<string, number>;
  recentErrors: Array<{
    type: string;
    severity: string;
    message: string;
    endpoint?: string;
    count: number;
    firstSeen: Date;
    lastSeen: Date;
  }>;
  topFailingEndpoints: Array<{
    endpoint: string;
    errorCount: number;
    lastError: Date;
  }>;
  externalAPIErrors: Array<{
    service: string;
    errorCount: number;
    lastError: string;
    timestamp: Date;
  }>;
}

// In-memory tracking
const errorEvents: ErrorEvent[] = [];
const MAX_ERROR_EVENTS = 2000;

export function trackError(event: Omit<ErrorEvent, 'timestamp'>) {
  const errorEvent: ErrorEvent = {
    ...event,
    timestamp: new Date()
  };

  errorEvents.push(errorEvent);

  // Keep only recent errors
  if (errorEvents.length > MAX_ERROR_EVENTS) {
    errorEvents.shift();
  }

  // Log critical errors immediately
  if (event.severity === 'critical') {
    console.error(`[CRITICAL ERROR] ${event.type}: ${event.message}`, event.stack);
  }
}

export function getErrorMetrics(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): ErrorTrackingMetrics {
  const now = new Date();
  const cutoffs = {
    hour: new Date(now.getTime() - 60 * 60 * 1000),
    day: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    week: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    month: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  };

  const recentErrors = errorEvents.filter(e => e.timestamp >= cutoffs[timeRange]);

  // Error rate over time
  const hourlyErrors = errorEvents.filter(e => e.timestamp >= cutoffs.hour).length;
  const dailyErrors = errorEvents.filter(e => e.timestamp >= cutoffs.day).length;
  const weeklyErrors = errorEvents.filter(e => e.timestamp >= cutoffs.week).length;

  const errorRate = {
    lastHour: hourlyErrors,
    last24Hours: dailyErrors,
    last7Days: weeklyErrors
  };

  // Errors by severity
  const errorsBySeverity: Record<string, number> = {
    low: recentErrors.filter(e => e.severity === 'low').length,
    medium: recentErrors.filter(e => e.severity === 'medium').length,
    high: recentErrors.filter(e => e.severity === 'high').length,
    critical: recentErrors.filter(e => e.severity === 'critical').length
  };

  // Errors by type
  const errorsByType: Record<string, number> = {
    server: recentErrors.filter(e => e.type === 'server').length,
    frontend: recentErrors.filter(e => e.type === 'frontend').length,
    api: recentErrors.filter(e => e.type === 'api').length
  };

  // Group similar errors
  const errorGroups = new Map<string, { errors: ErrorEvent[]; firstSeen: Date; lastSeen: Date }>();
  
  for (const error of recentErrors) {
    const key = `${error.type}:${error.message.substring(0, 100)}`;
    if (!errorGroups.has(key)) {
      errorGroups.set(key, { errors: [], firstSeen: error.timestamp, lastSeen: error.timestamp });
    }
    const group = errorGroups.get(key)!;
    group.errors.push(error);
    if (error.timestamp < group.firstSeen) group.firstSeen = error.timestamp;
    if (error.timestamp > group.lastSeen) group.lastSeen = error.timestamp;
  }

  const recentErrorsList = Array.from(errorGroups.entries())
    .map(([key, group]) => ({
      type: group.errors[0].type,
      severity: group.errors[0].severity,
      message: group.errors[0].message,
      endpoint: group.errors[0].endpoint,
      count: group.errors.length,
      firstSeen: group.firstSeen,
      lastSeen: group.lastSeen
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  // Top failing endpoints
  const endpointErrors = new Map<string, { count: number; lastError: Date }>();
  
  for (const error of recentErrors.filter(e => e.endpoint)) {
    const endpoint = error.endpoint!;
    if (!endpointErrors.has(endpoint)) {
      endpointErrors.set(endpoint, { count: 0, lastError: error.timestamp });
    }
    const stats = endpointErrors.get(endpoint)!;
    stats.count++;
    if (error.timestamp > stats.lastError) stats.lastError = error.timestamp;
  }

  const topFailingEndpoints = Array.from(endpointErrors.entries())
    .map(([endpoint, stats]) => ({
      endpoint,
      errorCount: stats.count,
      lastError: stats.lastError
    }))
    .sort((a, b) => b.errorCount - a.errorCount)
    .slice(0, 10);

  // External API errors
  const apiErrors = recentErrors.filter(e => e.type === 'api');
  const serviceErrors = new Map<string, { count: number; lastError: string; timestamp: Date }>();

  for (const error of apiErrors) {
    const service = error.metadata?.service || 'unknown';
    if (!serviceErrors.has(service)) {
      serviceErrors.set(service, { count: 0, lastError: error.message, timestamp: error.timestamp });
    }
    const stats = serviceErrors.get(service)!;
    stats.count++;
    if (error.timestamp > stats.timestamp) {
      stats.lastError = error.message;
      stats.timestamp = error.timestamp;
    }
  }

  const externalAPIErrors = Array.from(serviceErrors.entries())
    .map(([service, stats]) => ({
      service,
      errorCount: stats.count,
      lastError: stats.lastError,
      timestamp: stats.timestamp
    }))
    .sort((a, b) => b.errorCount - a.errorCount);

  return {
    errorRate,
    errorsBySeverity,
    errorsByType,
    recentErrors: recentErrorsList,
    topFailingEndpoints,
    externalAPIErrors
  };
}
