"use client";

import { useRef, useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, DollarSign } from "lucide-react";
import { useVertical } from "@/hooks/useVertical";

interface BudgetRange {
  id: string;
  label: string;
  minPrice: number;
  maxPrice: number;
  description?: string;
}

interface BudgetRangeSelectorProps {
  className?: string;
  hideTitle?: boolean;
  leftContent?: React.ReactNode;
  showControls?: boolean;
  onSelect?: (minPrice: number, maxPrice: number) => void;
  selectedRange?: { min: number; max: number };
  currentPriceRange?: [number, number];
  budgetCounts?: Record<string, number>;
  isLoadingCounts?: boolean;
}

const budgetRangesByVertical: Record<string, BudgetRange[]> = {
  rv: [
    { id: "under-25k", label: "Under $25K", minPrice: 0, maxPrice: 25000, description: "Entry-level & older models" },
    { id: "25k-50k", label: "$25K - $50K", minPrice: 25000, maxPrice: 50000, description: "Mid-range options" },
    { id: "50k-100k", label: "$50K - $100K", minPrice: 50000, maxPrice: 100000, description: "Quality pre-owned" },
    { id: "100k-150k", label: "$100K - $150K", minPrice: 100000, maxPrice: 150000, description: "Premium selection" },
    { id: "150k-250k", label: "$150K - $250K", minPrice: 150000, maxPrice: 250000, description: "Luxury models" },
    { id: "over-250k", label: "$250K+", minPrice: 250000, maxPrice: 500000, description: "Top-tier luxury" },
  ],
  boat: [
    { id: "under-15k", label: "Under $15K", minPrice: 0, maxPrice: 15000, description: "Entry-level boats" },
    { id: "15k-30k", label: "$15K - $30K", minPrice: 15000, maxPrice: 30000, description: "Recreational boats" },
    { id: "30k-50k", label: "$30K - $50K", minPrice: 30000, maxPrice: 50000, description: "Quality boats" },
    { id: "50k-100k", label: "$50K - $100K", minPrice: 50000, maxPrice: 100000, description: "Premium boats" },
    { id: "100k-200k", label: "$100K - $200K", minPrice: 100000, maxPrice: 200000, description: "Luxury boats" },
    { id: "over-200k", label: "$200K+", minPrice: 200000, maxPrice: 500000, description: "High-end yachts" },
  ],
  auto: [
    { id: "under-15k", label: "Under $15K", minPrice: 0, maxPrice: 15000, description: "Budget-friendly" },
    { id: "15k-25k", label: "$15K - $25K", minPrice: 15000, maxPrice: 25000, description: "Affordable options" },
    { id: "25k-40k", label: "$25K - $40K", minPrice: 25000, maxPrice: 40000, description: "Mid-range vehicles" },
    { id: "40k-60k", label: "$40K - $60K", minPrice: 40000, maxPrice: 60000, description: "Premium vehicles" },
    { id: "60k-100k", label: "$60K - $100K", minPrice: 60000, maxPrice: 100000, description: "Luxury segment" },
    { id: "over-100k", label: "$100K+", minPrice: 100000, maxPrice: 500000, description: "High-end luxury" },
  ],
  cycle: [
    { id: "under-5k", label: "Under $5K", minPrice: 0, maxPrice: 5000, description: "Entry bikes" },
    { id: "5k-10k", label: "$5K - $10K", minPrice: 5000, maxPrice: 10000, description: "Mid-range bikes" },
    { id: "10k-15k", label: "$10K - $15K", minPrice: 10000, maxPrice: 15000, description: "Quality bikes" },
    { id: "15k-25k", label: "$15K - $25K", minPrice: 15000, maxPrice: 25000, description: "Premium bikes" },
    { id: "25k-40k", label: "$25K - $40K", minPrice: 25000, maxPrice: 40000, description: "High-performance" },
    { id: "over-40k", label: "$40K+", minPrice: 40000, maxPrice: 500000, description: "Top-tier bikes" },
  ],
  atv: [
    { id: "under-5k", label: "Under $5K", minPrice: 0, maxPrice: 5000, description: "Entry ATVs" },
    { id: "5k-10k", label: "$5K - $10K", minPrice: 5000, maxPrice: 10000, description: "Recreational ATVs" },
    { id: "10k-15k", label: "$10K - $15K", minPrice: 10000, maxPrice: 15000, description: "Sport ATVs" },
    { id: "15k-25k", label: "$15K - $25K", minPrice: 15000, maxPrice: 25000, description: "Utility ATVs" },
    { id: "25k-40k", label: "$25K - $40K", minPrice: 25000, maxPrice: 40000, description: "Side-by-sides" },
    { id: "over-40k", label: "$40K+", minPrice: 40000, maxPrice: 500000, description: "Premium UTVs" },
  ],
  snowmobile: [
    { id: "under-5k", label: "Under $5K", minPrice: 0, maxPrice: 5000, description: "Used sleds" },
    { id: "5k-10k", label: "$5K - $10K", minPrice: 5000, maxPrice: 10000, description: "Entry sleds" },
    { id: "10k-15k", label: "$10K - $15K", minPrice: 10000, maxPrice: 15000, description: "Trail sleds" },
    { id: "15k-20k", label: "$15K - $20K", minPrice: 15000, maxPrice: 20000, description: "Performance sleds" },
    { id: "over-20k", label: "$20K+", minPrice: 20000, maxPrice: 500000, description: "Premium sleds" },
  ],
};

export function BudgetRangeSelector({
  className = "",
  hideTitle = false,
  leftContent,
  showControls = true,
  onSelect,
  selectedRange,
  currentPriceRange,
  budgetCounts,
  isLoadingCounts = false,
}: BudgetRangeSelectorProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const { vertical, verticalConfig } = useVertical();

  const budgetRanges = budgetRangesByVertical[vertical] || budgetRangesByVertical.rv;

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener("resize", checkScroll);
    return () => window.removeEventListener("resize", checkScroll);
  }, []);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
      setTimeout(checkScroll, 300);
    }
  };

  const isRangeSelected = (range: BudgetRange) => {
    if (!currentPriceRange) return false;
    return currentPriceRange[0] === range.minPrice && currentPriceRange[1] === range.maxPrice;
  };

  const handleSelect = (range: BudgetRange) => {
    if (onSelect) {
      if (isRangeSelected(range)) {
        onSelect(0, 500000);
      } else {
        onSelect(range.minPrice, range.maxPrice);
      }
    }
  };

  return (
    <div className={className} style={{ minHeight: '120px' }}>
      {leftContent && (
        <div className="mb-3">
          {leftContent}
        </div>
      )}
      {!hideTitle && (
        <div className="flex items-center justify-between mb-3 gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-base font-semibold text-gray-900 dark:text-gray-100">
              Shop by Budget
            </span>
            {showControls && (
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("left")}
                  className="h-8 w-8 rounded-full"
                  disabled={!canScrollLeft}
                  data-testid="budget-scroll-left"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("right")}
                  className="h-8 w-8 rounded-full"
                  disabled={!canScrollRight}
                  data-testid="budget-scroll-right"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="relative">
        {/* Desktop: show scroll arrow controls */}
        {showControls && canScrollLeft && hideTitle && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => scroll("left")}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background shadow-md hidden md:flex"
            data-testid="budget-scroll-left"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}

        <div
          ref={scrollRef}
          className="flex gap-3 overflow-x-auto scrollbar-hide pb-2"
          onScroll={checkScroll}
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {budgetRanges.map((range) => {
            const selected = isRangeSelected(range);
            return (
              <Card
                key={range.id}
                className={`flex-shrink-0 cursor-pointer transition-all duration-200 hover-elevate ${
                  selected
                    ? "bg-muted"
                    : "hover:shadow-md"
                }`}
                style={{ width: '140px' }}
                onClick={() => handleSelect(range)}
                data-testid={`budget-card-${range.id}`}
              >
                <div className="p-4 text-center">
                  <div className={`mx-auto mb-2 w-10 h-10 rounded-full flex items-center justify-center ${
                    selected ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                  }`}>
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div className={`font-semibold text-sm ${selected ? "text-primary" : ""}`}>
                    {range.label}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {isLoadingCounts ? '...' : 
                      budgetCounts && budgetCounts[range.id] !== undefined 
                        ? `${budgetCounts[range.id].toLocaleString()} vehicles`
                        : ''
                    }
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Desktop: show scroll arrow controls */}
        {showControls && canScrollRight && hideTitle && (
          <Button
            variant="outline"
            size="icon"
            onClick={() => scroll("right")}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-background shadow-md hidden md:flex"
            data-testid="budget-scroll-right"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
