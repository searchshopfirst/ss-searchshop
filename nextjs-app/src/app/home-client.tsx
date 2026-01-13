"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, ChevronRight, Sparkles, MapPin } from "lucide-react";
import { VERTICAL_LIST, VerticalIcon } from "@/components/VerticalIcons";
import { throttle } from "@/lib/throttle";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useImagePreload } from "@/hooks/use-image-preload";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { HomepageStructuredData } from "@/components/VehicleStructuredData";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMediaQuery } from "@/hooks/use-media-query";
import { WelcomeBackBanner } from "@/components/WelcomeBackBanner";
import { UserActivitySection } from "@/components/UserActivitySection";
import { SignInPromptBanner } from "@/components/SignInPromptBanner";
import { useZipcode } from "@/hooks/use-zipcode";
import { RootHomeSearchInput } from "@/components/RootHomeSearchInput";
import { AdZone } from "@/components/AdZone";
import { CollectionBoxDisplay } from "@/components/CollectionBox";
import { BuyingGuidesSection } from "@/components/BuyingGuidesSection";
import dynamic from "next/dynamic";

const RecommendedAccessories = dynamic(
  () => import("@/components/RecommendedAccessories").then(mod => mod.RecommendedAccessories),
  { ssr: false }
);

const heroImage = "https://ik.imagekit.io/searchshop/home-page/tr:w-2400,q-90,f-webp/home-hero.jpg";
const homeHeroVideo = "/home-hero-video.mp4";
import rvImageLocal from "@assets/homepage-rv-card.png";
import boatImageLocal from "@assets/homepage-boat-card.png";
import autoImageLocal from "@assets/homepage-auto-card.png";
import cycleImageLocal from "@assets/homepage-cycle-card.png";
import atvImageLocal from "@assets/homepage-atv-card.png";
import snowmobileImageLocal from "@assets/homepage-snowmobile-card.png";
const rvImage = typeof rvImageLocal === 'string' ? rvImageLocal : rvImageLocal.src;
const boatImage = typeof boatImageLocal === 'string' ? boatImageLocal : boatImageLocal.src;
const autoImage = typeof autoImageLocal === 'string' ? autoImageLocal : autoImageLocal.src;
const cycleImage = typeof cycleImageLocal === 'string' ? cycleImageLocal : cycleImageLocal.src;
const atvImage = typeof atvImageLocal === 'string' ? atvImageLocal : atvImageLocal.src;
const snowmobileImage = typeof snowmobileImageLocal === 'string' ? snowmobileImageLocal : snowmobileImageLocal.src;

interface VerticalCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  count: string;
  image: string;
  available: boolean;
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

function StickyVerticalNav() {
  const router = useRouter();
  const [isVisible, setIsVisible] = useState(false);

  const throttledHandleScroll = useMemo(
    () => throttle(() => {
      setIsVisible(window.scrollY > 500);
    }, 100),
    []
  );

  useEffect(() => {
    window.addEventListener('scroll', throttledHandleScroll, { passive: true });
    return () => window.removeEventListener('scroll', throttledHandleScroll);
  }, [throttledHandleScroll]);

  if (!isVisible) return null;

  return (
    <div 
      className="sticky top-0 z-40 bg-white dark:bg-background border-b shadow-sm"
      data-testid="sticky-vertical-nav"
    >
      <div className="max-w-screen-2xl mx-auto px-4">
        <div className="flex items-center gap-1 py-2 overflow-x-auto scrollbar-hide">
          {VERTICAL_LIST.map((v) => (
            <button
              key={v.slug}
              onClick={() => router.push(`/${v.slug}/search`)}
              className="flex flex-col items-center gap-1 px-3 py-2 min-w-[70px] hover-elevate active-elevate-2 rounded-md transition-colors"
              data-testid={`sticky-nav-${v.slug}`}
            >
              <VerticalIcon vertical={v.slug} size="md" />
              <span className="text-xs font-medium whitespace-nowrap">{v.shortLabel}</span>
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

export default function HomeClient() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [verticalModalOpen, setVerticalModalOpen] = useState(false);
  const [pendingFilter, setPendingFilter] = useState<PendingFilter>(null);
  const { savedZipcode } = useZipcode();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [siteUrl, setSiteUrl] = useState("");
  
  useImagePreload([heroImage, rvImage, boatImage, atvImage]);

  useEffect(() => {
    setSiteUrl(window.location.origin);
  }, []);

  const { data: inventoryCounts } = useQuery<Record<string, number>>({
    queryKey: ['/api/vehicles/inventory-counts'],
  });

  const { data: platformStats } = useQuery<{ totalVehicles: number; totalDealers: number }>({
    queryKey: ['/api/stats/platform'],
  });

  const formatCount = (count: number | undefined): string => {
    if (!count || count === 0) return "Browse Now";
    return count.toLocaleString();
  };

  const verticals: VerticalCategory[] = [
    {
      id: "atv",
      name: "ATV & UTV",
      slug: "atv",
      description: "All-Terrain Vehicles & Side-by-Sides",
      count: formatCount(inventoryCounts?.atv),
      image: atvImage,
      available: true,
    },
    {
      id: "auto",
      name: "Auto",
      slug: "auto",
      description: "Cars, Trucks, SUVs & Vans",
      count: formatCount(inventoryCounts?.auto),
      image: autoImage,
      available: true,
    },
    {
      id: "boat",
      name: "Boat & PWC",
      slug: "boat",
      description: "Powerboats, Sailboats, Jet Skis & WaveRunners",
      count: formatCount(inventoryCounts?.boat),
      image: boatImage,
      available: true,
    },
    {
      id: "cycle",
      name: "Motorcycle",
      slug: "cycle",
      description: "Street Bikes, Cruisers, Sport & Adventure Bikes",
      count: formatCount(inventoryCounts?.cycle),
      image: cycleImage,
      available: true,
    },
    {
      id: "rv",
      name: "RV",
      slug: "rv",
      description: "Motorhomes, Travel Trailers, Fifth Wheels & More",
      count: formatCount(inventoryCounts?.rv),
      image: rvImage,
      available: true,
    },
    {
      id: "snowmobile",
      name: "Snowmobile",
      slug: "snowmobile",
      description: "Trail, Mountain & Touring Sleds",
      count: formatCount(inventoryCounts?.snowmobile),
      image: snowmobileImage,
      available: true,
    },
  ];

  const handleVerticalClick = (slug: string) => {
    router.push(`/${slug}/`);
  };

  // Handle action button click - show vertical modal with pending filter
  const handleActionClick = (filterType: PendingFilterData['type']) => {
    if (filterType === 'sell') {
      router.push('/sell');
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
    const queryString = params.toString();
    router.push(`/${verticalSlug}/search${queryString ? `?${queryString}` : ''}`);
  };

  const handleUniversalSearch = async (customQuery?: string) => {
    const queryToUse = customQuery ?? searchQuery;
    
    if (!queryToUse || queryToUse.trim() === "") {
      setVerticalModalOpen(true);
      return;
    }
    
    let detectedVertical = "rv";
    
    if (queryToUse && queryToUse.length >= 2) {
      try {
        const response = await fetch(`/api/search/autocomplete?q=${encodeURIComponent(queryToUse)}`);
        if (response.ok) {
          const data = await response.json();
          const suggestions = data.suggestions || [];
          
          if (suggestions.length > 0) {
            const queryLower = queryToUse.toLowerCase();
            
            if (queryLower.includes('boat') || queryLower.includes('pontoon') || 
                queryLower.includes('fishing') || queryLower.includes('yacht') ||
                queryLower.includes('bass') || queryLower.includes('ski')) {
              detectedVertical = "boat";
            }
            else if (queryLower.includes('bike') || queryLower.includes('motorcycle') ||
                     queryLower.includes('harley') || queryLower.includes('honda') ||
                     queryLower.includes('yamaha') || queryLower.includes('kawasaki') ||
                     queryLower.includes('suzuki') || queryLower.includes('ducati') ||
                     queryLower.includes('cruiser') || queryLower.includes('sportbike')) {
              detectedVertical = "cycle";
            }
            else if (queryLower.includes('car') || queryLower.includes('truck') ||
                     queryLower.includes('suv') || queryLower.includes('sedan') ||
                     queryLower.includes('ford') || queryLower.includes('chevy') ||
                     queryLower.includes('toyota') || queryLower.includes('dodge')) {
              detectedVertical = "auto";
            }
            else if (queryLower.includes('atv') || queryLower.includes('utv') ||
                     queryLower.includes('side by side') || queryLower.includes('polaris') ||
                     queryLower.includes('can-am') || queryLower.includes('canam')) {
              detectedVertical = "atv";
            }
            else if (queryLower.includes('sled') || queryLower.includes('snowmobile') ||
                     queryLower.includes('ski-doo') || queryLower.includes('arctic cat')) {
              detectedVertical = "snowmobile";
            }
            else if (queryLower.includes('rv') || queryLower.includes('motorhome') ||
                     queryLower.includes('trailer') || queryLower.includes('fifth wheel') ||
                     queryLower.includes('camper') || queryLower.includes('class')) {
              detectedVertical = "rv";
            }
          }
        }
      } catch (error) {
        console.error("Error detecting vertical:", error);
      }
    }
    
    const params = new URLSearchParams();
    if (queryToUse) params.set("q", queryToUse);
    if (savedZipcode) params.set("zipcode", savedZipcode);
    
    router.push(`/${detectedVertical}/search?${params.toString()}`);
  };

  const { data: popularSearchesData, isLoading: popularSearchesLoading } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ['/api/popular-searches', 'root_home'],
    queryFn: async () => {
      const res = await fetch('/api/popular-searches/root_home');
      if (!res.ok) throw new Error('Failed to fetch popular searches');
      const data = await res.json();
      return { searches: data.searches || [] };
    },
    staleTime: 1000 * 60 * 5,
  });
  
  const popularSearches = popularSearchesData?.searches ?? [];


  return (
    <>
      {siteUrl && (
        <HomepageStructuredData
          siteName="SearchShop"
          siteUrl={siteUrl}
          description="Find your perfect vehicle. Search thousands of RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers nationwide."
          searchUrl={`${siteUrl}/rv/search`}
        />
      )}
      <StickyVerticalNav />
      <div className="min-h-screen">
        {/* Hero Section - minimal height on mobile */}
        <section className="relative w-full h-[50px] md:h-auto md:pt-14 pb-0 overflow-visible z-10 bg-primary">
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover"
          >
            <source src={homeHeroVideo} type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30"></div>
          <div className="relative mx-auto px-4 md:px-[2%] lg:px-[4%]" style={{ maxWidth: '1800px' }}>
            <div className="max-w-5xl mx-auto text-center pt-0 md:pt-10">
              <div className="hidden md:flex justify-center mb-6">
                <WelcomeBackBanner />
              </div>
              <h1 className="hidden md:block text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="hero-title">
                Your Next Adventure Starts Here
              </h1>
              <p className="hidden md:block text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-4">
                Browse RVs, boats, motorcycles, ATVs, and more from trusted dealers.
              </p>

              {/* Universal Search Bar - positioned to overlap hero bottom on mobile */}
              <div className="mt-0 translate-y-0 md:mt-0 md:translate-y-[35%]">
            <Card className="max-w-5xl mx-auto shadow-lg relative z-50">
              <CardContent className="p-6 overflow-visible">
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="flex-1 relative">
                    <RootHomeSearchInput
                      value={searchQuery}
                      onChange={setSearchQuery}
                      onSearch={handleUniversalSearch}
                      onVerticalSelect={(slug) => router.push(`/${slug}/`)}
                      onSuggestionSelect={(query, vertical) => router.push(`/${vertical}/search?q=${encodeURIComponent(query)}`)}
                      placeholder="Search by make, model, or keyword..."
                      className="h-10"
                      data-testid="input-search-query"
                      hideDropdown={true}
                    />
                  </div>

                  <Button 
                    onClick={() => handleUniversalSearch()} 
                    size="default"
                    className="w-full md:w-auto md:min-h-10 md:h-10 min-h-[44px]"
                    data-testid="button-search"
                  >
                    <Search className="w-4 h-4 mr-2" />
                    Search
                  </Button>
                </div>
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

        {/* Light background section */}
        <div 
          className="pt-[75px] md:pt-6 relative z-0" 
          style={{ background: '#FCFCFC' }}
        >
          <div className="mx-auto" style={{ maxWidth: '1800px' }}>

            {/* Browse by Vehicle Type */}
            <section className="py-6 px-4 md:px-[2%] lg:px-[4%]" style={{ backgroundColor: '#F4F8FA' }}>
              <div className="text-center mb-8">
                <h2 className="text-lg sm:text-2xl md:text-4xl font-bold mb-3" data-testid="browse-title">
                  Browse by Vehicle Type
                </h2>
                <div className="w-16 h-1 mx-auto mb-3 rounded-full" style={{ background: 'hsl(206, 80%, 39%)' }} />
                <p className="text-lg text-muted-foreground">
                  Explore our marketplace
                </p>
              </div>
              <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
                {verticals.map((vertical) => {
                  const cardBgColor = '#EDEDED';
                  return (
                    <Card
                      key={vertical.id}
                      style={{ backgroundColor: cardBgColor, borderColor: '#E8ECF0' }}
                      className={`${
                        vertical.available
                          ? "hover-elevate active-elevate-2 cursor-pointer hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)]"
                          : "opacity-60 cursor-not-allowed"
                      } transition-colors`}
                      onClick={() => vertical.available && handleVerticalClick(vertical.slug)}
                      data-testid={`vertical-${vertical.slug}`}
                    >
                      <CardContent className="p-0 flex flex-col overflow-hidden rounded-lg">
                        <div
                          className="flex items-center justify-center overflow-hidden aspect-square rounded-t-lg"
                          style={{ backgroundColor: cardBgColor }}
                        >
                          <img
                            src={vertical.image}
                            alt={vertical.name}
                            className="w-full h-full object-contain p-2"
                            style={
                              vertical.id === 'atv' ? { transform: 'scale(0.85)' } :
                              vertical.id === 'auto' ? { transform: 'scale(0.95)' } :
                              vertical.id === 'snowmobile' ? { transform: 'scale(0.9)' } :
                              vertical.id === 'cycle' ? { transform: 'scale(0.9)' } :
                              undefined
                            }
                          />
                        </div>
                        <div className="text-center py-3 bg-white dark:bg-card rounded-b-lg">
                          <h3 className="text-sm font-bold">{vertical.name}</h3>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* User Activity Section */}
            <UserActivitySection />

            {/* Sign In Prompt Banner */}
            <SignInPromptBanner />

            {/* Popular Searches & Banner Section */}
            <section className="py-8 border-y border-primary/10 bg-white dark:bg-card" data-testid="popular-searches-section">
              <div className="px-4 md:px-[2%] lg:px-[4%]">
                <h2 className="text-2xl font-bold mb-6 text-primary" data-testid="popular-searches-title">
                  Popular Searches
                </h2>
                <div className="flex flex-wrap gap-2" data-testid="popular-searches-container">
                  {popularSearches.map((search) => (
                    <button
                      key={search.id}
                      onClick={() => router.push(search.url)}
                      data-testid={`popular-search-${search.id}`}
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover-elevate h-8 px-3 bg-white dark:bg-muted border border-primary/20 text-primary"
                    >
                      {search.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

          </div>
        </div>

        {/* White background section - from Vehiscore onwards */}
        <div style={{ background: 'hsl(var(--background))' }}>
          <div className="mx-auto" style={{ maxWidth: '1800px' }}>

            {/* Ad Zone - Before Vehiscore - 50% scale with white background */}
            <div className="py-4 lg:py-6 px-4 md:px-[2%] lg:px-[4%] flex justify-center">
              <AdZone zoneKey="home-before-vehiscore" className="flex justify-center" scale={1.125} />
            </div>

            {/* Vehiscore Section */}
            <section className="pt-0 pb-3">
              <div className="px-4 md:px-[2%] lg:px-[4%]">
                <Card className="overflow-hidden shadow-xl">
                  <CardContent className="p-0">
                    <div className="grid md:grid-cols-2 gap-0">
                      <div className="p-8 md:p-10 flex flex-col justify-center">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary bg-primary/10 px-3 py-1.5 rounded-full mb-4 w-fit">
                          <img 
                            src="/images/vehiscore-v-logo.png" 
                            alt="Vehiscore V" 
                            className="w-3.5 h-3.5 object-contain"
                          />
                          Vehiscore
                        </div>
                        <h2 className="text-3xl md:text-4xl font-bold mb-3">
                          Find Your Match
                        </h2>
                        <p className="text-muted-foreground mb-6 text-sm md:text-base">
                          Answer a few questions and let our AI scan thousands of vehicles to find your ideal match.
                        </p>
                        <div>
                          <Button 
                            size="lg" 
                            onClick={() => router.push("/vehiscore")}
                            data-testid="button-try-vehiscore"
                            className="bg-gradient-to-r from-[#5B89FF] via-[#A770EF] to-[#FF6EFF] hover:opacity-90 text-white border-0 shadow-lg transition-opacity duration-200 no-default-hover-elevate"
                          >
                            Try Vehiscore
                            <ChevronRight className="w-4 h-4 ml-2" />
                          </Button>
                        </div>
                      </div>
                      
                      <div className="bg-white dark:bg-card p-8 md:p-10 flex flex-col items-center justify-center">
                        <img
                          src="/images/vehiscore-logo.png"
                          alt="Vehiscore Logo"
                          className="max-w-full h-auto mb-4"
                          style={{ maxHeight: "100px" }}
                        />
                        <p className="text-xs font-medium text-muted-foreground text-center">
                          Patent Pending Technology
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* Buying Guides Section */}
            <BuyingGuidesSection />

            {/* Banner Ad Zone - Below Buying Guides, Above Featured Categories */}
            <div className="py-4 lg:py-6 px-4 md:px-[2%] lg:px-[4%] flex justify-center">
              <AdZone zoneKey="home-below-verticals" className="flex justify-center w-full max-w-[728px] min-h-[90px]" scale={1.125} />
            </div>

            {/* Curated Collection Boxes */}
            <section className="pt-4 pb-8">
              <div className="px-4 md:px-[2%] lg:px-[4%]">
                <h2 className="text-2xl font-bold mb-2" data-testid="heading-featured-categories">Featured Categories</h2>
                <CollectionBoxDisplay zone="root_home" />
              </div>
            </section>

            {/* Top Accessories */}
            <section className="py-8">
              <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
                <RecommendedAccessories limit={8} />
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Vertical Selection Modal */}
      {isDesktop ? (
        <Dialog open={verticalModalOpen} onOpenChange={setVerticalModalOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader className="space-y-1 pb-2">
              <DialogTitle className="text-lg">Select a Vehicle Type</DialogTitle>
              <DialogDescription className="text-sm">
                Choose the type of vehicle you&apos;re looking for
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-4">
              {verticals.map((vertical) => (
                <Card
                  key={vertical.slug}
                  className="hover-elevate active-elevate-2 cursor-pointer aspect-square p-0 !bg-white dark:!bg-gray-900"
                  onClick={() => handleVerticalSelect(vertical.slug)}
                  data-testid={`button-select-vertical-${vertical.slug}`}
                >
                  <CardContent className="py-0 px-0 h-full flex flex-col rounded-lg">
                    <div className="flex items-center justify-center overflow-hidden flex-1 rounded-t-lg bg-white dark:bg-gray-900">
                      <img 
                        src={vertical.image} 
                        alt={vertical.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-center py-2 px-1 bg-white dark:bg-gray-900 rounded-b-lg">
                      <div className="font-bold text-sm leading-tight">{vertical.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {vertical.description}
                      </div>
                    </div>
                  </CardContent>
                </Card>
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
                Choose the type of vehicle you&apos;re looking for
              </DrawerDescription>
            </DrawerHeader>
            <div className="grid grid-cols-2 gap-2 px-4">
              {verticals.map((vertical) => (
                <Card
                  key={vertical.slug}
                  className="hover-elevate active-elevate-2 cursor-pointer p-0 !bg-white dark:!bg-gray-900"
                  onClick={() => handleVerticalSelect(vertical.slug)}
                  data-testid={`button-select-vertical-${vertical.slug}`}
                >
                  <CardContent className="py-0 px-0 flex flex-col items-center p-2 rounded-lg">
                    <div className="w-14 h-14 flex-shrink-0 flex items-center justify-center bg-gray-50 dark:bg-gray-800 rounded-md">
                      <img 
                        src={vertical.image} 
                        alt={vertical.name}
                        className="w-10 h-10 object-contain"
                      />
                    </div>
                    <div className="font-medium text-sm text-center mt-1.5 truncate w-full">{vertical.name}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </DrawerContent>
        </Drawer>
      )}

      <Footer />
      <BackToTop />
    </>
  );
}
