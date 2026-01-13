import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Search, ChevronRight, ChevronLeft, ArrowRight, Sparkles, MapPin, Heart, Clock, Truck, Ship, Car, Bike, Mountain, Snowflake, TrendingDown, DollarSign, ShieldCheck, Package, ShoppingBag } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useImagePreload } from "@/hooks/use-image-preload";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import SEOHead from "@/components/SEOHead";
import { HomepageStructuredData } from "@/components/VehicleStructuredData";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMediaQuery } from "@/hooks/use-media-query";
import { WelcomeBackBanner } from "@/components/WelcomeBackBanner";
import { UserActivitySection } from "@/components/UserActivitySection";
import { SignInPromptBanner } from "@/components/SignInPromptBanner";
import { useZipcode } from "@/hooks/use-zipcode";
import { RootHomeSearchInput } from "@/components/RootHomeSearchInput";
import { AdZone, ShowcaseAdData } from "@/components/AdZone";
import { CollectionBoxDisplay } from "@/components/CollectionBox";
import { CreativeBanner } from "@/components/CreativeBanner";
import { BuyingGuidesSection } from "@/components/BuyingGuidesSection";
import logoUrl from "@assets/2024newlogo@2x_1761498247150.png";

// Static images
const heroImage = "/home-page/home-hero.jpg";
const homeHeroVideo = "/home-hero-video.mp4";

// Default vehicle card images (fallbacks if API fails)
const DEFAULT_VEHICLE_IMAGES: Record<string, string> = {
  atv: "/home-page/vehicle-cards/atv-card.jpg",
  auto: "/home-page/vehicle-cards/auto-card.jpg",
  boat: "/home-page/vehicle-cards/boat-card.jpg",
  cycle: "/home-page/vehicle-cards/motorcycle-card.jpg",
  rv: "/home-page/vehicle-cards/rv-card.jpg",
  snowmobile: "/home-page/vehicle-cards/snowmobile-card.jpg",
};

interface VerticalCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  count: string;
  image: string;
  available: boolean;
}

interface RecentSearch {
  id: string;
  searchQuery: string;
  vertical: string;
  resultCount: number;
  searchedAt: string;
}

interface PopularSearch {
  id: number;
  zone: string;
  label: string;
  url: string;
  vertical: string | null;
  displayOrder: number;
  isActive: boolean;
}

// Top Accessories Carousel - inline to avoid React duplication issues
interface FeaturedProduct {
  id: string;
  name: string;
  brand: string | null;
  price: string;
  salePrice: string | null;
  externalUrl: string;
  images: string[] | null;
  isFeatured: boolean;
}

function TopAccessoriesCarousel() {
  const [, setLocation] = useLocation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const { data, isLoading } = useQuery<{ products: FeaturedProduct[] }>({
    queryKey: ["/api/products/main-home-featured"],
  });

  const updateScrollButtons = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 280;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
      setTimeout(updateScrollButtons, 300);
    }
  };

  const products = data?.products || [];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold">Top Accessories</h2>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-green-600" />
            <span>Trusted manufacturers, quality guaranteed</span>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <div className="h-32 w-full bg-muted animate-pulse" />
              <CardContent className="p-3">
                <div className="h-4 w-3/4 mb-2 bg-muted animate-pulse rounded" />
                <div className="h-4 w-1/2 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">Top Accessories</h2>
          {products.length > 2 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => scroll("left")}
                disabled={!canScrollLeft}
                className="rounded-full"
                data-testid="button-accessories-scroll-left"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => scroll("right")}
                disabled={!canScrollRight}
                className="rounded-full"
                data-testid="button-accessories-scroll-right"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-green-600" />
          <span>Trusted manufacturers, quality guaranteed</span>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 -mx-1 px-1"
        onScroll={updateScrollButtons}
        style={{ scrollSnapType: "x mandatory" }}
      >
        {products.map((product) => {
          const imageUrl = product.images?.[0];
          return (
            <Card
              key={product.id}
              className="flex-shrink-0 w-[160px] md:w-[200px] h-[280px] md:h-[320px] overflow-hidden hover-elevate cursor-pointer flex flex-col"
              style={{ scrollSnapAlign: "start" }}
              onClick={() => setLocation(`/products/${product.id}`)}
              data-testid={`product-card-${product.id}`}
            >
              <div className="relative h-[120px] md:h-[140px] bg-white flex-shrink-0">
                <span className="absolute top-1 left-1 z-10 text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-white font-medium">
                  Top Pick
                </span>
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={product.name}
                    className="w-full h-full object-contain p-2"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
                  </div>
                )}
              </div>
              <CardContent className="p-3 flex flex-col flex-1">
                {product.brand && (
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1 truncate">
                    {product.brand}
                  </p>
                )}
                <h4 className="font-medium text-sm line-clamp-2 mb-2 flex-1" title={product.name}>
                  {product.name}
                </h4>
                <div className="flex items-center justify-between mt-auto">
                  <span className="text-sm text-muted-foreground">View Details</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// Recent Searches Section Component
function RecentSearchesSection() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Fetch recent searches from API
  const { data: recentSearchesData } = useQuery<{ searches: RecentSearch[] }>({
    queryKey: ['/api/user-activity/recent-searches'],
  });

  // Save search mutation
  const saveSearchMutation = useMutation({
    mutationFn: async (search: RecentSearch) => {
      return await apiRequest("POST", "/api/user/saved-searches", {
        name: search.searchQuery,
        filters: JSON.stringify({ q: search.searchQuery, vertical: search.vertical }),
        vertical: search.vertical,
        notificationsEnabled: false,
      });
    },
    onSuccess: () => {
      toast({
        title: "Search Saved",
        description: "This search has been added to your saved searches.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user/saved-searches'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Unable to Save",
        description: error.message.includes("401") 
          ? "Please sign in to save searches" 
          : "Failed to save search. Please try again.",
        variant: "destructive",
      });
    },
  });

  const recentSearches = recentSearchesData?.searches?.slice(0, 4) || [];

  if (recentSearches.length === 0) {
    return null;
  }

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 60) {
      return `${diffMins}m ago`;
    } else if (diffMins < 1440) {
      return `${Math.floor(diffMins / 60)}h ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  };

  return (
    <section className="py-6">
      <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
        <div className="px-4 md:px-4">
          <h2 className="text-2xl font-bold mb-6" data-testid="recent-searches-title">
            Recent Searches
          </h2>
          {/* Mobile: horizontal scrolling carousel */}
          <div className="md:hidden -mx-4 px-4">
            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-2">
              {recentSearches.map((search) => (
                <Card 
                  key={search.id}
                  className="hover-elevate active-elevate-2 cursor-pointer flex-shrink-0 w-[260px]"
                  onClick={() => setLocation(`/${search.vertical}/search?q=${encodeURIComponent(search.searchQuery)}`)}
                  data-testid={`recent-search-${search.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        <span>{formatTimestamp(search.searchedAt)}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 -mt-1 -mr-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          saveSearchMutation.mutate(search);
                        }}
                        disabled={saveSearchMutation.isPending}
                        data-testid={`button-save-search-${search.id}`}
                      >
                        <Heart className="w-4 h-4" />
                      </Button>
                    </div>
                    <h3 className="font-semibold text-sm mb-2 line-clamp-1">{search.searchQuery}</h3>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {search.resultCount.toLocaleString()} results
                      </span>
                      {search.resultCount > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          New
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
          {/* Desktop: grid layout */}
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentSearches.map((search) => (
              <Card 
                key={search.id}
                className="hover-elevate active-elevate-2 cursor-pointer"
                onClick={() => setLocation(`/${search.vertical}/search?q=${encodeURIComponent(search.searchQuery)}`)}
                data-testid={`recent-search-desktop-${search.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>{formatTimestamp(search.searchedAt)}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 -mt-1 -mr-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        saveSearchMutation.mutate(search);
                      }}
                      disabled={saveSearchMutation.isPending}
                      data-testid={`button-save-search-desktop-${search.id}`}
                    >
                      <Heart className="w-4 h-4" />
                    </Button>
                  </div>
                  <h3 className="font-semibold text-sm mb-2">{search.searchQuery}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {search.resultCount.toLocaleString()} results
                    </span>
                    {search.resultCount > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        New
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Sticky Vertical Navigation Component
function StickyVerticalNav() {
  const [, setLocation] = useLocation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Show sticky nav after scrolling past hero section (around 500px)
      setIsVisible(window.scrollY > 500);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const quickVerticals = [
    { name: "RVs", slug: "rv", icon: Truck },
    { name: "Boats", slug: "boat", icon: Ship },
    { name: "Autos", slug: "auto", icon: Car },
    { name: "Cycles", slug: "cycle", icon: Bike },
    { name: "ATVs", slug: "atv", icon: Mountain },
    { name: "Sleds", slug: "snowmobile", icon: Snowflake },
  ];

  if (!isVisible) return null;

  return (
    <div 
      className="sticky top-0 z-40 bg-white dark:bg-background border-b shadow-sm"
      data-testid="sticky-vertical-nav"
    >
      <div className="max-w-screen-2xl mx-auto px-4">
        <div className="flex items-center gap-1 py-2 overflow-x-auto scrollbar-hide">
          {quickVerticals.map((vertical) => (
            <button
              key={vertical.slug}
              onClick={() => setLocation(`/${vertical.slug}/search`)}
              className="flex flex-col items-center gap-1 px-3 py-2 min-w-[70px] hover-elevate active-elevate-2 rounded-md transition-colors"
              data-testid={`sticky-nav-${vertical.slug}`}
            >
              <vertical.icon className="w-5 h-5 text-primary" />
              <span className="text-xs font-medium whitespace-nowrap">{vertical.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Type for pending filter when user clicks action button before selecting vertical
interface PendingFilterData {
  type: 'greatDeals' | 'newArrivals' | 'under50k' | 'under25k' | 'shopNew' | 'shopUsed' | 'sell' | 'search';
  query?: string;
}
type PendingFilter = PendingFilterData | null;

export default function UniversalHome() {
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [verticalModalOpen, setVerticalModalOpen] = useState(false);
  const [pendingFilter, setPendingFilter] = useState<PendingFilter>(null);
  const [showcaseData, setShowcaseData] = useState<ShowcaseAdData | null>(null);
  const [showcaseData2, setShowcaseData2] = useState<ShowcaseAdData | null>(null);
  const { savedZipcode } = useZipcode();
  const isDesktop = useMediaQuery("(min-width: 768px)");

  // Handle action button click - show vertical modal with pending filter
  const handleActionClick = (filterType: PendingFilterData['type']) => {
    if (filterType === 'sell') {
      setLocation('/sell');
      return;
    }
    setPendingFilter({ type: filterType });
    setVerticalModalOpen(true);
  };

  // Handle vertical selection with pending filter
  const handleVerticalSelect = (verticalSlug: string) => {
    setVerticalModalOpen(false);
    
    const params = new URLSearchParams();
    if (savedZipcode) params.set("zipcode", savedZipcode);
    
    if (pendingFilter) {
      switch (pendingFilter.type) {
        case 'greatDeals':
          params.set("greatDealsOnly", "true");
          break;
        case 'newArrivals':
          params.set("sortBy", "newest");
          break;
        case 'under50k':
          params.set("maxPrice", "50000");
          break;
        case 'under25k':
          params.set("maxPrice", "25000");
          break;
        case 'shopNew':
          params.set("condition", "new");
          break;
        case 'shopUsed':
          params.set("condition", "used");
          break;
        case 'search':
          if (pendingFilter.query) params.set("q", pendingFilter.query);
          break;
      }
    }
    
    setPendingFilter(null);
    setLocation(`/${verticalSlug}/search?${params.toString()}`);
  };
  
  // Fetch vehicle images from API (can be managed from admin panel)
  const { data: vehicleImagesData } = useQuery<{ images: Record<string, string> }>({
    queryKey: ['/api/vehicle-images'],
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    gcTime: 1000 * 60 * 30, // Keep in cache for 30 minutes
  });
  
  const vehicleImages = vehicleImagesData?.images || DEFAULT_VEHICLE_IMAGES;
  
  useImagePreload([heroImage, vehicleImages.rv, vehicleImages.boat, vehicleImages.atv]);

  // Fetch inventory counts from API - with staleTime to reduce refetches
  const { data: inventoryCounts } = useQuery<Record<string, number>>({
    queryKey: ['/api/vehicles/inventory-counts'],
    staleTime: 1000 * 60 * 10, // Cache for 10 minutes
    gcTime: 1000 * 60 * 30, // Keep in cache for 30 minutes
  });

  // Fetch platform stats (total vehicles and dealers) - with staleTime
  const { data: platformStats } = useQuery<{ totalVehicles: number; totalDealers: number }>({
    queryKey: ['/api/stats/platform'],
    staleTime: 1000 * 60 * 10, // Cache for 10 minutes
    gcTime: 1000 * 60 * 30, // Keep in cache for 30 minutes
  });

  const formatCount = (count: number | undefined): string => {
    if (!count || count === 0) return "Browse Now";
    return count.toLocaleString();
  };

  const verticals: VerticalCategory[] = [
    {
      id: "atv",
      name: "ATVs & UTVs",
      slug: "atv",
      description: "All-Terrain Vehicles & Side-by-Sides",
      count: formatCount(inventoryCounts?.atv),
      image: vehicleImages.atv,
      available: true,
    },
    {
      id: "auto",
      name: "Autos",
      slug: "auto",
      description: "Cars, Trucks, SUVs & Vans",
      count: formatCount(inventoryCounts?.auto),
      image: vehicleImages.auto,
      available: true,
    },
    {
      id: "boat",
      name: "Boats & PWCs",
      slug: "boat",
      description: "Powerboats, Sailboats, Jet Skis & WaveRunners",
      count: formatCount(inventoryCounts?.boat),
      image: vehicleImages.boat,
      available: true,
    },
    {
      id: "cycle",
      name: "Motorcycles",
      slug: "cycle",
      description: "Street Bikes, Cruisers, Sport & Adventure Bikes",
      count: formatCount(inventoryCounts?.cycle),
      image: vehicleImages.cycle,
      available: true,
    },
    {
      id: "rv",
      name: "RVs",
      slug: "rv",
      description: "Motorhomes, Travel Trailers, Fifth Wheels & More",
      count: formatCount(inventoryCounts?.rv),
      image: vehicleImages.rv,
      available: true,
    },
    {
      id: "snowmobile",
      name: "Snowmobiles",
      slug: "snowmobile",
      description: "Trail, Mountain & Touring Sleds",
      count: formatCount(inventoryCounts?.snowmobile),
      image: vehicleImages.snowmobile,
      available: true,
    },
  ];

  const handleVerticalClick = (slug: string) => {
    // Navigate to the vertical's home page
    setLocation(`/${slug}/`);
  };

  const handleUniversalSearch = async (customQuery?: string) => {
    const queryToUse = customQuery ?? searchQuery;
    
    // If no search query, show vertical selection modal
    if (!queryToUse || queryToUse.trim() === "") {
      setVerticalModalOpen(true);
      return;
    }
    
    // Smart vertical detection based on search query
    let detectedVertical = "rv"; // Default to RV
    
    if (queryToUse && queryToUse.length >= 2) {
      try {
        // Use autocomplete to detect vertical based on search query
        const response = await fetch(`/api/search/autocomplete?q=${encodeURIComponent(queryToUse)}`);
        if (response.ok) {
          const data = await response.json();
          const suggestions = data.suggestions || [];
          
          // Check if we have suggestions - the first suggestion gives us the best match
          if (suggestions.length > 0) {
            const firstSuggestion = suggestions[0];
            // The autocomplete returns makes/models, we can infer vertical from context
            // For now, we'll check common keywords to determine vertical
            const queryLower = queryToUse.toLowerCase();
            
            // Boat keywords
            if (queryLower.includes('boat') || queryLower.includes('pontoon') || 
                queryLower.includes('fishing') || queryLower.includes('yacht') ||
                queryLower.includes('bass') || queryLower.includes('ski')) {
              detectedVertical = "boat";
            }
            // Motorcycle keywords
            else if (queryLower.includes('bike') || queryLower.includes('motorcycle') ||
                     queryLower.includes('harley') || queryLower.includes('honda') ||
                     queryLower.includes('yamaha') || queryLower.includes('kawasaki') ||
                     queryLower.includes('suzuki') || queryLower.includes('ducati') ||
                     queryLower.includes('cruiser') || queryLower.includes('sportbike')) {
              detectedVertical = "cycle";
            }
            // Auto keywords
            else if (queryLower.includes('car') || queryLower.includes('truck') ||
                     queryLower.includes('suv') || queryLower.includes('sedan') ||
                     queryLower.includes('ford') || queryLower.includes('chevy') ||
                     queryLower.includes('toyota') || queryLower.includes('dodge')) {
              detectedVertical = "auto";
            }
            // ATV keywords
            else if (queryLower.includes('atv') || queryLower.includes('utv') ||
                     queryLower.includes('side by side') || queryLower.includes('polaris') ||
                     queryLower.includes('can-am') || queryLower.includes('canam')) {
              detectedVertical = "atv";
            }
            // Snowmobile keywords
            else if (queryLower.includes('sled') || queryLower.includes('snowmobile') ||
                     queryLower.includes('ski-doo') || queryLower.includes('arctic cat')) {
              detectedVertical = "snowmobile";
            }
            // RV keywords or default
            else if (queryLower.includes('rv') || queryLower.includes('motorhome') ||
                     queryLower.includes('trailer') || queryLower.includes('fifth wheel') ||
                     queryLower.includes('camper') || queryLower.includes('class')) {
              detectedVertical = "rv";
            }
          }
        }
      } catch (error) {
        console.error("Error detecting vertical:", error);
        // Fall back to default vertical (rv)
      }
    }
    
    // Navigate to detected vertical with search query
    const params = new URLSearchParams();
    if (queryToUse) params.set("q", queryToUse);
    if (savedZipcode) params.set("zipcode", savedZipcode);
    
    setLocation(`/${detectedVertical}/search?${params.toString()}`);
  };

  // Fetch popular searches from API
  const { data: popularSearchesData } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ['/api/popular-searches', 'root_home'],
    queryFn: async () => {
      const res = await fetch('/api/popular-searches/root_home');
      if (!res.ok) throw new Error('Failed to fetch popular searches');
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
  
  const popularSearches = popularSearchesData?.searches || [];

  // Set body background to match gray section
  useEffect(() => {
    document.body.style.background = '#EAEAEA';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  return (
    <>
      <SEOHead
        title="Find Your Perfect Vehicle - RVs, Boats, ATVs, Autos & More"
        description="Search thousands of vehicles for sale nationwide. Browse RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers. Compare prices, get financing, and find your perfect vehicle today."
        keywords={['vehicles for sale', 'rv for sale', 'boats for sale', 'atv for sale', 'motorcycles for sale', 'cars for sale', 'snowmobiles for sale', 'vehicle marketplace', 'buy vehicles online']}
        ogType="website"
        canonical={window.location.origin + '/'}
      />
      <HomepageStructuredData
        siteName="SearchShop"
        siteUrl={window.location.origin}
        description="Find your perfect vehicle. Search thousands of RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers nationwide."
        searchUrl={`${window.location.origin}/rv/search`}
      />
      <StickyVerticalNav />
      <div className="min-h-screen">
        {/* Hero Section - matching vertical home page design */}
        <section className="relative pt-[35px] md:pt-[80px] pb-0 overflow-visible z-40" style={{ background: 'hsl(206, 80%, 39%)' }}>
          {/* Gradient overlays for visual depth */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/20"></div>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"></div>
          
          {/* Decorative circles */}
          <div className="absolute top-0 left-0 w-96 h-96 bg-white/5 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl"></div>
          <div className="absolute bottom-0 right-0 w-80 h-80 bg-black/10 rounded-full translate-x-1/3 translate-y-1/3 blur-2xl"></div>
          <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-white/5 rounded-full blur-2xl"></div>
          
          {/* Subtle wave pattern overlay */}
          <div className="absolute inset-0 opacity-10" style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 320'%3E%3Cpath fill='%23ffffff' d='M0,160L48,170.7C96,181,192,203,288,197.3C384,192,480,160,576,154.7C672,149,768,171,864,181.3C960,192,1056,192,1152,176C1248,160,1344,128,1392,112L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'%3E%3C/path%3E%3C/svg%3E")`,
            backgroundSize: 'cover',
            backgroundPosition: 'bottom',
          }}></div>
          <div className="relative mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
            <div className="max-w-3xl mx-auto text-center pt-1 md:pt-8">
              <h1 className="hidden md:block text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="hero-title">
                Find Your Perfect Vehicle
              </h1>
              <p className="hidden md:block text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-4">
                Thousands of ATVs, Autos, Boats, Cycles, RVs & Snowmobiles.
              </p>
              
              {/* Hero Search Card - positioned to overlap hero bottom */}
              <div className="translate-y-[25%] md:translate-y-[35%]">
                <Card className="shadow-lg relative z-50">
                  <CardContent className="p-6 pb-8 overflow-visible">
                    {/* Quick filter links */}
                    <div className="flex flex-wrap justify-center gap-2 mb-4">
                      <button 
                        onClick={() => handleActionClick('greatDeals')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                        data-testid="link-great-deals"
                      >
                        <TrendingDown className="w-4 h-4" />
                        Great Deals
                      </button>
                      <button 
                        onClick={() => handleActionClick('newArrivals')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                        data-testid="link-new-arrivals"
                      >
                        <Sparkles className="w-4 h-4" />
                        New Arrivals
                      </button>
                      <button 
                        onClick={() => handleActionClick('under50k')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                        data-testid="link-under-50k"
                      >
                        <DollarSign className="w-4 h-4" />
                        Under $50k
                      </button>
                      <button 
                        onClick={() => handleActionClick('under25k')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                        data-testid="link-under-25k"
                      >
                        <DollarSign className="w-4 h-4" />
                        Under $25k
                      </button>
                    </div>
                    <RootHomeSearchInput
                      value={searchQuery}
                      onChange={setSearchQuery}
                      onSearch={handleUniversalSearch}
                      onVerticalSelect={(slug) => setLocation(`/${slug}/`)}
                      onSuggestionSelect={(query, vertical) => setLocation(`/${vertical}/search?q=${encodeURIComponent(query)}`)}
                      placeholder="Search make, model, or type..."
                      className="h-10"
                      data-testid="input-search-query"
                      hideDropdown={true}
                    />
                    {/* Quick action buttons */}
                    <div className="flex flex-wrap justify-center gap-3 mt-5">
                      <Button 
                        variant="outline" 
                        className="min-w-[100px]"
                        onClick={() => handleActionClick('shopNew')}
                        data-testid="button-shop-new"
                      >
                        Shop New
                      </Button>
                      <Button 
                        variant="outline" 
                        className="min-w-[100px]"
                        onClick={() => handleActionClick('shopUsed')}
                        data-testid="button-shop-used"
                      >
                        Shop Used
                      </Button>
                      <Button 
                        variant="outline" 
                        className="min-w-[100px]"
                        onClick={() => handleActionClick('sell')}
                        data-testid="button-sell"
                      >
                        Sell
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Light background section - from below hero to above Vehiscore */}
        <div 
          className="relative z-0 pt-[50px] md:pt-32" 
          style={{ 
            background: '#F4F8FA'
          }}
        >
        {/* Browse by Vehicle Type */}
        <section className="pt-4 pb-8">
          <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
            <div className="text-center mb-4">
              <h2 className="text-lg sm:text-2xl md:text-4xl font-bold mb-3" data-testid="browse-title">
                Browse by Vehicle Type
              </h2>
              <div className="w-16 h-1 mx-auto rounded-full" style={{ background: 'hsl(206, 80%, 39%)' }} />
            </div>

            <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
              {verticals.map((vertical) => {
                const useCustomStyle = vertical.id === 'rv' || vertical.id === 'cycle' || vertical.id === 'snowmobile' || vertical.id === 'auto' || vertical.id === 'boat' || vertical.id === 'atv';
                const cardBgColor = useCustomStyle ? '#FFFFFF' : '#FCFCFC';
                return (
                  <Card
                    key={vertical.id}
                    style={{ backgroundColor: cardBgColor, borderColor: '#E8ECF0' }}
                    className={`${
                      vertical.available
                        ? "hover-elevate active-elevate-2 cursor-pointer hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)]"
                        : "opacity-60 cursor-not-allowed"
                    } transition-all aspect-square p-0`}
                    onClick={() => vertical.available && handleVerticalClick(vertical.slug)}
                    data-testid={`vertical-${vertical.slug}`}
                  >
                    <CardContent className={`py-0 px-0 h-full flex flex-col`}>
                      <div
                        className="flex items-center justify-center overflow-hidden flex-1 rounded-t-lg bg-white"
                        style={{ backgroundColor: '#FFFFFF' }}
                      >
                        <img
                          src={vertical.image}
                          alt={vertical.name}
                          className="w-full h-full object-contain"
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                        />
                      </div>
                      <div className="text-center py-2">
                        <h3 className="text-sm font-bold">{vertical.name}</h3>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Sign In Prompt Banner */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-5 px-6 mt-6 rounded-lg border border-amber-500/20 bg-white shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30">
                  <Sparkles className="w-5 h-5 text-amber-600" />
                </div>
                <p className="text-sm md:text-base font-medium text-foreground">
                  Sign in for personalized recommendations and more!
                </p>
              </div>
              <Button
                onClick={() => setLocation("/login")}
                data-testid="button-sign-in-prompt"
              >
                Sign in or create an account
              </Button>
            </div>

          </div>
        </section>

        </div>

        {/* Popular Searches & Banner Ad - Full width light background section */}
        <section className="py-8 w-full" style={{ backgroundColor: '#F4F8FA' }}>
          <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
            <div className="flex flex-col gap-6">

              {/* Popular Searches */}
              <div className="w-full">
                <h2 className="text-2xl font-bold mb-4" data-testid="popular-searches-title">
                  Popular Searches
                </h2>
                <div className="flex flex-wrap gap-2">
                  {popularSearches.length > 0 ? (
                    popularSearches.slice(0, 10).map((search) => (
                      <button
                        key={search.id}
                        onClick={() => setLocation(search.url)}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold hover-elevate active-elevate-2 transition-all border border-[#3F6EAF]/30 bg-white text-[#3F6EAF] hover:bg-[#EBF5FE] hover:border-[#3F6EAF]"
                        data-testid={`popular-search-${search.id}`}
                      >
                        {search.label}
                      </button>
                    ))
                  ) : null}
                </div>
              </div>

              {/* Showcase Dealer Card */}
              <Card className="overflow-hidden shadow-lg border-0">
                <CardContent className="p-0">
                  <div className="grid md:grid-cols-2 gap-0">
                    {/* Left side - Content */}
                    <div className="p-6 md:p-8 flex flex-col justify-center bg-gradient-to-br from-primary/5 to-primary/10">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-green-500 px-3 py-1.5 rounded-full mb-4 w-fit shadow-sm">
                        <Sparkles className="w-3.5 h-3.5" />
                        Featured Partner
                      </div>
                      <h2 className="text-2xl md:text-3xl font-bold mb-2">
                        {showcaseData?.dealerName || "Showcase Dealer"}
                      </h2>
                      <p className="text-muted-foreground mb-5 text-sm md:text-base">
                        Buy from a SearchShop Trusted Dealer with verified inventory and excellent customer service.
                      </p>
                      <div>
                        <Button 
                          size="lg" 
                          onClick={() => setLocation(showcaseData?.dealerId ? `/dealer/${showcaseData.dealerId}` : "/dealers")}
                          data-testid="button-shop-showcase-dealer"
                          className="bg-primary hover:bg-primary/90 text-white shadow-md"
                        >
                          Shop Now
                          <ChevronRight className="w-4 h-4 ml-2" />
                        </Button>
                      </div>
                    </div>
                    
                    {/* Right side - Banner Ad with Description */}
                    <div className="bg-white p-4 md:p-6 flex flex-col items-center justify-center gap-4">
                      <AdZone 
                        zoneKey="home-hero-banner" 
                        className="w-full flex justify-center" 
                        onShowcaseData={setShowcaseData}
                      />
                      {showcaseData?.showcaseDescription && (
                        <p className="text-sm text-muted-foreground text-left max-w-[1000px] leading-relaxed">
                          {showcaseData.showcaseDescription}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

            </div>
          </div>
        </section>

        {/* User Activity Section - only shows if user has recently viewed items */}
        <UserActivitySection />

        {/* Light background section - Vehiscore */}
        <section className="py-4 w-full" style={{ backgroundColor: '#F4F8FA' }}>
          <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>

            {/* Vehiscore Section */}
            <div>
              <Card className="overflow-hidden shadow-xl">
                <CardContent className="p-0">
                  <div className="grid md:grid-cols-2 gap-0">
                    {/* Left side - Content */}
                    <div className="p-8 md:p-10 flex flex-col justify-center">
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-primary/10 shadow-sm mb-6 w-fit">
                        <img 
                          src="/images/vehiscore-v-logo.png" 
                          alt="Vehiscore" 
                          className="w-4 h-4 object-contain"
                        />
                        <span className="text-sm font-semibold bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">Vehiscore</span>
                      </div>
                      <h2 className="text-3xl md:text-4xl font-bold mb-3">
                        Find Your Perfect Match
                      </h2>
                      <p className="text-muted-foreground mb-6 text-sm md:text-base">
                        Answer a few questions and Scout will search thousands of vehicles to find your ideal match.
                      </p>
                      <div>
                        <Button 
                          size="lg" 
                          onClick={() => setLocation("/vehiscore")}
                          data-testid="button-try-vehiscore"
                          className="bg-gradient-to-r from-[#5B89FF] via-[#A770EF] to-[#FF6EFF] hover:opacity-90 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate"
                        >
                          Try Vehiscore
                          <ChevronRight className="w-4 h-4 ml-2" />
                        </Button>
                      </div>
                    </div>
                    
                    {/* Right side - Logo */}
                    <div className="bg-white dark:bg-card p-8 md:p-10 flex flex-col items-center justify-center">
                      <img
                        src="/images/vehiscore-logo.png"
                        alt="Vehiscore Logo"
                        className="max-w-full h-auto mb-4"
                        style={{ maxHeight: "100px" }}
                        loading="lazy"
                        decoding="async"
                      />
                      <p className="text-xs font-medium text-muted-foreground text-center">
                        Patent Pending Technology
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

          </div>
        </section>

        {/* Continue with light background section for remaining content */}
        <div 
          className="relative z-0" 
          style={{ 
            background: '#F4F8FA'
          }}
        >
        {/* Creative Theme Banners */}
        <CreativeBanner />

        {/* Buying Guides Section */}
        <BuyingGuidesSection />

        {/* Showcase Dealer Card 2 - Below Buying Guides */}
        <section className="py-6 w-full" style={{ backgroundColor: '#F4F8FA' }}>
          <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
            <Card className="overflow-hidden shadow-lg border-0">
              <CardContent className="p-0">
                <div className="grid md:grid-cols-2 gap-0">
                  {/* Left side - Content */}
                  <div className="p-6 md:p-8 flex flex-col justify-center bg-gradient-to-br from-primary/5 to-primary/10">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-green-500 px-3 py-1.5 rounded-full mb-4 w-fit shadow-sm">
                      <Sparkles className="w-3.5 h-3.5" />
                      Featured Partner
                    </div>
                    <h2 className="text-2xl md:text-3xl font-bold mb-2">
                      {showcaseData2?.dealerName || "Showcase Dealer"}
                    </h2>
                    <p className="text-muted-foreground mb-5 text-sm md:text-base">
                      Buy from a SearchShop Trusted Dealer with verified inventory and excellent customer service.
                    </p>
                    <div>
                      <Button 
                        size="lg" 
                        onClick={() => setLocation(showcaseData2?.dealerId ? `/dealer/${showcaseData2.dealerId}` : "/dealers")}
                        data-testid="button-shop-showcase-dealer-2"
                        className="bg-primary hover:bg-primary/90 text-white shadow-md"
                      >
                        Shop Now
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                  
                  {/* Right side - Banner Ad with Description */}
                  <div className="bg-white p-4 md:p-6 flex flex-col items-center justify-center gap-4">
                    <AdZone 
                      zoneKey="home-below-verticals" 
                      className="w-full flex justify-center" 
                      onShowcaseData={setShowcaseData2}
                    />
                    {showcaseData2?.showcaseDescription && (
                      <p className="text-sm text-muted-foreground text-left max-w-[1000px] leading-relaxed">
                        {showcaseData2.showcaseDescription}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Curated Collection Boxes */}
        <section className="pt-4 pb-8">
          <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
            <h2 className="text-2xl font-bold mb-6" data-testid="heading-featured-categories">Featured Categories</h2>
            <CollectionBoxDisplay zone="root_home" />
          </div>
        </section>

        {/* Top Accessories */}
        <section className="py-8">
          <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
            <TopAccessoriesCarousel />
          </div>
        </section>

        {/* Vertical Selection - Modal on desktop, Drawer on mobile */}
        {isDesktop ? (
          <Dialog open={verticalModalOpen} onOpenChange={setVerticalModalOpen}>
            <DialogContent className="sm:max-w-[700px]">
              <DialogHeader className="space-y-1 pb-2">
                <DialogTitle className="text-lg">Select a Vehicle Type</DialogTitle>
                <DialogDescription className="text-sm">
                  Choose the type of vehicle you're looking for
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {verticals.map((vertical) => (
                  <Button
                    key={vertical.slug}
                    variant="outline"
                    className="h-auto py-4 flex flex-col items-center gap-2 hover-elevate active-elevate-2"
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#e5e5e5' }}
                    onClick={() => handleVerticalSelect(vertical.slug)}
                    data-testid={`button-select-vertical-${vertical.slug}`}
                  >
                    <div 
                      className="w-full h-16 flex items-center justify-center overflow-hidden"
                    >
                      <img 
                        src={vertical.image} 
                        alt={vertical.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-center w-full">
                      <div className="font-semibold text-sm leading-tight whitespace-normal">{vertical.name}</div>
                      <div className="text-xs text-muted-foreground mt-1 whitespace-normal">
                        {vertical.description}
                      </div>
                    </div>
                  </Button>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        ) : (
          <Drawer open={verticalModalOpen} onOpenChange={setVerticalModalOpen}>
            <DrawerContent className="px-4 pb-5">
              <DrawerHeader className="space-y-1 pb-2">
                <DrawerTitle className="text-lg">Select a Vehicle Type</DrawerTitle>
                <DrawerDescription className="text-xs">
                  Choose the type of vehicle you're looking for
                </DrawerDescription>
              </DrawerHeader>
              <div className="grid grid-cols-2 gap-2 px-4">
                {verticals.map((vertical) => (
                  <Button
                    key={vertical.slug}
                    variant="outline"
                    className="h-auto py-2 flex flex-col items-center gap-1.5 hover-elevate active-elevate-2 w-full"
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#e5e5e5' }}
                    onClick={() => handleVerticalSelect(vertical.slug)}
                    data-testid={`button-select-vertical-${vertical.slug}`}
                  >
                    <div 
                      className="w-full h-16 flex items-center justify-center overflow-hidden"
                    >
                      <img 
                        src={vertical.image} 
                        alt={vertical.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-center w-full">
                      <div className="font-semibold text-xs leading-tight">{vertical.name}</div>
                    </div>
                  </Button>
                ))}
              </div>
            </DrawerContent>
          </Drawer>
        )}

        </div>

        {/* Footer - Full width outside max-width wrapper */}
        <div style={{ background: 'hsl(var(--background))' }}>
          <Footer />
        </div>
        <BackToTop />
      </div>
</>
  );
}
