interface SecurityEvent {
  type: 'failed_login' | 'rate_limit' | 'suspicious_activity' | 'unauthorized_access' | 'sql_injection_attempt' | 'xss_attempt';
  severity: 'low' | 'medium' | 'high' | 'critical';
  ip: string;
  userId?: string;
  endpoint?: string;
  userAgent?: string;
  details: string;
  timestamp: Date;
}

interface SecurityMetrics {
  threatLevel: 'low' | 'medium' | 'high' | 'critical';
  failedLogins: {
    total: number;
    uniqueIPs: number;
    recentAttempts: Array<{
      ip: string;
      attempts: number;
      lastAttempt: Date;
      usernames: string[];
    }>;
  };
  rateLimitViolations: {
    total: number;
    byEndpoint: Record<string, number>;
    topOffenders: Array<{
      ip: string;
      violations: number;
      endpoints: string[];
    }>;
  };
  suspiciousPatterns: Array<{
    type: string;
    description: string;
    count: number;
    severity: string;
    firstSeen: Date;
    lastSeen: Date;
  }>;
  blockedIPs: Array<{
    ip: string;
    reason: string;
    blockedAt: Date;
    expiresAt?: Date;
  }>;
  securityScore: number; // 0-100
}

// In-memory tracking
const securityEvents: SecurityEvent[] = [];
const MAX_SECURITY_EVENTS = 5000;
const blockedIPs = new Map<string, { reason: string; blockedAt: Date; expiresAt?: Date }>();

export function trackSecurityEvent(event: Omit<SecurityEvent, 'timestamp'>) {
  const securityEvent: SecurityEvent = {
    ...event,
    timestamp: new Date()
  };

  securityEvents.push(securityEvent);

  // Keep only recent events
  if (securityEvents.length > MAX_SECURITY_EVENTS) {
    securityEvents.shift();
  }

  // Auto-block IPs with excessive failed logins (>10 in 5 minutes)
  if (event.type === 'failed_login') {
    const recentFailures = securityEvents.filter(
      e => e.type === 'failed_login' && 
      e.ip === event.ip && 
      e.timestamp.getTime() > Date.now() - 5 * 60 * 1000
    );

    if (recentFailures.length >= 10 && !blockedIPs.has(event.ip)) {
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      blockedIPs.set(event.ip, {
        reason: 'Excessive failed login attempts',
        blockedAt: new Date(),
        expiresAt
      });
      console.warn(`[SECURITY] Auto-blocked IP ${event.ip} for excessive failed logins`);
    }
  }

  // Log critical security events
  if (event.severity === 'critical') {
    console.error(`[CRITICAL SECURITY] ${event.type}: ${event.details} from ${event.ip}`);
  }
}

export function isIPBlocked(ip: string): boolean {
  const block = blockedIPs.get(ip);
  if (!block) return false;
  
  // Check if block expired
  if (block.expiresAt && block.expiresAt < new Date()) {
    blockedIPs.delete(ip);
    return false;
  }
  
  return true;
}

export function getSecurityMetrics(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): SecurityMetrics {
  const now = new Date();
  const cutoffs = {
    hour: new Date(now.getTime() - 60 * 60 * 1000),
    day: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    week: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    month: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  };

  const recentEvents = securityEvents.filter(e => e.timestamp >= cutoffs[timeRange]);

  // Failed login tracking
  const failedLoginEvents = recentEvents.filter(e => e.type === 'failed_login');
  const loginsByIP = new Map<string, { attempts: number; lastAttempt: Date; usernames: Set<string> }>();

  for (const event of failedLoginEvents) {
    if (!loginsByIP.has(event.ip)) {
      loginsByIP.set(event.ip, { attempts: 0, lastAttempt: event.timestamp, usernames: new Set() });
    }
    const stats = loginsByIP.get(event.ip)!;
    stats.attempts++;
    if (event.timestamp > stats.lastAttempt) stats.lastAttempt = event.timestamp;
    if (event.details) stats.usernames.add(event.details);
  }

  const failedLogins = {
    total: failedLoginEvents.length,
    uniqueIPs: loginsByIP.size,
    recentAttempts: Array.from(loginsByIP.entries())
      .map(([ip, stats]) => ({
        ip,
        attempts: stats.attempts,
        lastAttempt: stats.lastAttempt,
        usernames: Array.from(stats.usernames)
      }))
      .sort((a, b) => b.attempts - a.attempts)
      .slice(0, 20)
  };

  // Rate limit violations
  const rateLimitEvents = recentEvents.filter(e => e.type === 'rate_limit');
  const violationsByEndpoint: Record<string, number> = {};
  const violationsByIP = new Map<string, { violations: number; endpoints: Set<string> }>();

  for (const event of rateLimitEvents) {
    const endpoint = event.endpoint || 'unknown';
    violationsByEndpoint[endpoint] = (violationsByEndpoint[endpoint] || 0) + 1;

    if (!violationsByIP.has(event.ip)) {
      violationsByIP.set(event.ip, { violations: 0, endpoints: new Set() });
    }
    const stats = violationsByIP.get(event.ip)!;
    stats.violations++;
    stats.endpoints.add(endpoint);
  }

  const rateLimitViolations = {
    total: rateLimitEvents.length,
    byEndpoint: violationsByEndpoint,
    topOffenders: Array.from(violationsByIP.entries())
      .map(([ip, stats]) => ({
        ip,
        violations: stats.violations,
        endpoints: Array.from(stats.endpoints)
      }))
      .sort((a, b) => b.violations - a.violations)
      .slice(0, 10)
  };

  // Suspicious patterns
  const patternTypes = ['sql_injection_attempt', 'xss_attempt', 'suspicious_activity', 'unauthorized_access'];
  const patterns = patternTypes.map(type => {
    const events = recentEvents.filter(e => e.type === type as any);
    if (events.length === 0) return null;

    return {
      type,
      description: events[0].details,
      count: events.length,
      severity: events[0].severity,
      firstSeen: events[events.length - 1].timestamp,
      lastSeen: events[0].timestamp
    };
  }).filter(p => p !== null) as any[];

  // Blocked IPs
  const blockedIPsList = Array.from(blockedIPs.entries())
    .map(([ip, block]) => ({
      ip,
      reason: block.reason,
      blockedAt: block.blockedAt,
      expiresAt: block.expiresAt
    }))
    .filter(block => !block.expiresAt || block.expiresAt > now);

  // Calculate threat level
  const criticalEvents = recentEvents.filter(e => e.severity === 'critical').length;
  const highEvents = recentEvents.filter(e => e.severity === 'high').length;
  
  let threatLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';
  if (criticalEvents > 0) threatLevel = 'critical';
  else if (highEvents > 5) threatLevel = 'high';
  else if (highEvents > 0 || failedLogins.total > 20) threatLevel = 'medium';

  // Security score (100 = perfect)
  let securityScore = 100;
  securityScore -= Math.min(criticalEvents * 20, 40);
  securityScore -= Math.min(highEvents * 5, 30);
  securityScore -= Math.min(failedLogins.total * 0.5, 20);
  securityScore -= Math.min(rateLimitViolations.total * 0.2, 10);
  securityScore = Math.max(0, securityScore);

  return {
    threatLevel,
    failedLogins,
    rateLimitViolations,
    suspiciousPatterns: patterns,
    blockedIPs: blockedIPsList,
    securityScore: Math.round(securityScore)
  };
}
