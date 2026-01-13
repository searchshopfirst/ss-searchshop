"use client";

import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { Clock, MapPin, Ruler, Info, ChevronLeft, ChevronRight } from "lucide-react";
import { getRecentlyViewed } from "@/lib/userActivity";
import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { sortImagesByPriority, filterValidImages } from '@/lib/image-utils';
import { SmartImage } from "@/components/SmartImage";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import fifthWheelImage from '@assets/generated_images/Fifth_wheel_RV_listing_1fdb1d21.png';
import travelTrailerImage from '@assets/generated_images/Travel_trailer_RV_listing_133b0a1f.png';
import genericRVImage from '@assets/generated_images/RV_hero_banner_image_4cdb1747.png';

const verticalFallbacks: Record<string, string> = {
  rv: '/rv-images/class-a.png',
  boat: '/boat-images/center-console.jpg',
  cycle: '/cycle-type-images/cruiser.jpg',
  atv: '/atv-images/utility.jpg',
  auto: '/auto-images/sedan.jpg',
  snowmobile: '/snowmobile-images/trail.jpg',
};

const isValidImageUrl = (url: string | null | undefined): boolean => {
  if (!url || url.trim() === '') return false;
  if (url === 'undefined' || url === 'null') return false;
  if (url.includes('via.placeholder.com') || url.includes('placeholder.com')) return false;
  if (url.includes('[object Object]')) return false;
  return true;
};

const getFallbackImage = (type: string | null | undefined, vertical: string = 'rv'): string => {
  if (vertical !== 'rv') {
    return verticalFallbacks[vertical] || verticalFallbacks.rv;
  }
  const genericRVUrl = typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src;
  const fifthWheelUrl = typeof fifthWheelImage === 'string' ? fifthWheelImage : fifthWheelImage.src;
  const travelTrailerUrl = typeof travelTrailerImage === 'string' ? travelTrailerImage : travelTrailerImage.src;
  
  if (!type) return genericRVUrl;
  const typeLower = type.toLowerCase();
  if (typeLower.includes('fifth wheel') || typeLower.includes('5th wheel')) {
    return fifthWheelUrl;
  }
  if (typeLower.includes('travel trailer') || typeLower.includes('trailer')) {
    return travelTrailerUrl;
  }
  return genericRVUrl;
};

function VehicleImage({ 
  imageUrls,
  imageUrl, 
  type, 
  vertical, 
  alt,
  vehicleId
}: { 
  imageUrls?: string[];
  imageUrl: string | null; 
  type: string | null; 
  vertical: string; 
  alt: string;
  vehicleId?: string;
}) {
  const fallbackSrc = getFallbackImage(type, vertical);
  
  // Filter and sort images to get best front exterior shot
  let bestImageUrl = imageUrl || '';
  if (imageUrls && imageUrls.length > 0) {
    const validUrls = filterValidImages(imageUrls);
    const sortedUrls = sortImagesByPriority(validUrls);
    bestImageUrl = sortedUrls[0] || imageUrl || '';
  }
  
  if (!bestImageUrl || !isValidImageUrl(bestImageUrl)) {
    bestImageUrl = fallbackSrc;
  }
  
  return (
    <SmartImage
      originalUrl={bestImageUrl}
      preset="grid"
      alt={alt}
      className="absolute inset-0"
      fallbackSrc={fallbackSrc}
      vehicleId={vehicleId}
    />
  );
}

interface Vehicle {
  id: string;
  year: number;
  make: string;
  model: string;
  price: number;
  mileage: number | null;
  imageUrls?: string[];
  imageUrl: string | null;
  city: string;
  state: string;
  condition: string;
  vertical?: string;
  dealerId: string;
  dealerName: string;
  dealerLat: number;
  dealerLon: number;
  type: string | null;
  length: number | null;
  sleeps: number | null;
  floorplan: string | null;
  viewedAt?: string;
  marketComparison?: {
    marketMedian: number;
    similarCount: number;
    savingsAmount: number;
    percentBelowMarket: number;
    isGoodDeal: boolean;
  };
}

export function RecentlyViewedCarousel() {
  const { user } = useUser();
  const [anonymousVehicleIds, setAnonymousVehicleIds] = useState<string[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [cardsPerPage, setCardsPerPage] = useState(5);

  useEffect(() => {
    if (!user) {
      const recent = getRecentlyViewed();
      setAnonymousVehicleIds(recent.map(v => v.id).slice(0, 20));
    }
  }, [user]);

  const { data: vehicles, isLoading } = useQuery<Vehicle[]>({
    queryKey: user
      ? ["/api/user-activity/recently-viewed"]
      : ["/api/user-activity/recently-viewed-anonymous", anonymousVehicleIds.join(",")],
    enabled: user ? true : anonymousVehicleIds.length > 0,
  });

  const totalCount = vehicles?.length || 0;
  const totalPages = Math.ceil(totalCount / cardsPerPage);

  useEffect(() => {
    setCanScrollLeft(currentPage > 0);
    setCanScrollRight(currentPage < totalPages - 1);
  }, [currentPage, totalPages]);

  const scrollPrev = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
    }
  };

  const scrollNext = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1);
    }
  };

  if (isLoading || !vehicles || vehicles.length === 0) {
    return null;
  }

  const getTimeAgo = (timestamp?: string): string => {
    if (!timestamp) return "";
    const now = new Date();
    const viewed = new Date(timestamp);
    const diffMs = now.getTime() - viewed.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffMins < 60) return diffMins === 0 ? "Just now" : `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return `${Math.floor(diffDays / 7)}w ago`;
  };

  const startIndex = currentPage * cardsPerPage;
  const visibleVehicles = vehicles.slice(startIndex, startIndex + cardsPerPage);

  return (
    <div className="py-6" data-testid="section-recently-viewed">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Clock className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-bold whitespace-nowrap" data-testid="heading-recently-viewed">
              Recently Viewed
            </h2>
            <p className="text-sm text-muted-foreground">
              {totalCount} vehicle{totalCount !== 1 ? 's' : ''} <span className="hidden sm:inline">you've checked out</span>
            </p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full bg-background shadow-sm"
            onClick={scrollPrev}
            disabled={!canScrollLeft}
            data-testid="button-scroll-left"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full bg-background shadow-sm"
            onClick={scrollNext}
            disabled={!canScrollRight}
            data-testid="button-scroll-right"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Horizontal scroll carousel on mobile, grid on desktop */}
      <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 md:grid md:grid-cols-4 lg:grid-cols-5 md:overflow-x-visible">
        {visibleVehicles.map((vehicle) => {
          const displayTitle = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;
          const vertical = vehicle.vertical || 'rv';
          const detailUrl = `/${vertical}/vehicle/${vehicle.id}`;
          
          return (
            <Link key={vehicle.id} href={detailUrl} className="flex-shrink-0 w-[260px] md:w-auto">
              <Card 
                className="hover-elevate cursor-pointer flex flex-col h-full overflow-hidden" 
                data-testid={`card-vehicle-${vehicle.id}`}
              >
                <div className="relative aspect-[5/3] overflow-hidden bg-muted rounded-t-lg">
                  <VehicleImage
                    imageUrls={vehicle.imageUrls}
                    imageUrl={vehicle.imageUrl}
                    type={vehicle.type}
                    vertical={vertical}
                    alt={displayTitle}
                    vehicleId={vehicle.id}
                  />
                  
                  <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {vehicle.marketComparison && vehicle.marketComparison.isGoodDeal && (
                      <Badge className="bg-green-600 text-white dark:bg-green-600 dark:text-white font-semibold text-xs">
                        Great Deal
                      </Badge>
                    )}
                    {vehicle.condition && (
                      <Badge 
                        variant="secondary" 
                        className={`text-xs ${
                          vehicle.condition === "new" 
                            ? "bg-green-600 text-white dark:bg-green-600 dark:text-white" 
                            : "bg-background"
                        }`}
                      >
                        {vehicle.condition === "new" ? "New" : "Used"}
                      </Badge>
                    )}
                  </div>
                  
                  {vehicle.viewedAt && (
                    <div className="absolute top-2 right-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <Badge className="bg-black/80 text-white text-xs">
                              <Clock className="w-3 h-3 mr-1" />
                              {getTimeAgo(vehicle.viewedAt)}
                            </Badge>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Last viewed</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  )}
                </div>

                <CardContent className="p-2.5 flex-1 flex flex-col">
                  <h3 className="font-semibold text-sm mb-1 line-clamp-1" data-testid={`text-title-${vehicle.id}`}>
                    {displayTitle}
                  </h3>
                  
                  <div className="mb-1.5">
                    <div className="text-lg font-bold text-primary whitespace-nowrap" data-testid={`text-price-${vehicle.id}`}>
                      {vehicle.price > 0 ? formatCurrency(vehicle.price) : "Call for Price"}
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    {vehicle.type && (
                      <div className="flex items-center gap-1">
                        <Info className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{vehicle.type}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">
                        {vehicle.city}, {vehicle.state}
                      </span>
                    </div>
                  </div>

                  <div className="mt-auto pt-1.5 border-t text-xs text-muted-foreground">
                    <div className="truncate">{vehicle.dealerName}</div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
      
      {/* Page indicators */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-1.5 mt-4">
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentPage(i)}
              className={`w-2 h-2 rounded-full transition-colors ${
                i === currentPage ? 'bg-primary' : 'bg-muted-foreground/30'
              }`}
              aria-label={`Page ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
