"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams, useParams } from "next/navigation";
import { useVertical } from "@/hooks/useVertical";
import FilterSidebar from "@/components/FilterSidebar";
import SearchResults from "@/components/SearchResults";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import ZipCodeModal from "@/components/ZipCodeModal";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { GitCompare, X, ArrowUpDown, SlidersHorizontal, Sparkles } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PullToRefresh } from "@/components/PullToRefresh";
import { queryClient } from "@/lib/queryClient";
import SaveSearchButton from "@/components/SaveSearchButton";

// Helper functions for compare list - safe for SSR
const getCompareList = (): string[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem('compareVehicles');
  return stored ? JSON.parse(stored) : [];
};

const saveCompareList = (list: string[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('compareVehicles', JSON.stringify(list));
};

/**
 * Type definitions for vehicle data structures
 * These types represent the data returned from API endpoints for makes, models, and types
 */

interface Make {
  id: string | number;
  name: string;
  displayName?: string;
  slug?: string;
  count?: number;
}

interface Model {
  id: string | number;
  name: string;
  displayName?: string;
  makeId?: string;
  make?: string;
  count?: number;
}

interface VehicleType {
  id: string | number;
  name: string;
  displayName?: string;
  searchSlug: string;
  standardName?: string;
  category?: string;
  sortOrder?: number;
  count?: number;
  vehicleCount?: number;
}

export interface Filters {
  zipcode: string;
  distance: string;
  q?: string; // Keyword search query
  vehicleTypes: string[];
  makes: string[];
  models: string[];
  floorplans: string[];
  homeDelivery: boolean;
  condition: string[];
  fuelType: string[];
  priceRange: [number, number];
  yearRange: [number, number];
  mileageRange: [number, number];
  lengthRange: [number, number];
  sleepingCapacity: [number, number];
  // Core vehicle filters
  transmission?: string;
  driveTrain?: string;
  oemCertified?: boolean;
  featured?: boolean;
  exteriorColors?: string[];
  horsepower?: [number, number];
  doors?: number;
  weight?: [number, number];
  dealerId?: string;
  greatDealsOnly?: boolean;
  // Extended attributes (dynamic RV features)
  extendedAttributes?: Record<string, string | boolean>;
}

function Search() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const routeParams = useParams() as { vertical?: string };
  const { vertical } = useVertical();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [openFilterSection, setOpenFilterSection] = useState<string | undefined>();
  const [mobileSortBy, setMobileSortBy] = useState("distance");
  // Shared total count from SearchResults - passed to FilterSidebar to ensure consistency
  const [sharedTotalCount, setSharedTotalCount] = useState<number>(0);
  const [isSharedTotalCountLoading, setIsSharedTotalCountLoading] = useState<boolean>(true);
  // Track if URL parameters are still being resolved (to prevent premature search)
  const [isResolvingUrlParams, setIsResolvingUrlParams] = useState<boolean>(true);
  // AI Insights visibility state (controlled from mobile toolbar)
  const [showInsights, setShowInsights] = useState<boolean>(false);
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  const contentContainerRef = useRef<HTMLDivElement>(null);
  
  // Pull-to-refresh handler
  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['/api/vehicles'] });
    await new Promise(resolve => setTimeout(resolve, 500));
  }, []);
  
  const [filters, setFilters] = useState<Filters>({
    zipcode: '',
    distance: "nationwide", // Default to nationwide to show all results
    vehicleTypes: [],
    makes: [],
    models: [],
    floorplans: [],
    homeDelivery: false,
    condition: [],
    fuelType: [],
    priceRange: [0, 500000],
    yearRange: [2015, 2024],
    mileageRange: [0, 100000],
    lengthRange: [0, 45],
    sleepingCapacity: [1, 10],
    // Core vehicle filters
    transmission: undefined,
    driveTrain: undefined,
    oemCertified: undefined,
    featured: undefined,
    exteriorColors: undefined,
    horsepower: undefined,
    doors: undefined,
    weight: undefined,
    dealerId: undefined,
    greatDealsOnly: false,
    // Extended attributes
    extendedAttributes: {},
  });

  // Load compare list and zipcode from localStorage on mount
  useEffect(() => {
    setCompareList(getCompareList());
    const storedZipCode = localStorage.getItem('userZipCode');
    if (storedZipCode) {
      setFilters(prev => ({ ...prev, zipcode: storedZipCode }));
    }
  }, []);

  // Save current search URL for "Continue Browsing" in quick look modal
  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('lastSearchUrl', window.location.pathname + window.location.search);
    }
  }, []);

  // Load user's preferred search distance on mount
  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => {
        if (res.ok) {
          return res.json();
        }
        return null;
      })
      .then(data => {
        // Only update if user has a specific preference different from default
        if (data?.user?.preferredSearchDistance && data.user.preferredSearchDistance !== "nationwide") {
          setFilters(prev => ({
            ...prev,
            distance: data.user.preferredSearchDistance
          }));
        }
        // Otherwise keep the default "nationwide" from initial state
      })
      .catch(() => {
        // Keep default "nationwide" from initial state on error
      });
  }, []);

  // Initialize filters from URL parameters on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Get vertical-specific type parameter
    const typeParamName = `${vertical}Type`;
    const typeSlug = params.get(typeParamName);
    const maxPrice = params.get('maxPrice');
    const minPrice = params.get('minPrice');
    const condition = params.get('condition');
    const fuelType = params.get('fuelType');
    const minSleeps = params.get('minSleeps');
    const maxSleeps = params.get('maxSleeps');
    const maxLength = params.get('maxLength');
    const minLength = params.get('minLength');
    const searchQuery = params.get('q');
    const dealerParam = params.get('dealer');
    const modelParam = params.get('model');
    const yearParam = params.get('year');
    const makeParam = params.get('make');
    
    // Build updates object
    const updates: Partial<Filters> = {};
    
    // Handle keyword search query
    if (searchQuery) {
      updates.q = searchQuery;
    }
    
    // Handle dealer filter
    if (dealerParam) {
      updates.dealerId = dealerParam;
    }
    
    // Handle price range
    if (maxPrice || minPrice) {
      updates.priceRange = [
        minPrice ? parseInt(minPrice) : 0,
        maxPrice ? parseInt(maxPrice) : 500000
      ];
    }
    
    // Handle Great Deals filter
    const greatDealsOnly = params.get('greatDealsOnly');
    if (greatDealsOnly === 'true') {
      updates.greatDealsOnly = true;
    }
    
    // Handle condition
    if (condition) {
      updates.condition = [condition];
    }
    
    // Handle fuel type
    if (fuelType) {
      updates.fuelType = [fuelType];
    }
    
    // Handle sleeping capacity
    if (minSleeps || maxSleeps) {
      updates.sleepingCapacity = [
        minSleeps ? parseInt(minSleeps) : 1,
        maxSleeps ? parseInt(maxSleeps) : 10
      ];
    }
    
    // Handle length range
    if (maxLength || minLength) {
      updates.lengthRange = [
        minLength ? parseInt(minLength) : 0,
        maxLength ? parseInt(maxLength) : 45
      ];
    }
    
    // Handle year parameter
    if (yearParam) {
      const year = parseInt(yearParam);
      if (!isNaN(year)) {
        updates.yearRange = [year, year];
      }
    }
    
    // Handle make parameter - fetch make ID from name
    if (makeParam) {
      fetch(`/api/${vertical}-makes`)
        .then(res => res.json())
        .then(data => {
          const make = data.makes.find((m: Make) => 
            m.displayName === makeParam || m.name === makeParam
          );
          if (make) {
            setFilters(prev => ({
              ...prev,
              ...updates,
              makes: [make.id]
            }));
          } else if (Object.keys(updates).length > 0) {
            setFilters(prev => ({ ...prev, ...updates }));
          }
        })
        .catch(() => {})
        .finally(() => setIsResolvingUrlParams(false));
      return; // Exit early since we're handling async
    }
    
    // Handle model parameter - fetch model ID from name
    if (modelParam) {
      fetch(`/api/${vertical}-models`)
        .then(res => res.json())
        .then(data => {
          const models = data.models || data || [];
          const model = Array.isArray(models) ? models.find((m: Model) => 
            m.displayName === modelParam || m.name === modelParam
          ) : null;
          if (model) {
            setFilters(prev => ({
              ...prev,
              ...updates,
              models: [model.id]
            }));
          } else if (Object.keys(updates).length > 0) {
            setFilters(prev => ({ ...prev, ...updates }));
          }
        })
        .catch(() => {})
        .finally(() => setIsResolvingUrlParams(false));
      return; // Exit early since we're handling async
    }
    
    // Handle vertical-specific type parameter
    if (typeSlug) {
      fetch(`/api/${vertical}-types`)
        .then(res => res.json())
        .then(data => {
          const types = data.types || data || [];
          const type = Array.isArray(types) ? types.find((t: VehicleType) => t.searchSlug === typeSlug) : null;
          if (type) {
            setFilters(prev => ({
              ...prev,
              ...updates,
              vehicleTypes: [type.id]
            }));
          } else {
            if (Object.keys(updates).length > 0) {
              setFilters(prev => ({ ...prev, ...updates }));
            }
          }
        })
        .catch(() => {})
        .finally(() => setIsResolvingUrlParams(false));
    } else if (Object.keys(updates).length > 0) {
      // Apply other filters without type
      setFilters(prev => ({ ...prev, ...updates }));
      setIsResolvingUrlParams(false);
    } else {
      // No URL params to resolve
      setIsResolvingUrlParams(false);
    }
  }, [vertical]);

  // Callback to receive total count from SearchResults
  const handleTotalCountChange = useCallback((count: number, isLoading: boolean) => {
    setSharedTotalCount(count);
    setIsSharedTotalCountLoading(isLoading);
  }, []);

  // Listen for storage changes from other tabs/pages
  useEffect(() => {
    const handleStorageChange = () => {
      setCompareList(getCompareList());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const removeFromCompare = (id: string) => {
    const newList = compareList.filter(vehicleId => vehicleId !== id);
    setCompareList(newList);
    saveCompareList(newList);
    window.dispatchEvent(new Event('storage'));
  };

  const goToComparison = () => {
    router.push('/compare');
  };

  const handleFilterClick = (section: string) => {
    setOpenFilterSection(section);
    setIsFilterOpen(true);
  };

  const handleZipCodeSet = (zipCode: string) => {
    setFilters(prev => ({ ...prev, zipcode: zipCode }));
  };

  // Set body background for framed effect
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  return (
    <div className="min-h-screen  overflow-x-hidden" style={{ background: '#e8ecef' }} data-testid="search-page">
      <ZipCodeModal onZipCodeSet={handleZipCodeSet} />
      
      {/* Mobile Sticky Filter Toolbar - Fixed position for reliable stickiness */}
      <div className="lg:hidden fixed top-[69px] left-0 right-0 z-40 bg-background border-b px-4 py-2">
        <div className="flex items-center gap-3 w-full">
          <SaveSearchButton filters={filters} />
          
          <Select value={mobileSortBy} onValueChange={setMobileSortBy}>
            <SelectTrigger className="border-0 bg-transparent p-0 h-auto gap-1 w-auto shadow-none focus:ring-0" data-testid="select-sort-mobile-fixed">
              <ArrowUpDown className="w-4 h-4" />
              <span className="text-sm font-medium">Sort</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="distance">Distance: Nearest</SelectItem>
              <SelectItem value="relevance">Relevance</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
              <SelectItem value="year-new">Year: Newest</SelectItem>
              <SelectItem value="mileage-low">Mileage: Low to High</SelectItem>
            </SelectContent>
          </Select>
          
          <Button
            size="sm"
            variant="ghost"
            className={`p-0 h-auto text-sm font-medium gap-1 ${showInsights ? 'text-amber-600' : ''}`}
            onClick={() => setShowInsights(!showInsights)}
            data-testid="button-scout-mobile-fixed"
          >
            <Sparkles className={`w-4 h-4 ${showInsights ? 'text-amber-600' : 'text-amber-500'}`} />
            <span>Scout</span>
          </Button>
          
          <Button
            size="sm"
            variant="default"
            className="h-8 px-3 text-sm font-medium gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => handleFilterClick('all')}
            data-testid="button-filter-mobile-fixed"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
          </Button>
        </div>
      </div>
      
      {/* Spacer for mobile sticky bar - matches toolbar height (py-2 = 16px + h-8 = 32px + border + subpixel = ~52px) */}
      <div className="lg:hidden h-[52px]" />
      
      <HeroAdSection>
        <AdZone zoneKey="search-top-banner" className="w-full" />
      </HeroAdSection>
      
      <div data-testid="search-results-container" className="overflow-x-hidden" style={{ background: '#FAFAFA' }}>
        <div 
          ref={contentContainerRef}
          className="mx-auto px-4 lg:px-6 pb-4 bg-background overflow-x-hidden" 
          style={{ maxWidth: '1800px', position: 'relative' }} 
          data-testid="search-results-inner"
        >
          <div className="flex flex-col lg:flex-row gap-5">
            {/* Desktop Filter Sidebar Container */}
            <div 
              ref={sidebarContainerRef}
              className="hidden lg:block" 
              style={{ width: '300px', flexShrink: 0 }}
            >
              {/* Sidebar - uses CSS sticky positioning */}
              <aside 
                className="sticky top-[69px] z-40"
                style={{ 
                  width: '300px',
                  maxHeight: 'calc(100vh - 90px)',
                  overflowY: 'auto',
                  overflowX: 'hidden'
                }}
                data-testid="filter-sidebar-desktop"
              >
                <FilterSidebar filters={filters} setFilters={setFilters} openSection={openFilterSection} totalCount={sharedTotalCount} isLoadingTotal={isSharedTotalCountLoading} />
              </aside>
            </div>

            {/* Main Content */}
            <main className="flex-1 overflow-x-hidden" style={{ minWidth: 0, minHeight: '800px' }}>
              {/* Mobile: Pull-to-refresh enabled */}
              <div className="lg:hidden">
                <PullToRefresh onRefresh={handleRefresh}>
                  <SearchResults 
                    filters={filters}
                    setFilters={setFilters}
                    onFilterClick={handleFilterClick}
                    onTotalCountChange={handleTotalCountChange}
                    isResolvingUrlParams={isResolvingUrlParams}
                    showInsights={showInsights}
                    onShowInsightsChange={setShowInsights}
                    sortBy={mobileSortBy}
                    onSortByChange={setMobileSortBy}
                  />
                </PullToRefresh>
              </div>
              {/* Desktop: No pull-to-refresh */}
              <div className="hidden lg:block">
                <SearchResults 
                  filters={filters}
                  setFilters={setFilters}
                  onFilterClick={handleFilterClick}
                  onTotalCountChange={handleTotalCountChange}
                  isResolvingUrlParams={isResolvingUrlParams}
                  showInsights={showInsights}
                  onShowInsightsChange={setShowInsights}
                  sortBy={mobileSortBy}
                  onSortByChange={setMobileSortBy}
                />
              </div>
            </main>
          </div>
        </div>
      </div>

      {/* Mobile Filter Sheet - Full Screen */}
      <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
        <SheetContent side="bottom" className="h-full w-full p-0 overflow-y-auto rounded-none">
          <SheetTitle className="sr-only">Filters</SheetTitle>
          {/* Header with Reset and Close */}
          <div className="sticky top-0 bg-background z-10 flex items-center justify-between px-4 py-3 border-b border-border sticky-optimized sticky-header-mobile">
            <button 
              className="text-sm text-primary underline"
              onClick={() => {
                setFilters({
                  zipcode: "",
                  distance: "nationwide",
                  vehicleTypes: [],
                  makes: [],
                  models: [],
                  floorplans: [],
                  homeDelivery: false,
                  condition: [],
                  fuelType: [],
                  priceRange: [0, 500000],
                  yearRange: [2015, 2024],
                  mileageRange: [0, 100000],
                  lengthRange: [0, 45],
                  sleepingCapacity: [1, 10],
                  extendedAttributes: {},
                });
              }}
              data-testid="button-reset-filters"
            >
              Reset filters
            </button>
            <button 
              onClick={() => setIsFilterOpen(false)}
              className="p-2"
              data-testid="button-close-filters"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-4 pb-24">
            <FilterSidebar 
              filters={filters} 
              setFilters={setFilters}
              openSection={openFilterSection}
              onClose={() => setIsFilterOpen(false)}
              totalCount={sharedTotalCount}
              isLoadingTotal={isSharedTotalCountLoading}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Sticky Compare Bar */}
      {compareList.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg z-50">
          <div className="max-w-screen-2xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <GitCompare className="w-5 h-5 text-primary" />
                <span className="font-semibold">
                  Compare ({compareList.length}/4)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button 
                  onClick={goToComparison}
                  disabled={compareList.length < 2}
                  className="text-white border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                  style={{ backgroundColor: '#F8981D' }}
                  data-testid="button-go-to-comparison"
                >
                  Compare Now
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setCompareList([]);
                    saveCompareList([]);
                    window.dispatchEvent(new Event('storage'));
                  }}
                  data-testid="button-clear-compare"
                >
                  Clear All
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <BackToTop />
      <Footer />
    </div>
  );
}

export default Search;
export { Search as SearchPageClient };
