"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useVertical } from "@/hooks/useVertical";

interface VehicleType {
  id: string;
  name: string;
  displayName: string;
  count?: number;
  searchSlug?: string;
}

interface VehicleTypeSelectorProps {
  className?: string;
  hideTitle?: boolean;
  leftContent?: React.ReactNode;
  showCounts?: boolean;
  onSelect?: (typeId: string, typeSlug: string) => void;
  selectedTypeId?: string;
}

const typeImages: Record<string, Record<string, string>> = {
  rv: {
    'class-a': "/rv-images/class-a.png",
    'class-a-motorhome': "/rv-images/class-a.png",
    'class-b': "/rv-images/class-b.png",
    'class-b-motorhome': "/rv-images/class-b.png",
    'class-b+': "/rv-images/class-b-plus.png",
    'class-b-plus': "/rv-images/class-b-plus.png",
    'class-b-plus-motorhome': "/rv-images/class-b-plus.png",
    'class-c': "/rv-images/class-c.png",
    'class-c-motorhome': "/rv-images/class-c.png",
    'travel-trailer': "/rv-images/travel-trailer.png",
    'fifth-wheel': "/rv-images/fifth-wheel.png",
    'toy-hauler': "/rv-images/toy-hauler.png",
    'pop-up-camper': "/rv-images/pop-up-camper.png",
    'truck-camper': "/rv-images/truck-camper.png",
    'destination-trailer': "/rv-images/destination-trailer.png",
    'teardrop-trailer': "/rv-images/teardrop-trailer.png",
    'expandable-trailer': "/rv-images/expandable-trailer.png",
    'park-model': "/rv-images/destination-trailer.png",
  },
  boat: {
    'bass-boat': "/boat-images/bass-boat.jpg",
    'bay-boat': "/boat-images/bay-boat.jpg",
    'bowrider': "/boat-images/bowrider.jpg",
    'center-console': "/boat-images/center-console.jpg",
    'cruiser': "/boat-images/cruiser.jpg",
    'cabin-cruiser': "/boat-images/cabin-cruiser.png",
    'cuddy-cabin': "/boat-images/cuddy-cabin.jpeg",
    'deck-boat': "/boat-images/deck-boat.jpg",
    'personal-watercraft': "/boat-images/pwc.jpg",
    'pwc': "/boat-images/pwc.jpg",
    'pontoon': "/boat-images/pontoon.jpg",
    'ski-wakeboard': "/boat-images/ski-wakeboard.jpg",
    'sportfishing': "/boat-images/sportfishing.jpg",
    'walkaround': "/boat-images/walkaround.jpg",
    'fishing-boat': "/boat-images/center-console.jpg",
    'express-cruiser': "/boat-images/cruiser.jpg",
    'jet-boat': "/boat-images/ski-wakeboard.jpg",
    'runabout': "/boat-images/bowrider.jpg",
    'sailboat': "/boat-images/cruiser.jpg",
    'catamaran': "/boat-images/cruiser.jpg",
    'houseboat': "/boat-images/pontoon.jpg",
    'inflatable': "/boat-images/pwc.jpg",
    'kayak': "/boat-images/pwc.jpg",
  },
  auto: {
    'sedan': "/auto-images/sedan.jpg",
    'suv': "/auto-images/suv.jpg",
    'truck': "/auto-images/truck.jpg",
    'coupe': "/auto-images/coupe.jpg",
    'van': "/auto-images/van.jpg",
    'crossover': "/auto-images/crossover.jpg",
    'hatchback': "/auto-images/hatchback.jpg",
    'convertible': "/auto-images/convertible.jpg",
    'wagon': "/auto-images/wagon.jpg",
    'sports-car': "/auto-images/sports-car.png",
    'electric': "/auto-images/electric.jpg",
    'luxury': "/auto-images/luxury.jpg",
    'minivan': "/auto-images/minivan.jpg",
  },
  cycle: {
    'sport-bike': "/cycle-type-images/sport-bike.jpg",
    'cruiser': "/cycle-type-images/cruiser.jpg",
    'touring': "/cycle-type-images/touring.jpg",
    'standard': "/cycle-type-images/standard.jpg",
    'naked-bike': "/cycle-type-images/naked-bike.jpg",
    'cafe-racer': "/cycle-type-images/cafe-racer.jpg",
    'dirt-bike': "/cycle-type-images/motocross.jpg",
    'motocross': "/cycle-type-images/motocross.jpg",
    'enduro': "/cycle-type-images/trail.jpg",
    'trail': "/cycle-type-images/trail.jpg",
    'dual-sport': "/cycle-type-images/dual-sport.jpg",
    'adventure': "/cycle-type-images/adventure.jpg",
    'scooter': "/cycle-type-images/touring.jpg",
    'electric': "/cycle-type-images/electric.jpg",
    'chopper': "/cycle-type-images/cruiser.jpg",
  },
  atv: {
    'sport': "/atv-images/sport.jpg",
    'utility': "/atv-images/utility.jpg",
    'utility-recreation': "/atv-images/utility.jpg",
    'youth': "/atv-images/youth.jpg",
    'side-by-side': "/atv-images/side-by-side.jpg",
    'utv-side-by-side': "/atv-images/side-by-side.jpg",
    'utv': "/atv-images/side-by-side.jpg",
    'mud': "/atv-images/mud.jpg",
    'mud-trail': "/atv-images/mud.jpg",
    'trail': "/atv-images/mud.jpg",
    'racing': "/atv-images/racing.jpg",
    'sport-utility': "/atv-images/utility.jpg",
    'recreational': "/atv-images/sport.jpg",
  },
  snowmobile: {
    'trail': "/snowmobile-images/trail.jpg",
    'mountain': "/snowmobile-images/mountain.jpg",
    'touring': "/snowmobile-images/touring.jpg",
    'performance': "/snowmobile-images/performance.jpg",
    'crossover': "/snowmobile-images/crossover.jpg",
    'utility': "/snowmobile-images/touring.jpg",
    'youth': "/snowmobile-images/youth.jpg",
    'sport': "/snowmobile-images/performance.jpg",
  },
};

const displayNameOverrides: Record<string, string> = {
  'Destination Trailer': 'Destination',
  'Teardrop Trailer': 'Teardrop',
  'Expandable Trailer': 'Expandable',
  'Crossover / Utility': 'Utility',
  'Performance / Sport': 'Performance',
};

export function VehicleTypeSelector({ className = "", hideTitle = false, leftContent, showCounts = false, onSelect, selectedTypeId }: VehicleTypeSelectorProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showControls, setShowControls] = useState(false);
  const { vertical, verticalConfig } = useVertical();

  const typesEndpoint = `/api/${vertical}-types`;
  
  const { data: typesData } = useQuery<{ types: VehicleType[] }>({
    queryKey: [typesEndpoint],
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
    enabled: !!vertical,
  });

  const vehicleTypes = typesData?.types || [];

  useEffect(() => {
    const checkScrollable = () => {
      if (scrollContainerRef.current) {
        const { scrollWidth, clientWidth } = scrollContainerRef.current;
        setShowControls(scrollWidth > clientWidth);
      }
    };

    checkScrollable();
    const timer = setTimeout(checkScrollable, 500);
    window.addEventListener('resize', checkScrollable);
    return () => {
      window.removeEventListener('resize', checkScrollable);
      clearTimeout(timer);
    };
  }, [vehicleTypes]);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 200;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const formatCount = (count: number | undefined): string => {
    if (count === undefined) return "0";
    if (count === 0) return "0";
    if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return count.toLocaleString();
  };

  const getImageUrl = (searchSlug: string): string => {
    const verticalImages = typeImages[vertical] || {};
    return verticalImages[searchSlug] || `/home-page/vehicle-cards/${vertical}-card.jpg`;
  };

  if (vehicleTypes.length === 0) {
    return null;
  }

  return (
    <div className={className} style={{ minHeight: showCounts ? '140px' : '120px' }}>
      {leftContent && (
        <div className="mb-3">
          {leftContent}
        </div>
      )}
      {!hideTitle && (
        <div className="flex items-center justify-between mb-3 gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-base font-semibold text-gray-900 dark:text-gray-100">
              Browse {verticalConfig?.name || 'Vehicle'} Types
            </span>
            {showControls && (
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("left")}
                  className="h-8 w-8 rounded-full"
                  data-testid="button-type-scroll-left"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("right")}
                  className="h-8 w-8 rounded-full"
                  data-testid="button-type-scroll-right"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="relative flex items-center">
        {/* Desktop only: show scroll arrow controls */}
        {showControls && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => scroll("left")}
            className="hidden md:flex flex-shrink-0 mr-2 h-8 w-8 rounded-full bg-white dark:bg-gray-800 shadow-md"
            data-testid="button-type-scroll-left-inline"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
        )}
        <div
          ref={scrollContainerRef}
          className="flex gap-3 overflow-x-auto scrollbar-hide pb-1 flex-1"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
        {vehicleTypes.map((type) => {
          const imageUrl = getImageUrl(type.searchSlug || type.id);
          const typeParamName = `${vertical}Type`;
          const isSelected = selectedTypeId === type.id;

          const cardContent = (
            <Card
              className={`hover-elevate active-elevate-2 cursor-pointer transition-all overflow-hidden border shadow-sm ${isSelected ? 'bg-muted/50' : ''}`}
              style={{ width: '110px' }}
              data-testid={`link-type-${type.id}`}
            >
              <div className="flex flex-col">
                <div
                  className="flex items-center justify-center h-[70px] overflow-hidden bg-white"
                >
                  <img
                    src={imageUrl}
                    alt={type.displayName}
                    className="w-full h-full object-contain p-2"
                    width={108}
                    height={70}
                    loading="eager"
                  />
                </div>
                <div className="text-center py-2 bg-white">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-gray-500 block mb-0.5">
                    {displayNameOverrides[type.displayName] || type.displayName}
                  </span>
                  <div className="text-xs font-bold text-primary">
                    {formatCount(type.count)}
                  </div>
                </div>
              </div>
            </Card>
          );

          if (onSelect) {
            return (
              <div
                key={type.id}
                className="flex-shrink-0"
                onClick={() => onSelect(type.id, type.searchSlug || type.id)}
              >
                {cardContent}
              </div>
            );
          }

          return (
            <Link
              key={type.id}
              href={`/${vertical}/search?${typeParamName}=${type.searchSlug || type.id}`}
              className="flex-shrink-0"
            >
              {cardContent}
            </Link>
          );
        })}
        </div>
        {/* Desktop only: show scroll arrow controls */}
        {showControls && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => scroll("right")}
            className="hidden md:flex flex-shrink-0 ml-2 h-8 w-8 rounded-full bg-white dark:bg-gray-800 shadow-md"
            data-testid="button-type-scroll-right-inline"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default VehicleTypeSelector;
