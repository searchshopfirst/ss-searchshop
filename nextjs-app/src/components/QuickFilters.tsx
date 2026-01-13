"use client";

import { Button } from "@/components/ui/button";
import { TrendingDown, Sparkles, Gauge, Calendar } from "lucide-react";

interface QuickFiltersProps {
  vertical: string;
  onFilterClick: (filterType: string, value: any) => void;
  activeFilters?: {
    priceRange?: [number, number];
    mileageRange?: [number, number];
    condition?: string[];
    greatDealsOnly?: boolean;
    freshInventory?: boolean;
  };
}

export function QuickFilters({ vertical, onFilterClick, activeFilters = {} }: QuickFiltersProps) {
  const isLowMilesActive = activeFilters.mileageRange?.[1] === 30000;
  const isNewActive = activeFilters.condition?.includes('new');
  const isGreatDealsActive = activeFilters.greatDealsOnly;
  const isFreshActive = activeFilters.freshInventory;

  const getMaxMileage = () => {
    switch (vertical) {
      case 'rv':
        return 100000;
      case 'auto':
        return 150000;
      case 'cycle':
      case 'atv':
      case 'snowmobile':
        return 50000;
      default:
        return 100000;
    }
  };

  return (
    <div className="overflow-x-auto scrollbar-none -mx-4 px-4 lg:mx-0 lg:px-0 lg:overflow-visible">
      <div className="flex gap-2 lg:flex-wrap lg:justify-start min-w-max lg:min-w-0">
        <Button
          variant={isGreatDealsActive ? "default" : "outline"}
          size="sm"
          className="h-8 gap-1.5 rounded-full shrink-0"
          onClick={() => onFilterClick('greatDealsOnly', !isGreatDealsActive)}
          data-testid="quick-filter-great-deals"
        >
          <TrendingDown className="w-3.5 h-3.5" />
          Great Deals
        </Button>
        
        <Button
          variant={isFreshActive ? "default" : "outline"}
          size="sm"
          className="h-8 gap-1.5 rounded-full shrink-0"
          onClick={() => onFilterClick('freshInventory', !isFreshActive)}
          data-testid="quick-filter-new-arrivals"
        >
          <Sparkles className="w-3.5 h-3.5" />
          New Arrivals
        </Button>

        {/* Only show Low Miles for verticals with odometers (not boats) */}
        {vertical !== 'boat' && (
          <Button
            variant={isLowMilesActive ? "default" : "outline"}
            size="sm"
            className="h-8 gap-1.5 rounded-full shrink-0"
            onClick={() => onFilterClick('mileageRange', isLowMilesActive ? [0, getMaxMileage()] : [0, 30000])}
            data-testid="quick-filter-low-miles"
          >
            <Gauge className="w-3.5 h-3.5" />
            Low Miles
          </Button>
        )}

        <Button
          variant={isNewActive ? "default" : "outline"}
          size="sm"
          className="h-8 gap-1.5 rounded-full shrink-0"
          onClick={() => onFilterClick('condition', isNewActive ? [] : ['new'])}
          data-testid="quick-filter-new"
        >
          <Calendar className="w-3.5 h-3.5" />
          New Only
        </Button>
      </div>
    </div>
  );
}
