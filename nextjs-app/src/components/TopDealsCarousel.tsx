"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, MapPin, Camera, Heart, Share2, Mail, GitCompare } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { getOptimizedImageUrl, isValidImageUrl, getFallbackImage } from "@/lib/imageUtils";
import { useVertical } from "@/hooks/useVertical";
import { SmartImage } from "./SmartImage";
import { ContactDealerDialog } from "./dealers/contact-dealer-dialog";

interface TopDeal {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  advertisedPrice: number | null;
  retailPrice: number | null;
  mileage: number | null;
  imageUrl: string | null;
  imageUrls: string[] | null;
  location: string;
  condition: string | null;
  vertical: string;
  type: string | null;
  dealerId: string | null;
  dealer: string;
  discountAmount: number;
  discountPercentage: number;
}

interface TopDealsCarouselProps {
  vertical?: string;
  limit?: number;
}

export default function TopDealsCarousel({ vertical: propVertical, limit = 20 }: TopDealsCarouselProps) {
  const { vertical: contextVertical } = useVertical();
  const vertical = propVertical || contextVertical || "rv";
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const { data, isLoading } = useQuery<{ deals: TopDeal[] }>({
    queryKey: ["/api/top-deals", vertical, limit],
    queryFn: async () => {
      const res = await fetch(`/api/top-deals?vertical=${vertical}&limit=${limit}`);
      if (!res.ok) throw new Error("Failed to fetch top deals");
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  const deals = data?.deals || [];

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
  }, [deals]);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 320;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const getImageUrl = (deal: TopDeal): string => {
    const url = deal.imageUrl || (deal.imageUrls && deal.imageUrls[0]);
    if (!url || !isValidImageUrl(url)) {
      return `https://ik.imagekit.io/searchshop/${vertical}-types/tr:w-400,q-95,f-webp/${vertical}-placeholder.png`;
    }
    return getOptimizedImageUrl(url, "card");
  };

  const getPhotoCount = (deal: TopDeal): number => {
    return deal.imageUrls?.length || 1;
  };

  if (isLoading) {
    return (
      <section className="py-6 bg-section">
        <div className="px-4 md:px-[10%]">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">Biggest Discounts</h2>
          <div className="flex gap-4 overflow-hidden">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-72 h-96 bg-muted rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (deals.length === 0) {
    return null;
  }

  return (
    <section className="py-6 bg-section">
      <div className="px-4 md:px-[10%]">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-2xl md:text-3xl font-bold" data-testid="top-deals-title">
            Biggest Discounts
          </h2>
          <div className="hidden md:flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              className="rounded-full"
              data-testid="button-scroll-left"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              className="rounded-full"
              data-testid="button-scroll-right"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div
          ref={scrollContainerRef}
          className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none", WebkitOverflowScrolling: "touch" }}
        >
          {deals.map((deal) => (
            <Card
              key={deal.id}
              className="flex-shrink-0 w-72 snap-start cursor-pointer hover-elevate active-elevate-2 transition-all bg-white"
              onClick={() => router.push(`/${deal.vertical}/vehicle/${deal.id}`)}
              data-testid={`top-deal-card-${deal.id}`}
            >
              <CardContent className="p-0">
                <div className="relative">
                  <SmartImage
                    originalUrl={deal.imageUrl || (deal.imageUrls && deal.imageUrls[0]) || ""}
                    alt={deal.title}
                    preset="grid"
                    className="w-full h-44 object-cover rounded-t-lg bg-gray-100"
                    fallbackSrc={getFallbackImage(deal.vertical)}
                  />
                  <div className="absolute top-2 left-2 flex flex-col gap-1">
                    <Badge variant="secondary" className="bg-white/90 text-xs">
                      {deal.condition === "new" ? "New" : "Used"}
                    </Badge>
                    <Badge 
                      className="text-xs font-semibold"
                      style={{ backgroundColor: "#F5A623", color: "#000" }}
                    >
                      {deal.discountPercentage}% Off
                    </Badge>
                  </div>
                  <div className="absolute top-2 right-2 flex gap-1">
                    <button
                      className="p-2 bg-white/90 rounded-full hover:bg-white transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      data-testid={`button-share-${deal.id}`}
                    >
                      <Share2 className="h-4 w-4 text-gray-600" />
                    </button>
                    <button
                      className="p-2 bg-white/90 rounded-full hover:bg-white transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      data-testid={`button-save-${deal.id}`}
                    >
                      <Heart className="h-4 w-4 text-gray-600" />
                    </button>
                  </div>
                  <div className="absolute bottom-2 right-2">
                    <Badge variant="secondary" className="bg-black/70 text-white text-xs">
                      <Camera className="h-3 w-3 mr-1" />
                      {getPhotoCount(deal)}
                    </Badge>
                  </div>
                </div>

                <div className="p-4">
                  <h3 className="font-semibold text-base mb-1 line-clamp-1">
                    {deal.year} {deal.make} {deal.model}
                  </h3>
                  
                  <div className="mb-2">
                    <span className="text-xl font-bold text-primary">
                      {deal.advertisedPrice ? formatCurrency(deal.advertisedPrice) : "Call for Price"}
                    </span>
                    {deal.retailPrice && deal.advertisedPrice && (
                      <span className="ml-2 text-sm text-muted-foreground line-through">
                        {formatCurrency(deal.retailPrice)}
                      </span>
                    )}
                  </div>

                  {deal.advertisedPrice && (
                    <p className="text-sm text-muted-foreground mb-2">
                      Est. ${Math.round(deal.advertisedPrice / 60)}/mo*
                    </p>
                  )}

                  {deal.mileage !== null && deal.mileage > 0 && (
                    <p className="text-sm text-gray-700 mb-1">
                      {deal.mileage.toLocaleString()} mi
                    </p>
                  )}

                  <div className="flex items-center text-sm text-muted-foreground mb-1">
                    <MapPin className="h-3 w-3 mr-1" />
                    <span className="line-clamp-1">{deal.location}</span>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-1">
                    {deal.dealer}
                  </p>
                </div>

                <div className="px-4 pb-4" onClick={(e) => e.stopPropagation()}>
                  {deal.dealerId ? (
                    <ContactDealerDialog
                      dealerId={deal.dealerId}
                      dealerName={deal.dealer}
                      vehicleId={deal.id}
                      vehicleTitle={`${deal.year} ${deal.make} ${deal.model}`}
                      trigger={
                        <Button
                          className="w-full"
                          data-testid={`button-request-info-${deal.id}`}
                        >
                          <Mail className="h-4 w-4 mr-2" />
                          Request Info
                        </Button>
                      }
                    />
                  ) : (
                    <Button
                      className="w-full"
                      onClick={() => router.push(`/${deal.vertical}/vehicle/${deal.id}?contact=true`)}
                      data-testid={`button-request-info-${deal.id}`}
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Request Info
                    </Button>
                  )}
                  <button
                    className="flex items-center justify-center gap-1.5 text-xs py-2 w-full transition-colors text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    data-testid={`button-compare-${deal.id}`}
                  >
                    <GitCompare className="h-3.5 w-3.5" />
                    Add to Compare
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
