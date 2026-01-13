"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, MapPin, Camera, Heart, Share2, Mail, GitCompare } from "lucide-react";
import { formatCurrency, cleanVehicleTitle } from "@/lib/utils";
import { isValidImageUrl } from "@/lib/imageUtils";
import { useVertical } from "@/hooks/useVertical";
import { SmartImage } from "@/components/SmartImage";

interface Vehicle {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  advertisedPrice: number | null;
  mileage: number | null;
  imageUrl: string | null;
  imageUrls: string[] | null;
  location: string;
  city: string | null;
  state: string | null;
  condition: string | null;
  vertical: string;
  type: string | null;
  dealerId: string | null;
  dealer: string;
}

const PRICE_THRESHOLDS: Record<string, number> = {
  rv: 50000,
  boat: 50000,
  atv: 10000,
  auto: 25000,
  cycle: 20000,
  snowmobile: 20000,
};

interface DealsUnderPriceCarouselProps {
  vertical?: string;
  limit?: number;
}

export default function DealsUnderPriceCarousel({ vertical: propVertical, limit = 20 }: DealsUnderPriceCarouselProps) {
  const { vertical: contextVertical } = useVertical();
  const vertical = propVertical || contextVertical || "rv";
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const maxPrice = PRICE_THRESHOLDS[vertical] || 50000;

  const { data, isLoading } = useQuery<{ vehicles: Vehicle[] }>({
    queryKey: ["/api/deals-under-price", vertical, maxPrice, limit],
    queryFn: async () => {
      const res = await fetch(`/api/deals-under-price?vertical=${vertical}&maxPrice=${maxPrice}&limit=${limit}`);
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  const vehicles = data?.vehicles || [];

  const checkScrollButtons = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  };

  useEffect(() => {
    checkScrollButtons();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener("scroll", checkScrollButtons);
      return () => container.removeEventListener("scroll", checkScrollButtons);
    }
  }, [vehicles]);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 320;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const getImageUrl = (vehicle: Vehicle): string => {
    const url = vehicle.imageUrl || (vehicle.imageUrls && vehicle.imageUrls[0]);
    if (!url || !isValidImageUrl(url)) {
      return `https://ik.imagekit.io/searchshop/${vertical}-types/tr:w-400,q-95,f-webp/${vertical}-placeholder.png`;
    }
    return url;
  };
  
  const getFallbackUrl = (): string => {
    return `https://ik.imagekit.io/searchshop/${vertical}-types/tr:w-400,q-95,f-webp/${vertical}-placeholder.png`;
  };

  const getPhotoCount = (vehicle: Vehicle): number => {
    return vehicle.imageUrls?.length || 1;
  };

  const formatLocation = (vehicle: Vehicle): string => {
    if (vehicle.city && vehicle.state) {
      return `${vehicle.city}, ${vehicle.state}`;
    }
    return vehicle.location || "";
  };

  const verticalLabel = vertical === "rv" ? "RV" : vertical === "atv" ? "ATV" : vertical.charAt(0).toUpperCase() + vertical.slice(1);

  if (isLoading) {
    return (
      <section className="py-6" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="px-4 md:px-[10%]">
          <h2 className="text-2xl md:text-3xl font-bold mb-6">
            {verticalLabel}s Under {formatCurrency(maxPrice)}
          </h2>
          <div className="flex gap-4 overflow-hidden">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-72 h-80 bg-muted rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (vehicles.length === 0) {
    return null;
  }

  return (
    <section className="py-6" style={{ backgroundColor: '#F4F8FA' }}>
      <div className="px-4 md:px-[10%]">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl md:text-3xl font-bold" data-testid="deals-under-price-title">
            {verticalLabel}s Under {formatCurrency(maxPrice)}
          </h2>
          <div className="hidden md:flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              className="rounded-full"
              data-testid="button-scroll-left-deals-under"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              className="rounded-full"
              data-testid="button-scroll-right-deals-under"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div
          ref={scrollContainerRef}
          className="flex gap-4 overflow-x-auto scrollbar-hide scroll-smooth pb-4"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {vehicles.map((vehicle) => (
            <Card
              key={vehicle.id}
              className="flex-shrink-0 w-72 cursor-pointer hover-elevate overflow-visible"
              onClick={() => router.push(`/${vehicle.vertical}/vehicle/${vehicle.id}`)}
              data-testid={`card-deal-under-${vehicle.id}`}
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-t-lg">
                <SmartImage
                  originalUrl={getImageUrl(vehicle)}
                  preset="grid"
                  alt={vehicle.title || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                  className="absolute inset-0"
                  fallbackSrc={getFallbackUrl()}
                  vehicleId={vehicle.id}
                />
                {vehicle.condition && (
                  <Badge
                    variant={vehicle.condition.toLowerCase() === "new" ? "default" : "secondary"}
                    className="absolute top-2 left-2"
                  >
                    {vehicle.condition}
                  </Badge>
                )}
                <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-black/60 text-white text-xs px-2 py-1 rounded">
                  <Camera className="w-3 h-3" />
                  {getPhotoCount(vehicle)}
                </div>
              </div>
              <CardContent className="p-4">
                <h3 className="font-semibold text-base line-clamp-2 mb-2" title={cleanVehicleTitle(vehicle.title)}>
                  {cleanVehicleTitle(vehicle.title) || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                </h3>
                <div className="text-xl font-bold text-primary mb-2">
                  {vehicle.advertisedPrice ? formatCurrency(vehicle.advertisedPrice) : "Contact for Price"}
                </div>
                {vehicle.mileage != null && vehicle.mileage > 0 && (
                  <p className="text-sm text-muted-foreground mb-1">
                    {vehicle.mileage.toLocaleString()} miles
                  </p>
                )}
                {formatLocation(vehicle) && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mb-2">
                    <MapPin className="w-3 h-3" />
                    <span className="truncate">{formatLocation(vehicle)}</span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground truncate">{vehicle.dealer}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
