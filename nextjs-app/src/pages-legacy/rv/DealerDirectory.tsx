import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useVertical } from "@/hooks/useVertical";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { MapPin, Phone, Mail, Star, Navigation, Loader2, ExternalLink, ChevronRight, Car, BadgeCheck, Building2, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import MaskedContact from "@/components/MaskedContact";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import DealerMap from "@/components/DealerMap";
import { useZipcode } from "@/hooks/use-zipcode";

interface GeocodingResult {
  zipCode: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
}

interface Dealer {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  email: string;
  rating: number | null;
  latitude: number | null;
  longitude: number | null;
  distance?: number;
  status: string;
  logoUrl: string | null;
  mainPhone: string | null;
  mainEmail: string | null;
  maskMainPhone: boolean;
  maskMainEmail: boolean;
  isVerified?: boolean;
  featured?: boolean;
  inventoryCount?: number;
}

export default function DealerDirectory() {
  const { vertical } = useVertical();
  const { toast } = useToast();
  const { savedZipcode } = useZipcode();
  const [zipCode, setZipCode] = useState("");
  const [radius, setRadius] = useState("250");
  const [searchParams, setSearchParams] = useState<{ lat: number; lng: number; radius: number | null } | null>(null);
  const [locationInfo, setLocationInfo] = useState<GeocodingResult | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [selectedDealerId, setSelectedDealerId] = useState<string | null>(null);

  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  useEffect(() => {
    if (savedZipcode) {
      setZipCode(savedZipcode);
      geocodeAndSearch(savedZipcode);
    } else {
      detectUserLocation();
    }
  }, [savedZipcode]);

  const detectUserLocation = async () => {
    if (!navigator.geolocation) {
      return;
    }

    setIsDetectingLocation(true);
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const res = await fetch(`/api/geocode/reverse?lat=${position.coords.latitude}&lng=${position.coords.longitude}`);
          if (res.ok) {
            const data = await res.json();
            if (data.zipCode) {
              setZipCode(data.zipCode);
              setLocationInfo(data);
              setSearchParams({
                lat: data.latitude,
                lng: data.longitude,
                radius: 250
              });
              toast({
                title: "Location detected",
                description: `Showing dealers near ${data.city}, ${data.state}`,
              });
            }
          }
        } catch (error) {
          console.error("Reverse geocoding error:", error);
        } finally {
          setIsDetectingLocation(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        setIsDetectingLocation(false);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  };

  const { data: featuredDealersData } = useQuery<{ dealers: Dealer[] }>({
    queryKey: ["/api/dealers/featured"],
    queryFn: async () => {
      const res = await fetch("/api/dealers/featured?limit=6");
      if (!res.ok) {
        throw new Error("Failed to fetch featured dealers");
      }
      return res.json();
    },
  });

  // Get IP-based location for distance calculation fallback
  const { data: ipLocation } = useQuery<{ latitude: number; longitude: number; city: string; state: string }>({
    queryKey: ["/api/location/detect"],
    queryFn: async () => {
      const res = await fetch("/api/location/detect");
      if (!res.ok) throw new Error("Failed to detect location");
      return res.json();
    },
    staleTime: 1000 * 60 * 10, // Cache for 10 minutes
  });

  const { data: dealersData, isLoading: isDealersLoading } = useQuery<{ dealers: Dealer[]; total: number }>({
    queryKey: ["/api/dealers", searchParams, vertical, ipLocation?.latitude, ipLocation?.longitude],
    queryFn: async () => {
      const verticalShopType = vertical === 'rv' ? 'RV' : vertical === 'boat' ? 'Boat' : vertical === 'auto' ? 'Auto' : vertical === 'atv' ? 'ATV' : vertical === 'cycle' ? 'Cycle' : vertical === 'snowmobile' ? 'Snowmobile' : '';
      let url = `/api/dealers?status=active&limit=500&includeInventoryCount=true`;
      
      if (verticalShopType) {
        url += `&shopType=${verticalShopType}`;
      }
      
      // Use search params if available, otherwise use IP location for distance calc
      if (searchParams) {
        url += `&lat=${searchParams.lat}&lng=${searchParams.lng}`;
        if (searchParams.radius !== null) {
          url += `&radius=${searchParams.radius}`;
        }
      } else if (ipLocation?.latitude && ipLocation?.longitude) {
        url += `&lat=${ipLocation.latitude}&lng=${ipLocation.longitude}`;
      }
      
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("Failed to fetch dealers");
      }
      return res.json();
    },
    enabled: true,
  });

  const geocodeAndSearch = async (zip: string) => {
    if (!zip || !/^\d{5}$/.test(zip)) {
      return;
    }

    setIsGeocoding(true);
    try {
      const res = await fetch(`/api/geocode/zip/${zip}`);
      if (!res.ok) {
        throw new Error("ZIP code not found");
      }
      
      const data: GeocodingResult = await res.json();
      setLocationInfo(data);
      setSearchParams({
        lat: data.latitude,
        lng: data.longitude,
        radius: parseInt(radius)
      });
    } catch (error) {
      console.error("Geocoding error:", error);
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleSearch = async () => {
    if (!zipCode || !/^\d{5}$/.test(zipCode)) {
      alert("Please enter a valid 5-digit ZIP code");
      return;
    }

    setIsGeocoding(true);
    try {
      const res = await fetch(`/api/geocode/zip/${zipCode}`);
      if (!res.ok) {
        throw new Error("ZIP code not found");
      }
      
      const data: GeocodingResult = await res.json();
      setLocationInfo(data);
      setSearchParams({
        lat: data.latitude,
        lng: data.longitude,
        radius: radius === "nationwide" ? null : parseInt(radius)
      });
    } catch (error) {
      console.error("Geocoding error:", error);
      alert("Could not find that ZIP code. Please try again.");
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleReset = () => {
    setZipCode("");
    setRadius("200");
    setSearchParams(null);
    setLocationInfo(null);
    setSelectedDealerId(null);
  };

  const handleDealerSelect = (dealerId: string) => {
    setSelectedDealerId(dealerId === selectedDealerId ? null : dealerId);
  };

  const allDealers = dealersData?.dealers || [];
  const total = dealersData?.total || 0;
  const featuredDealers = featuredDealersData?.dealers || [];
  
  // Show all dealers in a scrollable list (no pagination)
  const dealers = allDealers;

  return (
    <>
      <HeroAdSection>
        <AdZone zoneKey="dealers-directory-top" className="w-full" />
      </HeroAdSection>
      <div className="min-h-screen bg-background">
        <div className="mx-auto px-4 md:px-[10%] pt-6" style={{ maxWidth: '1800px' }}>
          <BreadcrumbNav 
            items={[
              { label: "Home", href: "/" },
              { label: "Dealers" }
            ]} 
            className="mb-6"
          />
        </div>
        <div className="container mx-auto px-4 md:px-[10%] pb-8" style={{ maxWidth: '1800px' }}>
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-3xl font-bold mb-2" data-testid="text-page-title">
              Find {vertical === 'rv' ? 'RV' : vertical === 'boat' ? 'Boat' : vertical === 'auto' ? 'Auto' : vertical === 'atv' ? 'ATV' : vertical === 'cycle' ? 'Motorcycle' : vertical === 'snowmobile' ? 'Snowmobile' : ''} Dealers Near You
            </h1>
            <p className="text-muted-foreground">
              Search by ZIP code to find trusted {vertical === 'rv' ? 'RV' : vertical === 'boat' ? 'boat' : vertical === 'auto' ? 'auto' : vertical === 'atv' ? 'ATV' : vertical === 'cycle' ? 'motorcycle' : vertical === 'snowmobile' ? 'snowmobile' : ''} dealers in your area
            </p>
          </div>

          {/* Main Content: 1/3 Left (Search + List) | 2/3 Right (Map) */}
          <div className="flex flex-col lg:flex-row gap-4" style={{ height: 'calc(100vh - 240px)', minHeight: '550px' }}>
            {/* Left Column - 1/3 width */}
            <div className="w-full lg:w-1/3 flex flex-col h-full">
              {/* Search Form - Modern single-row layout */}
              <div className="p-3 bg-card border rounded-lg mb-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="zipCode"
                      data-testid="input-zip-code"
                      placeholder="ZIP Code"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      maxLength={5}
                      className="h-9 pl-8 text-sm"
                    />
                  </div>
                  <Select value={radius} onValueChange={setRadius}>
                    <SelectTrigger id="radius" data-testid="select-radius" className="h-9 w-24 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="250">250 mi</SelectItem>
                      <SelectItem value="500">500 mi</SelectItem>
                      <SelectItem value="1000">1000 mi</SelectItem>
                      <SelectItem value="nationwide">All</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={handleSearch}
                    disabled={isGeocoding || !zipCode}
                    data-testid="button-search-dealers"
                    size="sm"
                    className="h-9 px-4"
                  >
                    <Navigation className="w-4 h-4 mr-1.5" />
                    {isGeocoding ? "..." : "Search"}
                  </Button>
                  <Button 
                    variant="ghost"
                    onClick={handleReset}
                    data-testid="button-reset-search"
                    size="icon"
                    className="h-9 w-9 text-muted-foreground hover:text-foreground"
                    title="Reset search"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Results count */}
              {!isDealersLoading && allDealers.length > 0 && (
                <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 px-1">
                  <h2 className="text-sm font-semibold" data-testid="text-results-count">
                    {`${total} dealer${total !== 1 ? 's' : ''}`}
                  </h2>
                  {locationInfo && searchParams && (
                    <span className="text-xs text-muted-foreground">
                      near {locationInfo.city}, {locationInfo.state}
                    </span>
                  )}
                </div>
              )}

              {/* Scrollable Dealer List */}
              <div className="flex-1 overflow-y-auto border rounded-lg bg-card">
                {isDealersLoading ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="animate-pulse p-3 border-b">
                        <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-muted rounded w-full mb-1"></div>
                        <div className="h-3 bg-muted rounded w-2/3"></div>
                      </div>
                    ))}
                  </div>
                ) : allDealers.length === 0 ? (
                  <div className="p-6 text-center">
                    <MapPin className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                    <h3 className="font-semibold mb-1">No dealers found</h3>
                    <p className="text-sm text-muted-foreground">
                      {searchParams 
                        ? "Try expanding your search radius."
                        : "Enter a ZIP code to search."}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {allDealers.map((dealer, index) => (
                      <div
                        key={dealer.id}
                        className={`p-3 cursor-pointer hover:bg-muted/50 transition-colors ${
                          selectedDealerId === dealer.id ? 'bg-primary/10 border-l-4 border-l-primary' : ''
                        }`}
                        onClick={() => handleDealerSelect(dealer.id)}
                        data-testid={`dealer-item-${dealer.id}`}
                      >
                        <div className="flex items-start gap-3">
                          {dealer.logoUrl ? (
                            <div className="w-12 h-12 shrink-0 flex items-center justify-center bg-white rounded border overflow-hidden">
                              <img 
                                src={dealer.logoUrl} 
                                alt={`${dealer.name} logo`}
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="w-12 h-12 shrink-0 flex items-center justify-center bg-muted rounded border">
                              <Building2 className="w-6 h-6 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Link 
                                href={`/${vertical}/dealers/${dealer.id}`}
                                onClick={(e: React.MouseEvent) => e.stopPropagation()}
                                className="font-semibold text-sm truncate text-primary hover:underline"
                                data-testid={`link-dealer-${dealer.id}`}
                              >
                                {dealer.name}
                              </Link>
                              {dealer.inventoryCount != null && dealer.inventoryCount > 0 && (
                                <BadgeCheck className="w-3.5 h-3.5 text-[#2e7ab4] shrink-0" title="Verified dealer with inventory" />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {dealer.address}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {dealer.city}, {dealer.state} {dealer.zipCode}
                            </p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              {dealer.distance != null && (
                                <Badge variant="secondary" className="text-xs font-medium px-2 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200">
                                  <MapPin className="w-3 h-3 mr-1" />
                                  {Number(dealer.distance).toFixed(1)} mi
                                </Badge>
                              )}
                              {(dealer.mainPhone || dealer.phone) && !dealer.maskMainPhone && (
                                <a 
                                  href={`tel:${dealer.mainPhone || dealer.phone}`} 
                                  className="text-xs text-primary hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Phone className="w-3 h-3 inline mr-0.5" />
                                  {dealer.mainPhone || dealer.phone}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Right Column - 2/3 width (Map) */}
            <div className="w-full lg:w-2/3 h-full rounded-lg overflow-hidden border z-0 relative">
              <DealerMap
                dealers={allDealers}
                centerLat={searchParams?.lat || 39.8283}
                centerLng={searchParams?.lng || -98.5795}
                radiusMiles={searchParams?.radius || null}
                selectedDealerId={selectedDealerId}
                onDealerSelect={handleDealerSelect}
                className="h-full w-full"
              />
            </div>
          </div>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
