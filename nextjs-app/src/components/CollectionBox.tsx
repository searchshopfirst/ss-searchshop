"use client";

import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { filterValidImages } from "@/lib/image-utils";
import { SmartImage } from "@/components/SmartImage";

interface CollectionBox {
  id: string;
  title: string;
  subtitle: string | null;
  displayZone: string;
  vertical: string | null;
  filterCriteria: {
    minPrice?: number;
    maxPrice?: number;
    types?: string[];
    makes?: string[];
    models?: string[];
    conditions?: string[];
  } | null;
  manualVehicleIds: string[] | null;
  displayType: string;
  maxVehicles: number;
  gridColumns: number;
  sortOrder: number;
  isActive: boolean;
}

interface Vehicle {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  advertisedPrice: string | number;
  retailPrice?: string | number | null;
  imageUrl: string;
  imageUrls?: string[];
  vertical?: string;
}

interface CollectionBoxDisplayProps {
  zone: string;
  className?: string;
}

function formatPrice(price: string | number): string {
  const numPrice = typeof price === "string" ? parseFloat(price) : price;
  if (isNaN(numPrice)) return "";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(numPrice);
}

function CollectionThumbnail({ vehicle }: { vehicle: Vehicle }) {
  const imageUrl = filterValidImages(vehicle.imageUrls)?.[0] || vehicle.imageUrl;
  
  if (!imageUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground">
        <span className="text-xs">No image</span>
      </div>
    );
  }
  
  return (
    <SmartImage
      originalUrl={imageUrl}
      preset="thumb"
      alt={vehicle.title}
      className="w-full h-full group-hover:scale-105 transition-transform duration-200"
      vehicleId={vehicle.id}
    />
  );
}

function CollectionBoxCard({ 
  box, 
  vehicles 
}: { 
  box: CollectionBox; 
  vehicles: Vehicle[];
}) {
  const displayVehicles = vehicles.slice(0, 4);
  
  const buildSearchUrl = () => {
    if (!box.filterCriteria) return box.vertical ? `/${box.vertical}/search` : "/rv/search";
    const params = new URLSearchParams();
    if (box.filterCriteria.minPrice) params.set("minPrice", String(box.filterCriteria.minPrice));
    if (box.filterCriteria.maxPrice) params.set("maxPrice", String(box.filterCriteria.maxPrice));
    if (box.filterCriteria.types?.length) params.set("type", box.filterCriteria.types.join(","));
    const baseUrl = box.vertical ? `/${box.vertical}/search` : "/rv/search";
    return params.toString() ? `${baseUrl}?${params}` : baseUrl;
  };

  return (
    <Card className="flex-shrink-0 w-[340px] sm:w-[400px] hover-elevate overflow-hidden">
      <div className="p-4">
        <h3 className="font-semibold text-base mb-1 line-clamp-1">{box.title}</h3>
        {box.subtitle && (
          <p className="text-xs text-muted-foreground mb-3 line-clamp-1">{box.subtitle}</p>
        )}
        
        <div className="grid grid-cols-2 gap-2 mb-3">
          {displayVehicles.map((vehicle) => (
            <Link 
              key={vehicle.id} 
              href={`/${vehicle.vertical || 'rv'}/vehicle/${vehicle.id}`}
              className="block"
            >
              <div className="group cursor-pointer" data-testid={`collection-vehicle-${vehicle.id}`}>
                <div className="aspect-square rounded-md overflow-hidden bg-muted mb-1 relative">
                  <CollectionThumbnail 
                    vehicle={vehicle} 
                  />
                </div>
                <p className="text-xs text-muted-foreground line-clamp-1 group-hover:text-foreground transition-colors">
                  {vehicle.year} {vehicle.make}
                </p>
                <div className="flex flex-col">
                  {vehicle.retailPrice && Number(vehicle.retailPrice) > Number(vehicle.advertisedPrice) && (
                    <p className="text-[10px] text-muted-foreground line-through">
                      {formatPrice(vehicle.retailPrice)}
                    </p>
                  )}
                  <p className="text-xs font-medium text-primary">
                    {formatPrice(vehicle.advertisedPrice)}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
        
        <Link href={buildSearchUrl()}>
          <span 
            className="text-sm text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
            data-testid={`link-see-more-${box.id}`}
          >
            See more <ArrowRight className="h-3 w-3" />
          </span>
        </Link>
      </div>
    </Card>
  );
}

function CollectionBoxSkeleton() {
  return (
    <Card className="flex-shrink-0 w-[340px] sm:w-[400px] overflow-hidden">
      <div className="p-4">
        <Skeleton className="h-5 w-3/4 mb-1" />
        <Skeleton className="h-3 w-1/2 mb-3" />
        <div className="grid grid-cols-2 gap-2 mb-3">
          {Array(4).fill(0).map((_, i) => (
            <div key={i}>
              <Skeleton className="aspect-square rounded-md mb-1" />
              <Skeleton className="h-3 w-full mb-1" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
    </Card>
  );
}

function CollectionWithVehicles({ box }: { box: CollectionBox }) {
  const { data: vehicles = [], isLoading } = useQuery<Vehicle[]>({
    queryKey: ["/api/collection-boxes", box.id, "vehicles"],
    queryFn: async () => {
      const res = await fetch(`/api/collection-boxes/${box.id}/vehicles?limit=4`);
      if (!res.ok) throw new Error("Failed to fetch vehicles");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return <CollectionBoxSkeleton />;
  }

  // Only display collection boxes that have at least 4 vehicles
  if (vehicles.length < 4) {
    return null;
  }

  return <CollectionBoxCard box={box} vehicles={vehicles} />;
}

export default function CollectionBoxDisplay({ zone, className = "" }: CollectionBoxDisplayProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [needsScroll, setNeedsScroll] = useState(false);

  const { data: boxes = [], isLoading } = useQuery<CollectionBox[]>({
    queryKey: ["/api/collection-boxes", "zone", zone],
    queryFn: async () => {
      const res = await fetch(`/api/collection-boxes?zone=${zone}&active=true`);
      if (!res.ok) throw new Error("Failed to fetch collection boxes");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const updateScrollButtons = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    const hasOverflow = scrollWidth > clientWidth + 10;
    setNeedsScroll(hasOverflow);
    setCanScrollLeft(scrollLeft > 0);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    
    // Use ResizeObserver to detect when content changes size (after async vehicle data loads)
    const resizeObserver = new ResizeObserver(() => {
      updateScrollButtons();
    });
    
    if (scrollRef.current) {
      resizeObserver.observe(scrollRef.current);
    }
    
    return () => {
      window.removeEventListener("resize", updateScrollButtons);
      resizeObserver.disconnect();
    };
  }, [boxes]);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const scrollAmount = 420;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
    setTimeout(updateScrollButtons, 300);
  };

  if (isLoading) {
    return (
      <div className={`${className}`}>
        <div className="flex items-center justify-end mb-4">
          <div className="flex gap-2">
            <Skeleton className="h-8 w-8 rounded-md" />
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
        </div>
        <div className="flex gap-4 overflow-hidden">
          {Array(4).fill(0).map((_, i) => (
            <CollectionBoxSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (!boxes.length) {
    return null;
  }

  const sortedBoxes = [...boxes].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className={`${className}`}>
      {needsScroll && (
        <div className="hidden md:flex items-center justify-end mb-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              className="rounded-full"
              data-testid="button-scroll-collections-left"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              className="rounded-full"
              data-testid="button-scroll-collections-right"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      
      <div 
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 scroll-smooth"
        onScroll={updateScrollButtons}
      >
        {sortedBoxes.map((box) => (
          <CollectionWithVehicles key={box.id} box={box} />
        ))}
      </div>
    </div>
  );
}

export { CollectionBoxDisplay };
