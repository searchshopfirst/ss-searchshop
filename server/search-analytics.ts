import NodeCache from 'node-cache';
import { storage } from './storage';

export interface SearchQueryInput {
  query: string;
  filters: Record<string, any>;
  vertical: string;
  resultCount: number;
  timestamp: Date;
  userId?: string;
  sessionId: string;
  clickedVehicleId?: string;
  ipAddress?: string;
  userAgent?: string;
  referer?: string;
  searchType?: 'standard' | 'ai' | 'autocomplete';
}

export interface SearchAnalytics {
  // Zero-result searches
  zeroResultSearches: Array<{
    query: string;
    filters: Record<string, any>;
    vertical: string;
    count: number;
    lastSearched: Date;
  }>;
  
  // Top search terms
  topSearchTerms: Array<{
    term: string;
    count: number;
    avgResults: number;
  }>;
  
  // Popular filters
  popularFilters: Array<{
    filterName: string;
    filterValue: string;
    count: number;
    vertical: string;
  }>;
  
  // Search-to-detail CTR
  searchToDetailCTR: {
    totalSearches: number;
    searchesWithClicks: number;
    clickThroughRate: number;
    avgTimeToClick: number;
  };
  
  // Vertical breakdown
  searchesByVertical: Record<string, {
    totalSearches: number;
    avgResults: number;
    zeroResultRate: number;
  }>;
}

interface SearchRecord {
  query: string;
  filters: Record<string, any>;
  vertical: string;
  resultCount: number;
  timestamp: Date;
  userId?: string;
  sessionId: string;
}

interface ClickRecord {
  sessionId: string;
  vehicleId: string;
  timestamp: Date;
}

// In-memory storage for search analytics
const searchRecords: SearchRecord[] = [];
const clickRecords: ClickRecord[] = [];
const MAX_RECORDS = 10000; // Keep last 10,000 searches

// Cache analytics for 5 minutes
const analyticsCache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

export async function trackSearch(searchQuery: SearchQueryInput): Promise<string | null> {
  const record: SearchRecord = {
    query: searchQuery.query,
    filters: searchQuery.filters,
    vertical: searchQuery.vertical,
    resultCount: searchQuery.resultCount,
    timestamp: searchQuery.timestamp,
    userId: searchQuery.userId,
    sessionId: searchQuery.sessionId,
  };
  
  searchRecords.unshift(record);
  
  // Keep only recent searches
  if (searchRecords.length > MAX_RECORDS) {
    searchRecords.pop();
  }
  
  // Invalidate cache
  analyticsCache.flushAll();
  
  // Only persist to database if there's an actual keyword search (not filter-only)
  // Filter-only searches are still tracked in memory for aggregated analytics
  const hasKeywordQuery = searchQuery.query && searchQuery.query.trim().length > 0;
  
  if (!hasKeywordQuery) {
    return null; // Skip database persistence for filter-only searches
  }
  
  // Persist to database (async, don't block the response)
  let searchId: string | null = null;
  try {
    const dbRecord = await storage.createSearchQuery({
      query: searchQuery.query || null,
      vertical: searchQuery.vertical,
      filters: searchQuery.filters,
      resultCount: searchQuery.resultCount,
      userId: searchQuery.userId || null,
      sessionId: searchQuery.sessionId,
      ipAddress: searchQuery.ipAddress || null,
      userAgent: searchQuery.userAgent || null,
      referer: searchQuery.referer || null,
      searchType: searchQuery.searchType || 'standard',
    });
    searchId = dbRecord.id;
  } catch (error) {
    console.error('[Search Analytics] Failed to persist search query to database:', error);
  }
  
  return searchId;
}

export function trackVehicleClick(sessionId: string, vehicleId: string): void {
  clickRecords.unshift({
    sessionId,
    vehicleId,
    timestamp: new Date(),
  });
  
  // Keep only recent clicks
  if (clickRecords.length > MAX_RECORDS) {
    clickRecords.pop();
  }
  
  // Invalidate cache
  analyticsCache.flushAll();
}

export function getSearchAnalytics(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): SearchAnalytics {
  const cacheKey = `analytics:${timeRange}`;
  const cached = analyticsCache.get<SearchAnalytics>(cacheKey);
  if (cached) {
    return cached;
  }
  
  // Calculate time cutoff
  const now = new Date();
  const cutoffTime = new Date();
  switch (timeRange) {
    case 'hour':
      cutoffTime.setHours(now.getHours() - 1);
      break;
    case 'day':
      cutoffTime.setDate(now.getDate() - 1);
      break;
    case 'week':
      cutoffTime.setDate(now.getDate() - 7);
      break;
    case 'month':
      cutoffTime.setMonth(now.getMonth() - 1);
      break;
  }
  
  // Filter records by time range
  const recentSearches = searchRecords.filter(r => r.timestamp >= cutoffTime);
  const recentClicks = clickRecords.filter(r => r.timestamp >= cutoffTime);
  
  // Calculate zero-result searches
  const zeroResultMap = new Map<string, { count: number; filters: Record<string, any>; vertical: string; lastSearched: Date }>();
  
  for (const search of recentSearches) {
    if (search.resultCount === 0 && search.query) {
      const key = `${search.vertical}:${search.query}`;
      const existing = zeroResultMap.get(key);
      if (existing) {
        existing.count++;
        existing.lastSearched = search.timestamp > existing.lastSearched ? search.timestamp : existing.lastSearched;
      } else {
        zeroResultMap.set(key, {
          count: 1,
          filters: search.filters,
          vertical: search.vertical,
          lastSearched: search.timestamp,
        });
      }
    }
  }
  
  const zeroResultSearches = Array.from(zeroResultMap.entries())
    .map(([key, data]) => ({
      query: key.split(':')[1],
      filters: data.filters,
      vertical: data.vertical,
      count: data.count,
      lastSearched: data.lastSearched,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 50); // Top 50
  
  // Calculate top search terms
  const searchTermMap = new Map<string, { count: number; totalResults: number }>();
  
  for (const search of recentSearches) {
    if (search.query) {
      const existing = searchTermMap.get(search.query);
      if (existing) {
        existing.count++;
        existing.totalResults += search.resultCount;
      } else {
        searchTermMap.set(search.query, {
          count: 1,
          totalResults: search.resultCount,
        });
      }
    }
  }
  
  const topSearchTerms = Array.from(searchTermMap.entries())
    .map(([term, data]) => ({
      term,
      count: data.count,
      avgResults: Math.round(data.totalResults / data.count),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20); // Top 20
  
  // Calculate popular filters
  const filterMap = new Map<string, { count: number; vertical: string }>();
  
  for (const search of recentSearches) {
    for (const [filterName, filterValue] of Object.entries(search.filters)) {
      if (filterValue && filterName !== 'vertical') {
        const key = `${filterName}:${filterValue}:${search.vertical}`;
        const existing = filterMap.get(key);
        if (existing) {
          existing.count++;
        } else {
          filterMap.set(key, { count: 1, vertical: search.vertical });
        }
      }
    }
  }
  
  const popularFilters = Array.from(filterMap.entries())
    .map(([key, data]) => {
      const parts = key.split(':');
      return {
        filterName: parts[0],
        filterValue: parts[1],
        count: data.count,
        vertical: data.vertical,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 30); // Top 30
  
  // Calculate search-to-detail CTR
  const sessionMap = new Map<string, boolean>();
  let totalTimeToClick = 0;
  let clickCount = 0;
  
  for (const search of recentSearches) {
    if (!sessionMap.has(search.sessionId)) {
      sessionMap.set(search.sessionId, false);
    }
    
    // Check if this session had a click
    const sessionClick = recentClicks.find(c => c.sessionId === search.sessionId);
    if (sessionClick) {
      sessionMap.set(search.sessionId, true);
      
      // Calculate time to click
      const timeToClick = sessionClick.timestamp.getTime() - search.timestamp.getTime();
      totalTimeToClick += timeToClick;
      clickCount++;
    }
  }
  
  const searchesWithClicks = Array.from(sessionMap.values()).filter(Boolean).length;
  const totalSearches = sessionMap.size;
  
  const searchToDetailCTR = {
    totalSearches,
    searchesWithClicks,
    clickThroughRate: totalSearches > 0 ? searchesWithClicks / totalSearches : 0,
    avgTimeToClick: clickCount > 0 ? Math.round(totalTimeToClick / clickCount / 1000) : 0, // in seconds
  };
  
  // Calculate searches by vertical
  const verticalMap = new Map<string, { totalSearches: number; totalResults: number; zeroResults: number }>();
  
  for (const search of recentSearches) {
    const existing = verticalMap.get(search.vertical);
    if (existing) {
      existing.totalSearches++;
      existing.totalResults += search.resultCount;
      if (search.resultCount === 0) {
        existing.zeroResults++;
      }
    } else {
      verticalMap.set(search.vertical, {
        totalSearches: 1,
        totalResults: search.resultCount,
        zeroResults: search.resultCount === 0 ? 1 : 0,
      });
    }
  }
  
  const searchesByVertical: Record<string, any> = {};
  for (const [vertical, data] of verticalMap.entries()) {
    searchesByVertical[vertical] = {
      totalSearches: data.totalSearches,
      avgResults: Math.round(data.totalResults / data.totalSearches),
      zeroResultRate: data.zeroResults / data.totalSearches,
    };
  }
  
  const analytics: SearchAnalytics = {
    zeroResultSearches,
    topSearchTerms,
    popularFilters,
    searchToDetailCTR,
    searchesByVertical,
  };
  
  // Cache the result
  analyticsCache.set(cacheKey, analytics);
  
  return analytics;
}

export function resetSearchAnalytics(): void {
  searchRecords.length = 0;
  clickRecords.length = 0;
  analyticsCache.flushAll();
}
