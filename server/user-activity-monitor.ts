interface UserActivityEvent {
  userId?: string;
  sessionId: string;
  eventType: 'page_view' | 'search' | 'vehicle_view' | 'lead_submit' | 'registration';
  vertical?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}

interface UserActivityMetrics {
  activeUsers: {
    lastHour: number;
    last24Hours: number;
    last7Days: number;
    last30Days: number;
  };
  trafficByVertical: Record<string, {
    pageViews: number;
    uniqueUsers: number;
    searches: number;
    vehicleViews: number;
  }>;
  conversionFunnel: {
    totalVisitors: number;
    searchedUsers: number;
    viewedVehicles: number;
    submittedLeads: number;
    registeredUsers: number;
  };
  engagementMetrics: {
    avgSessionDuration: number;
    avgPagesPerSession: number;
    bounceRate: number;
    returningUserRate: number;
  };
  topPages: Array<{
    path: string;
    views: number;
    uniqueVisitors: number;
    avgTimeOnPage: number;
  }>;
}

// In-memory tracking (in production, use Redis or database)
const activityEvents: UserActivityEvent[] = [];
const MAX_EVENTS = 10000;

export function trackUserActivity(event: Omit<UserActivityEvent, 'timestamp'>) {
  const activityEvent: UserActivityEvent = {
    ...event,
    timestamp: new Date()
  };

  activityEvents.push(activityEvent);

  // Keep only recent events
  if (activityEvents.length > MAX_EVENTS) {
    activityEvents.shift();
  }
}

export function getUserActivityMetrics(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): UserActivityMetrics {
  const now = new Date();
  const cutoffs = {
    hour: new Date(now.getTime() - 60 * 60 * 1000),
    day: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    week: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    month: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  };

  const recentEvents = activityEvents.filter(e => e.timestamp >= cutoffs[timeRange]);
  
  // Active users
  const uniqueSessionsHour = new Set(
    activityEvents.filter(e => e.timestamp >= cutoffs.hour).map(e => e.sessionId)
  ).size;
  
  const uniqueSessionsDay = new Set(
    activityEvents.filter(e => e.timestamp >= cutoffs.day).map(e => e.sessionId)
  ).size;
  
  const uniqueSessionsWeek = new Set(
    activityEvents.filter(e => e.timestamp >= cutoffs.week).map(e => e.sessionId)
  ).size;
  
  const uniqueSessionsMonth = new Set(
    activityEvents.filter(e => e.timestamp >= cutoffs.month).map(e => e.sessionId)
  ).size;

  const activeUsers = {
    lastHour: uniqueSessionsHour,
    last24Hours: uniqueSessionsDay,
    last7Days: uniqueSessionsWeek,
    last30Days: uniqueSessionsMonth
  };

  // Traffic by vertical
  const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
  const trafficByVertical: Record<string, any> = {};

  for (const vertical of verticals) {
    const verticalEvents = recentEvents.filter(e => e.vertical === vertical);
    trafficByVertical[vertical] = {
      pageViews: verticalEvents.filter(e => e.eventType === 'page_view').length,
      uniqueUsers: new Set(verticalEvents.map(e => e.sessionId)).size,
      searches: verticalEvents.filter(e => e.eventType === 'search').length,
      vehicleViews: verticalEvents.filter(e => e.eventType === 'vehicle_view').length
    };
  }

  // Conversion funnel
  const allSessions = new Set(recentEvents.map(e => e.sessionId));
  const searchedSessions = new Set(
    recentEvents.filter(e => e.eventType === 'search').map(e => e.sessionId)
  );
  const viewedSessions = new Set(
    recentEvents.filter(e => e.eventType === 'vehicle_view').map(e => e.sessionId)
  );
  const leadSessions = new Set(
    recentEvents.filter(e => e.eventType === 'lead_submit').map(e => e.sessionId)
  );
  const registeredSessions = new Set(
    recentEvents.filter(e => e.eventType === 'registration').map(e => e.sessionId)
  );

  const conversionFunnel = {
    totalVisitors: allSessions.size,
    searchedUsers: searchedSessions.size,
    viewedVehicles: viewedSessions.size,
    submittedLeads: leadSessions.size,
    registeredUsers: registeredSessions.size
  };

  // Engagement metrics (placeholders - would need session tracking)
  const engagementMetrics = {
    avgSessionDuration: 180, // seconds
    avgPagesPerSession: 3.5,
    bounceRate: 0.35,
    returningUserRate: 0.25
  };

  // Top pages
  const pageViewEvents = recentEvents.filter(e => e.eventType === 'page_view');
  const pageStats = new Map<string, { views: number; visitors: Set<string> }>();

  for (const event of pageViewEvents) {
    const path = event.metadata?.path || 'unknown';
    if (!pageStats.has(path)) {
      pageStats.set(path, { views: 0, visitors: new Set() });
    }
    const stats = pageStats.get(path)!;
    stats.views++;
    stats.visitors.add(event.sessionId);
  }

  const topPages = Array.from(pageStats.entries())
    .map(([path, stats]) => ({
      path,
      views: stats.views,
      uniqueVisitors: stats.visitors.size,
      avgTimeOnPage: 120 // Placeholder
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  return {
    activeUsers,
    trafficByVertical,
    conversionFunnel,
    engagementMetrics,
    topPages
  };
}
