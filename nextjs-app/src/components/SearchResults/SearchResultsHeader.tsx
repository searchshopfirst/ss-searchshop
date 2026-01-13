"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  TrendingDown, 
  Clock, 
  AlertTriangle, 
  Sparkles,
  Bell,
  MapPin,
  ArrowRight,
  Flame
} from "lucide-react";
import type { Filters } from "@/types/filters";
import type { VerticalConfig } from "@/config/verticals";
import type { Vehicle } from "@/lib/db/schema";

interface LocationData {
  city: string | null;
  state: string | null;
  lat: number | null;
  lng: number | null;
}

interface InventoryStats {
  newThisWeek: number;
  priceDrops: number;
  greatDeals: number;
}

interface SearchResultsHeaderProps {
  totalItems: number;
  vehicles: Vehicle[];
  filters: Filters;
  verticalConfig: VerticalConfig | null;
  locationData: LocationData | null | undefined;
  isLoading: boolean;
  vehicleTypeLabel: string;
  inventoryStats?: InventoryStats;
  onExpandRadius?: () => void;
  onSaveSearch?: () => void;
  onSetPriceAlert?: () => void;
}

export function SearchResultsHeader({
  totalItems,
  vehicles,
  filters,
  verticalConfig,
  locationData,
  isLoading,
  vehicleTypeLabel,
  inventoryStats,
  onExpandRadius,
  onSaveSearch,
  onSetPriceAlert,
}: SearchResultsHeaderProps) {
  const locationString = useMemo(() => {
    if (filters.distance === "nationwide") {
      return "Nationwide";
    }
    
    if (filters.zipcode) {
      if (locationData?.city && locationData?.state) {
        return `near ${locationData.city}, ${locationData.state}`;
      }
      return `within ${filters.distance} miles of ${filters.zipcode}`;
    }
    
    if (locationData?.city && locationData?.state) {
      return `near ${locationData.city}, ${locationData.state}`;
    }
    
    return "Nationwide";
  }, [filters.distance, filters.zipcode, locationData]);

  const subtext = useMemo(() => {
    if (filters.distance !== "nationwide" && filters.zipcode) {
      return `Within ${filters.distance} miles • Sorted by distance`;
    }
    if (locationData?.city) {
      return `Showing all listings • Sorted by relevance`;
    }
    return null;
  }, [filters.distance, filters.zipcode, locationData]);

  const isLowInventory = totalItems > 0 && totalItems < 15;
  const hasFiltersApplied = filters.vehicleTypes.length > 0 || 
    filters.makes.length > 0 || 
    filters.priceRange[0] > 0 || 
    filters.priceRange[1] < 500000;

  const lowInventoryMessage = useMemo(() => {
    if (!isLowInventory) return null;
    
    const suggestions: string[] = [];
    
    if (filters.distance !== "nationwide" && filters.distance !== "500") {
      suggestions.push("expand your search radius");
    }
    if (filters.priceRange[1] < 500000) {
      suggestions.push("increase your budget");
    }
    if (filters.vehicleTypes.length > 0) {
      suggestions.push("try other vehicle types");
    }
    
    if (suggestions.length === 0) return null;
    
    return `Few matches found — try to ${suggestions.slice(0, 2).join(" or ")} to see more options`;
  }, [isLowInventory, filters]);

  if (isLoading && vehicles.length === 0) {
    const loadingMessages = [
      `Searching thousands of ${verticalConfig?.plural || 'vehicles'}...`,
      `Finding the best ${verticalConfig?.plural || 'vehicles'} for you...`,
      `Discovering great deals on ${verticalConfig?.plural || 'vehicles'}...`,
    ];
    const randomMessage = loadingMessages[Math.floor(Math.random() * loadingMessages.length)];
    
    return (
      <div className="mb-4">
        <h2 className="text-xl sm:text-2xl font-semibold" data-testid="text-results-count">
          <span className="inline-block min-w-[280px]">
            {randomMessage}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Checking availability and pricing across our network
        </p>
      </div>
    );
  }

  return (
    <div className="mb-4 space-y-3" data-testid="search-results-header">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold flex items-center gap-2 flex-wrap" data-testid="text-results-count">
            <span>{totalItems.toLocaleString()} {vehicleTypeLabel}</span>
            <span className="text-muted-foreground font-normal">{locationString}</span>
          </h2>
          {subtext && (
            <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-results-subtext">{subtext}</p>
          )}
        </div>
      </div>

      {((inventoryStats?.newThisWeek ?? 0) > 0 || (inventoryStats?.greatDeals ?? 0) > 0 || isLowInventory) && (
        <div className="flex flex-wrap gap-2" data-testid="inventory-health-badges">
          {(inventoryStats?.newThisWeek ?? 0) > 0 && inventoryStats && (
            <Badge variant="secondary" className="bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900" data-testid="badge-new-this-week">
              <Clock className="w-3 h-3 mr-1" />
              {inventoryStats.newThisWeek} New This Week
            </Badge>
          )}
          {(inventoryStats?.greatDeals ?? 0) > 0 && inventoryStats && (
            <Badge variant="secondary" className="bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900" data-testid="badge-great-deals">
              <Flame className="w-3 h-3 mr-1" />
              {inventoryStats.greatDeals} Great Deals
            </Badge>
          )}
          {isLowInventory && (
            <Badge variant="secondary" className="bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300" data-testid="badge-low-availability">
              <AlertTriangle className="w-3 h-3 mr-1" />
              Low Availability
            </Badge>
          )}
        </div>
      )}

      {lowInventoryMessage && (
        <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg" data-testid="low-inventory-guidance">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <p className="text-sm text-amber-800 dark:text-amber-200 flex-1">
            {lowInventoryMessage}
          </p>
          {filters.distance !== "nationwide" && onExpandRadius && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={onExpandRadius}
              className="flex-shrink-0 border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-900"
              data-testid="button-expand-radius"
            >
              <MapPin className="w-3 h-3 mr-1" />
              Expand Radius
            </Button>
          )}
        </div>
      )}

      {hasFiltersApplied && totalItems > 0 && !isLowInventory && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Stay updated:</span>
          {onSaveSearch && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onSaveSearch}
              className="h-7 text-primary hover:text-primary"
            >
              <Bell className="w-3 h-3 mr-1" />
              Save This Search
            </Button>
          )}
          {onSetPriceAlert && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onSetPriceAlert}
              className="h-7 text-primary hover:text-primary"
            >
              <TrendingDown className="w-3 h-3 mr-1" />
              Get Price Alerts
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
