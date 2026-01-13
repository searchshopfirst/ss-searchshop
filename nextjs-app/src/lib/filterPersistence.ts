const FILTER_STORAGE_KEY = 'searchshop_saved_filters';
const SCROLL_POSITION_KEY = 'searchshop_scroll_position';

interface SavedFilters {
  vertical: string;
  priceRange?: [number, number];
  yearRange?: [number, number];
  mileageRange?: [number, number];
  distance?: string;
  condition?: string[];
  savedAt: number;
}

export function saveFilters(vertical: string, filters: Partial<SavedFilters>): void {
  if (typeof window === 'undefined') return;
  
  try {
    const existing = getSavedFilters();
    const updated = {
      ...existing,
      [vertical]: {
        ...filters,
        vertical,
        savedAt: Date.now(),
      }
    };
    localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to save filters:', e);
  }
}

export function getSavedFilters(): Record<string, SavedFilters> {
  if (typeof window === 'undefined') return {};
  
  try {
    const stored = localStorage.getItem(FILTER_STORAGE_KEY);
    if (!stored) return {};
    
    const parsed = JSON.parse(stored);
    const now = Date.now();
    const maxAge = 7 * 24 * 60 * 60 * 1000;
    
    const filtered: Record<string, SavedFilters> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const filter = value as SavedFilters;
      if (now - filter.savedAt < maxAge) {
        filtered[key] = filter;
      }
    }
    
    return filtered;
  } catch (e) {
    return {};
  }
}

export function getFiltersForVertical(vertical: string): SavedFilters | null {
  const allFilters = getSavedFilters();
  return allFilters[vertical] || null;
}

export function clearFiltersForVertical(vertical: string): void {
  if (typeof window === 'undefined') return;
  
  try {
    const existing = getSavedFilters();
    delete existing[vertical];
    localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(existing));
  } catch (e) {
    console.warn('Failed to clear filters:', e);
  }
}

export function saveScrollPosition(key: string, position: number): void {
  if (typeof window === 'undefined') return;
  
  try {
    const data = {
      position,
      savedAt: Date.now(),
      url: window.location.pathname + window.location.search,
    };
    sessionStorage.setItem(`${SCROLL_POSITION_KEY}_${key}`, JSON.stringify(data));
  } catch (e) {
    console.warn('Failed to save scroll position:', e);
  }
}

export function getScrollPosition(key: string): number | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const stored = sessionStorage.getItem(`${SCROLL_POSITION_KEY}_${key}`);
    if (!stored) return null;
    
    const data = JSON.parse(stored);
    const currentUrl = window.location.pathname + window.location.search;
    
    if (data.url === currentUrl && Date.now() - data.savedAt < 30 * 60 * 1000) {
      return data.position;
    }
    
    sessionStorage.removeItem(`${SCROLL_POSITION_KEY}_${key}`);
    return null;
  } catch (e) {
    return null;
  }
}

export function clearScrollPosition(key: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(`${SCROLL_POSITION_KEY}_${key}`);
}
