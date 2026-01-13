import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useVertical } from "@/hooks/useVertical";
import SearchBar from "@/components/SearchBar";
import FilterSidebar from "@/components/FilterSidebar";
import SearchResults from "@/components/SearchResults";
import BackToTop from "@/components/BackToTop";
import ZipCodeModal from "@/components/ZipCodeModal";
import Footer from "@/components/Footer";
import { AdZone } from "@/components/AdZone";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GitCompare, X } from "lucide-react";
import { PullToRefresh } from "@/components/PullToRefresh";
import { queryClient } from "@/lib/queryClient";

// Helper functions for compare list
const getCompareList = (): string[] => {
  const stored = localStorage.getItem('compareVehicles');
  return stored ? JSON.parse(stored) : [];
};

const saveCompareList = (list: string[]) => {
  localStorage.setItem('compareVehicles', JSON.stringify(list));
};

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

export default function Search() {
  const [, setLocation] = useLocation();
  const { vertical } = useVertical();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [showStickyFilter, setShowStickyFilter] = useState(false);
  const [openFilterSection, setOpenFilterSection] = useState<string | undefined>();
  const [sidebarLeft, setSidebarLeft] = useState<number>(0);
  const [sidebarTop, setSidebarTop] = useState<number>(0);
  const [isSidebarFixed, setIsSidebarFixed] = useState<boolean>(false);
  const [isNearFooter, setIsNearFooter] = useState<boolean>(false);
  const [showStickyControls, setShowStickyControls] = useState<boolean>(false);
  const [isSearchBarFixed, setIsSearchBarFixed] = useState<boolean>(false);
  const [searchBarLeft, setSearchBarLeft] = useState<number>(0);
  const [searchBarWidth, setSearchBarWidth] = useState<number>(0);
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  const contentContainerRef = useRef<HTMLDivElement>(null);
  const searchBarContainerRef = useRef<HTMLDivElement>(null);
  
  // Initialize zipcode from localStorage
  const storedZipCode = typeof window !== 'undefined' ? localStorage.getItem('userZipCode') || '' : '';
  
  // Pull-to-refresh handler
  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['/api/vehicles'] });
    await new Promise(resolve => setTimeout(resolve, 500));
  }, []);
  
  const [filters, setFilters] = useState<Filters>({
    zipcode: storedZipCode,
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

  // Load compare list on mount
  useEffect(() => {
    setCompareList(getCompareList());
  }, []);

  // Save current search URL for "Continue Browsing" in quick look modal
  useEffect(() => {
    sessionStorage.setItem('lastSearchUrl', window.location.pathname + window.location.search);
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
          const make = data.makes.find((m: any) => 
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
        .catch(err => console.error('Failed to load make from URL:', err));
      return; // Exit early since we're handling async
    }
    
    // Handle model parameter - fetch model ID from name
    if (modelParam) {
      fetch(`/api/${vertical}-models`)
        .then(res => res.json())
        .then(data => {
          const model = data.models.find((m: any) => 
            m.displayName === modelParam || m.name === modelParam
          );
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
        .catch(err => console.error('Failed to load model from URL:', err));
      return; // Exit early since we're handling async
    }
    
    // Handle vertical-specific type parameter
    if (typeSlug) {
      // Fetch types to map slug to ID
      fetch(`/api/${vertical}-types`)
        .then(res => res.json())
        .then(data => {
          const type = data.types.find((t: any) => t.searchSlug === typeSlug);
          if (type) {
            setFilters(prev => ({
              ...prev,
              ...updates,
              vehicleTypes: [type.id]
            }));
          } else {
            console.warn(`[SEARCH] Type not found for slug: ${typeSlug}`);
            if (Object.keys(updates).length > 0) {
              setFilters(prev => ({ ...prev, ...updates }));
            }
          }
        })
        .catch(err => console.error('Failed to load type from URL:', err));
    } else if (Object.keys(updates).length > 0) {
      // Apply other filters without type
      setFilters(prev => ({ ...prev, ...updates }));
    }
  }, [vertical]);

  // Listen for storage changes from other tabs/pages
  useEffect(() => {
    const handleStorageChange = () => {
      setCompareList(getCompareList());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Scroll listener for sticky sidebar, search bar, and filter button
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 200) {
        setShowStickyFilter(true);
      } else {
        setShowStickyFilter(false);
      }

      // Check if search bar should be fixed and calculate position
      if (searchBarContainerRef.current && contentContainerRef.current) {
        const rect = searchBarContainerRef.current.getBoundingClientRect();
        const searchBarNaturalTop = rect.top + window.scrollY;
        
        // If we've scrolled past the search bar's natural position, make it fixed
        if (window.scrollY >= searchBarNaturalTop) {
          setIsSearchBarFixed(true);
          setSearchBarLeft(rect.left);
          
          // Calculate width to extend to the right edge of the 1800px container
          const containerRect = contentContainerRef.current.getBoundingClientRect();
          const containerRight = containerRect.left + containerRect.width;
          const calculatedWidth = containerRight - rect.left;
          setSearchBarWidth(calculatedWidth);
        } else {
          setIsSearchBarFixed(false);
        }
      }

      // Check if sidebar should be fixed and calculate position
      if (sidebarContainerRef.current) {
        const rect = sidebarContainerRef.current.getBoundingClientRect();
        const sidebarNaturalTop = rect.top + window.scrollY;
        
        // If we've scrolled past the sidebar's natural position, make it fixed
        // Account for sticky search bar height (approximately 70px)
        const stickySearchBarHeight = 70;
        if (window.scrollY + stickySearchBarHeight >= sidebarNaturalTop) {
          setIsSidebarFixed(true);
          // Update left position when transitioning to or while in fixed state
          setSidebarLeft(rect.left);
        } else {
          setIsSidebarFixed(false);
        }
      }

      // Check if we're near the footer
      if (contentContainerRef.current) {
        const containerRect = contentContainerRef.current.getBoundingClientRect();
        const sidebarHeight = window.innerHeight - 110;
        const footerThreshold = sidebarHeight + 90;
        
        setIsNearFooter(containerRect.bottom <= footerThreshold);
      }
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Run on mount
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Calculate sidebar left position for fixed positioning
  useEffect(() => {
    const calculateSidebarPosition = () => {
      if (sidebarContainerRef.current) {
        const rect = sidebarContainerRef.current.getBoundingClientRect();
        setSidebarLeft(rect.left);
      }
    };

    // Calculate on mount and resize
    calculateSidebarPosition();
    window.addEventListener('resize', calculateSidebarPosition);
    
    // Recalculate after a short delay to ensure layout is settled
    const timer = setTimeout(calculateSidebarPosition, 100);
    
    return () => {
      window.removeEventListener('resize', calculateSidebarPosition);
      clearTimeout(timer);
    };
  }, []);

  const removeFromCompare = (id: string) => {
    const newList = compareList.filter(vehicleId => vehicleId !== id);
    setCompareList(newList);
    saveCompareList(newList);
    window.dispatchEvent(new Event('storage'));
  };

  const goToComparison = () => {
    setLocation('/compare');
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

  // Count active filters for mobile filter button
  const countActiveFilters = () => {
    let count = 0;
    if (filters.vehicleTypes.length > 0) count += filters.vehicleTypes.length;
    if (filters.makes.length > 0) count += filters.makes.length;
    if (filters.models.length > 0) count += filters.models.length;
    if (filters.condition.length > 0) count += filters.condition.length;
    if (filters.fuelType.length > 0) count += filters.fuelType.length;
    if (filters.priceRange[0] > 0 || filters.priceRange[1] < 500000) count++;
    if (filters.yearRange[0] > 2015 || filters.yearRange[1] < 2024) count++;
    if (filters.mileageRange[0] > 0 || filters.mileageRange[1] < 100000) count++;
    if (filters.homeDelivery) count++;
    if (filters.greatDealsOnly) count++;
    return count;
  };
  
  const activeFilterCount = countActiveFilters();

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: '#e8ecef' }}>
      <ZipCodeModal onZipCodeSet={handleZipCodeSet} />
      
      {/* Mobile Sticky Filter Bar - Only appears when scrolling down */}
      {showStickyFilter && (
        <div 
          className="lg:hidden fixed left-0 right-0 z-40 bg-background border-b border-border/50 shadow-sm px-4 py-2 animate-in slide-in-from-top duration-200" 
          style={{ top: '56px' }}
        >
          <SearchBar 
            showFilterButton={true}
            onFilterClick={() => handleFilterClick('type')}
            filterCount={activeFilterCount}
          />
        </div>
      )}
      
      {/* Top Banner Ad */}
      <div className="bg-background">
        <div className="mx-auto px-4 lg:px-6 py-3 lg:py-6 bg-background" style={{ maxWidth: '1800px' }}>
          <AdZone 
            zoneKey="search-top-banner" 
            className="flex justify-center"
          />
        </div>
      </div>
      
      <div data-testid="search-results-container" className="overflow-x-hidden" style={{ background: '#FAFAFA' }}>
        <div 
          ref={contentContainerRef}
          className="mx-auto px-4 lg:px-6 pt-3 lg:pt-4 pb-4 bg-background overflow-x-hidden" 
          style={{ maxWidth: '1800px', position: 'relative' }} 
          data-testid="search-results-inner"
        >
          <div className="flex flex-col lg:flex-row gap-5">
            {/* Desktop Filter Sidebar Container (reserves space) */}
            <div 
              ref={sidebarContainerRef}
              className="hidden lg:block" 
              style={{ width: '300px', flexShrink: 0, position: 'relative', minHeight: '600px' }}
            >
              {/* Sidebar - switches between relative and fixed positioning */}
              <aside 
                style={{ 
                  position: isSidebarFixed ? (isNearFooter ? 'absolute' : 'fixed') : 'relative',
                  top: isSidebarFixed ? (isNearFooter ? 'auto' : '70px') : '0',
                  bottom: isNearFooter ? '0' : 'auto',
                  left: (isSidebarFixed && !isNearFooter) ? `${sidebarLeft}px` : '0',
                  width: '300px',
                  maxHeight: 'calc(100vh - 90px)',
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  zIndex: 40
                }}
                data-testid="filter-sidebar-desktop"
              >
                <FilterSidebar filters={filters} setFilters={setFilters} openSection={openFilterSection} />
              </aside>
            </div>

            {/* Main Content */}
            <main className="flex-1 overflow-x-hidden" style={{ minWidth: 0, contain: 'layout', minHeight: '800px' }}>
              <div ref={searchBarContainerRef} style={{ minHeight: '0px' }}>
                {/* Desktop only: sticky search bar - hidden on mobile */}
                {isSearchBarFixed && (
                  <div className="hidden lg:block">
                    <SearchBar 
                      isFixed={isSearchBarFixed}
                      fixedLeft={searchBarLeft}
                      fixedWidth={searchBarWidth}
                    />
                  </div>
                )}
              </div>
              
              {/* Mobile: Pull-to-refresh enabled */}
              <div className="lg:hidden">
                <PullToRefresh onRefresh={handleRefresh}>
                  <SearchResults 
                    filters={filters}
                    setFilters={setFilters}
                    onFilterClick={handleFilterClick} 
                  />
                </PullToRefresh>
              </div>
              {/* Desktop: No pull-to-refresh */}
              <div className="hidden lg:block">
                <SearchResults 
                  filters={filters}
                  setFilters={setFilters}
                  onFilterClick={handleFilterClick} 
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
          <div className="sticky top-0 bg-background z-10 flex items-center justify-between px-4 py-3 border-b border-border">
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

      <Footer />
      <BackToTop />
    </div>
  );
}
