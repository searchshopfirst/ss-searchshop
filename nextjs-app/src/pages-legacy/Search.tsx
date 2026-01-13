/**
 * Universal Search Page (Multi-Vertical)
 * 
 * This page works with any vertical (RV, Boat, ATV, etc.) using
 * the /:vertical/search route pattern.
 * 
 * The vertical parameter drives:
 * - SEO meta tags and titles
 * - Filter options (different attributes per vertical)
 * - API endpoints (filtered by vertical)
 * - Content and copy
 */

import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useVertical } from "@/hooks/useVertical";
import SEOHead from "@/components/SEOHead";
import SearchBar from "@/components/SearchBar";
import FilterSidebar from "@/components/FilterSidebar";
import SearchResults from "@/components/SearchResults";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import ZipCodeModal from "@/components/ZipCodeModal";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GitCompare, X, SlidersHorizontal } from "lucide-react";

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
  exteriorColor?: string;
  horsepower?: [number, number];
  doors?: number;
  weight?: [number, number];
  dealerId?: string;
  greatDealsOnly?: boolean;
  // Extended attributes (dynamic features)
  extendedAttributes?: Record<string, string | boolean>;
}

export default function Search() {
  const { vertical, verticalConfig } = useVertical();
  const [, setLocation] = useLocation();
  const searchParams = useSearch();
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
  
  const [filters, setFilters] = useState<Filters>({
    zipcode: storedZipCode,
    distance: "", // No default distance - show national results unless user specifies a radius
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
    exteriorColor: undefined,
    horsepower: undefined,
    doors: undefined,
    weight: undefined,
    dealerId: undefined,
    greatDealsOnly: false,
    // Extended attributes
    extendedAttributes: {},
  });

  // Fetch vehicle types for the current vertical to resolve URL type slugs
  const typeEndpointMap: Record<string, string> = {
    rv: '/api/rv-types',
    boat: '/api/boat-types',
    cycle: '/api/cycle-types',
    atv: '/api/atv-types',
    auto: '/api/auto-types',
    snowmobile: '/api/snowmobile-types',
  };
  
  const { data: typesData } = useQuery<{ types: Array<{ id: number; searchSlug: string; displayName: string }> }>({
    queryKey: [typeEndpointMap[vertical] || '/api/rv-types'],
    enabled: !!vertical,
  });

  // Parse URL parameters and set filters (runs once when types are loaded)
  useEffect(() => {
    if (!typesData?.types || !searchParams) return;
    
    const urlParams = new URLSearchParams(searchParams);
    
    // Map vertical to its type parameter name
    const typeParamMap: Record<string, string> = {
      rv: 'rvType',
      boat: 'boatType',
      cycle: 'cycleType',
      atv: 'atvType',
      auto: 'autoType',
      snowmobile: 'snowmobileType',
    };
    
    const typeParam = typeParamMap[vertical];
    const typeSlug = urlParams.get(typeParam);
    
    if (typeSlug) {
      // Find the type by searchSlug
      const matchedType = typesData.types.find(t => t.searchSlug === typeSlug);
      if (matchedType) {
        setFilters(prev => ({
          ...prev,
          vehicleTypes: [String(matchedType.id)],
        }));
      }
    }
  }, [typesData, searchParams, vertical]);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Load compare list on mount
  useEffect(() => {
    setCompareList(getCompareList());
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
        if (data?.user?.preferredSearchDistance) {
          setFilters(prev => ({
            ...prev,
            distance: data.user.preferredSearchDistance
          }));
        }
      })
      .catch(() => {
        // User not logged in, ignore
      });
  }, []);

  const handleCompare = () => {
    if (compareList.length > 0) {
      const queryParams = compareList.map(id => `id=${id}`).join('&');
      setLocation(`/${vertical}/compare?${queryParams}`);
    }
  };

  const handleRemoveFromCompare = (vehicleId: string) => {
    const newList = compareList.filter(id => id !== vehicleId);
    setCompareList(newList);
    saveCompareList(newList);
  };

  const handleClearCompare = () => {
    setCompareList([]);
    saveCompareList([]);
  };

  const handleFilterChange = (newFilters: Filters) => {
    setFilters(newFilters);
  };
  
  const handleOpenFilterSection = (section: string) => {
    setOpenFilterSection(section);
  };

  // Sticky sidebar logic
  useEffect(() => {
    const handleScroll = () => {
      if (!sidebarContainerRef.current || !contentContainerRef.current) return;
      
      const sidebarContainer = sidebarContainerRef.current;
      const contentContainer = contentContainerRef.current;
      const sidebarRect = sidebarContainer.getBoundingClientRect();
      const contentRect = contentContainer.getBoundingClientRect();
      
      const headerHeight = 64;
      const stickyTop = headerHeight + 16;
      const footerBuffer = 100;
      
      const shouldBeFixed = sidebarRect.top <= stickyTop;
      const isNearFooter = window.innerHeight - contentRect.bottom > -footerBuffer;
      
      setIsSidebarFixed(shouldBeFixed && !isNearFooter);
      setIsNearFooter(isNearFooter && shouldBeFixed);
      
      if (!isSidebarFixed) {
        setSidebarLeft(sidebarRect.left);
        setSidebarTop(sidebarRect.top);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll);
    window.addEventListener('resize', handleScroll);
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isSidebarFixed]);

  // Sticky search bar logic
  useEffect(() => {
    const handleScroll = () => {
      if (!searchBarContainerRef.current) return;
      
      const searchBarContainer = searchBarContainerRef.current;
      const rect = searchBarContainer.getBoundingClientRect();
      const headerHeight = 64;
      
      const shouldBeFixed = rect.top <= headerHeight;
      setIsSearchBarFixed(shouldBeFixed);
      
      if (!shouldBeFixed) {
        setSearchBarLeft(rect.left);
        setSearchBarWidth(rect.width);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll);
    window.addEventListener('resize', handleScroll);
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  if (!verticalConfig) {
    return null; // Loading or invalid vertical
  }

  return (
    <>
      <SEOHead
        title={verticalConfig.seo.search.title}
        description={verticalConfig.seo.search.description}
        keywords={verticalConfig.seo.search.keywords}
        canonical={`${window.location.origin}/${vertical}/search`}
        vertical={verticalConfig}
      />
      
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 container mx-auto px-4 py-6 max-w-screen-2xl">
          <div className="grid grid-cols-12 gap-6">
            {/* Sidebar - hidden on mobile, shown on desktop */}
            <div className="hidden lg:block lg:col-span-3" style={{ minHeight: '600px' }}>
              <div ref={sidebarContainerRef} className="relative" style={{ minHeight: '600px' }}>
                <div
                  className={`
                    ${isSidebarFixed ? 'fixed top-20 z-20' : ''}
                    ${isNearFooter ? 'absolute bottom-0' : ''}
                  `}
                  style={
                    isSidebarFixed && !isNearFooter
                      ? {
                          left: `${sidebarLeft}px`,
                          width: sidebarContainerRef.current?.offsetWidth || 'auto',
                        }
                      : {}
                  }
                >
                  <FilterSidebar
                    filters={filters}
                    setFilters={handleFilterChange}
                    openSection={openFilterSection}
                  />
                </div>
              </div>
            </div>

            {/* Main Content - full width mobile, 9 cols desktop */}
            <div className="col-span-12 lg:col-span-9 min-h-[600px]" ref={contentContainerRef}>
              {/* Search Bar */}
              <div ref={searchBarContainerRef}>
                {isSearchBarFixed && (
                  <SearchBar 
                    isFixed={isSearchBarFixed}
                    fixedLeft={searchBarLeft}
                    fixedWidth={searchBarWidth}
                  />
                )}
              </div>

              {/* Search Results */}
              <SearchResults
                filters={filters}
                setFilters={handleFilterChange}
                onFilterClick={handleOpenFilterSection}
              />
            </div>
          </div>
        </main>

        <Footer />
        <BackToTop />

        {/* Compare Floating Button */}
        {compareList.length > 0 && (
          <div className="fixed bottom-6 right-6 z-50">
            <Button
              size="lg"
              className="shadow-lg gap-2"
              onClick={handleCompare}
              data-testid="button-compare-float"
            >
              <GitCompare className="w-5 h-5" />
              Compare ({compareList.length})
            </Button>
          </div>
        )}

        {/* Mobile Filter Sheet */}
        <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
          <SheetContent side="left" className="w-full sm:max-w-md overflow-y-auto">
            <SheetTitle className="sr-only">Filters</SheetTitle>
            <FilterSidebar
              filters={filters}
              setFilters={handleFilterChange}
              openSection={openFilterSection}
              onClose={() => setIsFilterOpen(false)}
            />
          </SheetContent>
        </Sheet>

        {/* Zipcode Modal */}
        <ZipCodeModal
          open={!filters.zipcode}
          onZipCodeSet={(zipcode: string) => {
            setFilters(prev => ({ ...prev, zipcode }));
          }}
        />
      </div>
    </>
  );
}
