// User Activity Tracking Utilities for Anonymous Users
// Handles Welcome Back, Recently Viewed, and Recent Searches using localStorage

const VISIT_KEY = 'userVisit';
const RECENT_VIEWS_KEY = 'recentlyViewed';
const RECENT_SEARCHES_KEY = 'recentSearches';
const CLEANUP_VERSION_KEY = 'recentlyViewedCleanupVersion';
const RETENTION_DAYS = 90;

// Current cleanup version - increment this to force a one-time clear of recently viewed
const CURRENT_CLEANUP_VERSION = 2;

// Run one-time cleanup if version doesn't match
function runOneTimeCleanup() {
  try {
    const storedVersion = localStorage.getItem(CLEANUP_VERSION_KEY);
    const currentStoredVersion = storedVersion ? parseInt(storedVersion, 10) : 0;
    
    if (currentStoredVersion < CURRENT_CLEANUP_VERSION) {
      // Clear all recently viewed data
      localStorage.removeItem(RECENT_VIEWS_KEY);
      localStorage.setItem(CLEANUP_VERSION_KEY, CURRENT_CLEANUP_VERSION.toString());
      console.log('[UserActivity] Cleared recently viewed data (cleanup version upgrade)');
    }
  } catch (error) {
    console.error('Failed to run one-time cleanup:', error);
  }
}

// Run cleanup on module load (only in browser)
if (typeof window !== 'undefined') {
  runOneTimeCleanup();
}

// Helper to check if data is expired
function isExpired(timestamp: number): boolean {
  const now = Date.now();
  const daysSince = (now - timestamp) / (1000 * 60 * 60 * 24);
  return daysSince > RETENTION_DAYS;
}

// ===== VISIT TRACKING (Welcome Back) =====

interface VisitData {
  firstVisit: number;
  lastVisit: number;
  visitCount: number;
}

export function trackVisit(): VisitData {
  try {
    const stored = localStorage.getItem(VISIT_KEY);
    let visitData: VisitData;

    if (stored) {
      visitData = JSON.parse(stored);
      visitData.lastVisit = Date.now();
      visitData.visitCount += 1;
    } else {
      visitData = {
        firstVisit: Date.now(),
        lastVisit: Date.now(),
        visitCount: 1,
      };
    }

    localStorage.setItem(VISIT_KEY, JSON.stringify(visitData));
    return visitData;
  } catch (error) {
    console.error('Failed to track visit:', error);
    return {
      firstVisit: Date.now(),
      lastVisit: Date.now(),
      visitCount: 1,
    };
  }
}

export function getVisitData(): VisitData | null {
  try {
    const stored = localStorage.getItem(VISIT_KEY);
    if (!stored) return null;

    const visitData: VisitData = JSON.parse(stored);
    
    // Check if expired
    if (isExpired(visitData.lastVisit)) {
      clearVisitData();
      return null;
    }

    return visitData;
  } catch (error) {
    console.error('Failed to get visit data:', error);
    return null;
  }
}

export function isReturningVisitor(): boolean {
  const visitData = getVisitData();
  return visitData ? visitData.visitCount > 1 : false;
}

export function clearVisitData() {
  try {
    localStorage.removeItem(VISIT_KEY);
  } catch (error) {
    console.error('Failed to clear visit data:', error);
  }
}

// ===== RECENTLY VIEWED VEHICLES =====

export interface RecentlyViewedVehicle {
  id: string;
  year: number;
  make: string;
  model: string;
  price: string;
  imageUrl: string;
  viewedAt: number;
}

export function trackVehicleView(vehicle: {
  id: string;
  year: number;
  make: string;
  model: string;
  price: string;
  imageUrl: string;
}): void {
  try {
    const stored = localStorage.getItem(RECENT_VIEWS_KEY);
    let recentViews: RecentlyViewedVehicle[] = stored ? JSON.parse(stored) : [];

    // Remove expired views
    recentViews = recentViews.filter(v => !isExpired(v.viewedAt));

    // Remove existing entry for this vehicle (to update timestamp)
    recentViews = recentViews.filter(v => v.id !== vehicle.id);

    // Add new view at the beginning
    recentViews.unshift({
      ...vehicle,
      viewedAt: Date.now(),
    });

    // Keep only last 20 views
    recentViews = recentViews.slice(0, 20);

    localStorage.setItem(RECENT_VIEWS_KEY, JSON.stringify(recentViews));
  } catch (error) {
    console.error('Failed to track vehicle view:', error);
  }
}

export function getRecentlyViewed(): RecentlyViewedVehicle[] {
  try {
    const stored = localStorage.getItem(RECENT_VIEWS_KEY);
    if (!stored) return [];

    let recentViews: RecentlyViewedVehicle[] = JSON.parse(stored);

    // Filter out expired views
    recentViews = recentViews.filter(v => !isExpired(v.viewedAt));

    // Update storage with filtered list
    if (recentViews.length === 0) {
      localStorage.removeItem(RECENT_VIEWS_KEY);
    } else {
      localStorage.setItem(RECENT_VIEWS_KEY, JSON.stringify(recentViews));
    }

    return recentViews;
  } catch (error) {
    console.error('Failed to get recently viewed:', error);
    return [];
  }
}

export function clearRecentlyViewed() {
  try {
    localStorage.removeItem(RECENT_VIEWS_KEY);
  } catch (error) {
    console.error('Failed to clear recently viewed:', error);
  }
}

// ===== RECENT SEARCHES =====

export interface RecentSearch {
  id: string;
  searchCriteria: Record<string, any>;
  displayText: string;
  resultCount: number;
  searchedAt: number;
}

export function trackSearch(
  searchCriteria: Record<string, any>,
  resultCount: number
): void {
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    let recentSearches: RecentSearch[] = stored ? JSON.parse(stored) : [];

    // Remove expired searches
    recentSearches = recentSearches.filter(s => !isExpired(s.searchedAt));

    // Generate display text from search criteria
    const displayText = generateSearchDisplayText(searchCriteria);

    // Check if this exact search already exists
    const existingIndex = recentSearches.findIndex(
      s => s.displayText === displayText
    );

    if (existingIndex !== -1) {
      // Remove existing entry to update it
      recentSearches.splice(existingIndex, 1);
    }

    // Add new search at the beginning
    recentSearches.unshift({
      id: `search-${Date.now()}`,
      searchCriteria,
      displayText,
      resultCount,
      searchedAt: Date.now(),
    });

    // Keep only last 10 searches
    recentSearches = recentSearches.slice(0, 10);

    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
  } catch (error) {
    console.error('Failed to track search:', error);
  }
}

export function getRecentSearches(): RecentSearch[] {
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!stored) return [];

    let recentSearches: RecentSearch[] = JSON.parse(stored);

    // Filter out expired searches
    recentSearches = recentSearches.filter(s => !isExpired(s.searchedAt));

    // Update storage with filtered list
    if (recentSearches.length === 0) {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } else {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    }

    return recentSearches;
  } catch (error) {
    console.error('Failed to get recent searches:', error);
    return [];
  }
}

export function clearRecentSearches() {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch (error) {
    console.error('Failed to clear recent searches:', error);
  }
}

// Generate human-readable search text
function generateSearchDisplayText(criteria: Record<string, any>): string {
  const parts: string[] = [];

  // Condition
  if (criteria.condition && criteria.condition !== 'all') {
    parts.push(criteria.condition === 'new' ? 'New' : 'Used');
  }

  // RV Type
  if (criteria.rvType && criteria.rvType !== 'all') {
    const rvTypeMap: Record<string, string> = {
      'class-a': 'Class A',
      'class-b': 'Class B',
      'class-c': 'Class C',
      'fifth-wheel': 'Fifth Wheel',
      'travel-trailer': 'Travel Trailer',
      'toy-hauler': 'Toy Hauler',
    };
    parts.push(rvTypeMap[criteria.rvType] || criteria.rvType);
  }

  // Make
  if (criteria.make && criteria.make !== 'all') {
    parts.push(criteria.make);
  }

  // Price range
  if (criteria.minPrice || criteria.maxPrice) {
    const minPrice = criteria.minPrice ? `$${parseInt(criteria.minPrice).toLocaleString()}` : '';
    const maxPrice = criteria.maxPrice ? `$${parseInt(criteria.maxPrice).toLocaleString()}` : '';
    if (minPrice && maxPrice) {
      parts.push(`${minPrice} - ${maxPrice}`);
    } else if (minPrice) {
      parts.push(`Over ${minPrice}`);
    } else if (maxPrice) {
      parts.push(`Under ${maxPrice}`);
    }
  }

  // Year range
  if (criteria.minYear || criteria.maxYear) {
    const minYear = criteria.minYear || '';
    const maxYear = criteria.maxYear || '';
    if (minYear && maxYear) {
      parts.push(`${minYear}-${maxYear}`);
    } else if (minYear) {
      parts.push(`${minYear}+`);
    } else if (maxYear) {
      parts.push(`Up to ${maxYear}`);
    }
  }

  // Location
  if (criteria.zipcode && criteria.distance && criteria.distance !== 'nationwide') {
    parts.push(`within ${criteria.distance} miles of ${criteria.zipcode}`);
  } else if (criteria.distance === 'nationwide') {
    parts.push('Nationwide');
  }

  return parts.length > 0 ? parts.join(' • ') : 'All RVs';
}

// Clear all user activity data
export function clearAllActivityData() {
  clearVisitData();
  clearRecentlyViewed();
  clearRecentSearches();
}
