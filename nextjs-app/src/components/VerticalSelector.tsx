"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getAllVerticals, type VerticalConfig } from "@/config/verticals";

const verticalImages: Record<string, string> = {
  rv: "/home-page/vehicle-cards/rv-card.jpg",
  boat: "/home-page/vehicle-cards/boat-card.jpg",
  cycle: "/home-page/vehicle-cards/motorcycle-card.jpg",
  atv: "/home-page/vehicle-cards/atv-card.jpg",
  auto: "/home-page/vehicle-cards/auto-card.jpg",
  snowmobile: "/home-page/vehicle-cards/snowmobile-card.jpg",
};

interface VerticalSelectorProps {
  title?: string;
  className?: string;
  hideTitle?: boolean;
  rightContent?: React.ReactNode;
  leftContent?: React.ReactNode;
  showCounts?: boolean;
}

export function VerticalSelector({ title = "Browse other vehicle types", className = "", hideTitle = false, rightContent, leftContent, showCounts = false }: VerticalSelectorProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showControls, setShowControls] = useState(false);
  const verticals = getAllVerticals();

  const { data: inventoryCounts } = useQuery<Record<string, number>>({
    queryKey: ['/api/vehicles/inventory-counts'],
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
    enabled: showCounts,
  });

  useEffect(() => {
    const checkScrollable = () => {
      if (scrollContainerRef.current) {
        const { scrollWidth, clientWidth } = scrollContainerRef.current;
        setShowControls(scrollWidth > clientWidth);
      }
    };

    checkScrollable();
    window.addEventListener('resize', checkScrollable);
    return () => window.removeEventListener('resize', checkScrollable);
  }, [verticals]);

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
    if (!count || count === 0) return "";
    if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return count.toLocaleString();
  };

  return (
    <div className={className} style={{ minHeight: showCounts ? '140px' : '120px' }}>
      {leftContent && (
        <div className="mb-3">
          {leftContent}
        </div>
      )}
      {!hideTitle && title && (
        <div className="flex items-center justify-between mb-3 gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-base font-semibold text-gray-900 dark:text-gray-100">
              {title}
            </span>
            {showControls && (
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("left")}
                  className="h-8 w-8 rounded-full"
                  data-testid="button-vertical-scroll-left"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("right")}
                  className="h-8 w-8 rounded-full"
                  data-testid="button-vertical-scroll-right"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
          {rightContent && (
            <div className="flex-1 min-w-0">
              {rightContent}
            </div>
          )}
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className="flex gap-3 overflow-x-auto scrollbar-hide pb-1"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {verticals.map((vertical: VerticalConfig) => {
          const imageUrl = verticalImages[vertical.slug];

          return (
            <Link
              key={vertical.slug}
              href={`/${vertical.slug}/search`}
              className="flex-shrink-0"
            >
              <Card
                className="hover-elevate active-elevate-2 cursor-pointer transition-all overflow-hidden border shadow-sm"
                style={{ width: '110px' }}
                data-testid={`link-vertical-${vertical.slug}`}
              >
                <div className="flex flex-col">
                  <div
                    className="flex items-center justify-center h-[70px] overflow-hidden bg-white"
                  >
                    <img
                      src={imageUrl}
                      alt={vertical.name}
                      className="w-full h-full object-contain p-1"
                      width={108}
                      height={70}
                      loading="eager"
                    />
                  </div>
                  <div className="text-center py-2 bg-white">
                    <span className="text-xs font-semibold text-gray-800">
                      {vertical.name}
                    </span>
                    {showCounts && inventoryCounts && inventoryCounts[vertical.slug] > 0 && (
                      <div className="text-[10px] text-muted-foreground">
                        {formatCount(inventoryCounts[vertical.slug])}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default VerticalSelector;
