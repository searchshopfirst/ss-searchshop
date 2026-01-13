// Utilities for managing search context in sessionStorage
// This allows Previous/Next navigation to work within search results

export interface SearchContext {
  vehicleIds: string[];
  totalCount: number; // Total count of all matching vehicles (not just current page)
  timestamp: number;
  filters?: Record<string, any>;
}

const SEARCH_CONTEXT_KEY = 'searchContext';
const CONTEXT_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Save search results context to sessionStorage
 */
export function saveSearchContext(vehicleIds: string[], totalCount: number, filters?: Record<string, any>) {
  if (typeof window === 'undefined') return;
  
  const context: SearchContext = {
    vehicleIds,
    totalCount,
    timestamp: Date.now(),
    filters,
  };
  
  try {
    sessionStorage.setItem(SEARCH_CONTEXT_KEY, JSON.stringify(context));
  } catch (error) {
    console.error('Failed to save search context:', error);
  }
}

/**
 * Get search results context from sessionStorage
 * Returns null if expired or not found
 */
export function getSearchContext(): SearchContext | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const stored = sessionStorage.getItem(SEARCH_CONTEXT_KEY);
    if (!stored) return null;
    
    const context: SearchContext = JSON.parse(stored);
    
    // Check if expired
    if (Date.now() - context.timestamp > CONTEXT_EXPIRY_MS) {
      clearSearchContext();
      return null;
    }
    
    return context;
  } catch (error) {
    console.error('Failed to get search context:', error);
    return null;
  }
}

/**
 * Clear search context from sessionStorage
 */
export function clearSearchContext() {
  if (typeof window === 'undefined') return;
  
  try {
    sessionStorage.removeItem(SEARCH_CONTEXT_KEY);
  } catch (error) {
    console.error('Failed to clear search context:', error);
  }
}

/**
 * Get navigation info for a specific vehicle ID within search context
 */
export function getNavigationInfo(currentVehicleId: string): {
  hasPrevious: boolean;
  hasNext: boolean;
  previousId: string | null;
  nextId: string | null;
  currentIndex: number;
  totalCount: number;
} | null {
  const context = getSearchContext();
  
  if (!context || !context.vehicleIds.length) {
    return null;
  }
  
  const currentIndex = context.vehicleIds.indexOf(currentVehicleId);
  
  if (currentIndex === -1) {
    return null; // Vehicle not in search results
  }
  
  return {
    hasPrevious: currentIndex > 0,
    hasNext: currentIndex < context.vehicleIds.length - 1,
    previousId: currentIndex > 0 ? context.vehicleIds[currentIndex - 1] : null,
    nextId: currentIndex < context.vehicleIds.length - 1 ? context.vehicleIds[currentIndex + 1] : null,
    currentIndex,
    totalCount: context.totalCount, // Use the actual total count, not just current page
  };
}
