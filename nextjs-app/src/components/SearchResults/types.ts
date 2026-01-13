import type { Filters } from "@/types/filters";
import type { Vehicle } from "@/lib/db/schema";

export interface SearchResultsProps {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  onFilterClick: (section: string) => void;
  onTotalCountChange?: (count: number, isLoading: boolean) => void;
  isResolvingUrlParams?: boolean;
  showInsights?: boolean;
  onShowInsightsChange?: (show: boolean) => void;
  sortBy?: string;
  onSortByChange?: (sortBy: string) => void;
}

export interface MapBounds {
  northEast: { lat: number; lng: number };
  southWest: { lat: number; lng: number };
}

export interface VehicleType {
  id: string;
  displayName: string;
}

export interface Make {
  id: string;
  displayName: string;
}

export interface MarketComparison {
  marketMedian: number;
  similarCount: number;
  savingsAmount: number;
  percentBelowMarket: number;
  isGoodDeal: boolean;
  dealTier: 'exceptional' | 'great' | 'good' | null;
}

export interface ActiveFilterBadgesProps {
  filters: Filters;
  vehicleTypes: VehicleType[];
  makes: Make[];
  mounted: boolean;
  hasActiveFilters: boolean;
  setFilters: (filters: Filters) => void;
  onFilterClick: (section: string) => void;
  removeVehicleType: (id: string) => void;
  removeMake: (id: string) => void;
  removeModel: (id: string) => void;
  removeFloorplan: (id: string) => void;
  removeCondition: (cond: string) => void;
  removeFuelType: (fuel: string) => void;
  removeExtendedAttribute: (key: string) => void;
  resetPriceRange: () => void;
  resetYearRange: () => void;
  resetMileageRange: () => void;
  resetLengthRange: () => void;
  resetSleepingCapacity: () => void;
}

export interface VehicleGridProps {
  vehicles: Vehicle[];
  vehiclesLoading: boolean;
  vertical: string;
  buildMarketComparison: (vehicle: any) => MarketComparison | undefined;
}

export interface SearchResultsHeaderProps {
  totalItems: number;
  vehicleTypeLabel: string;
  vehiclesLoading: boolean;
  totalCountLoading: boolean;
  vehicles: Vehicle[];
  filters: Filters;
  sortBy: string;
  setSortBy: (value: string) => void;
  showInsights: boolean;
  setShowInsights: (value: boolean) => void;
  onFilterClick: (section: string) => void;
  verticalConfig: any;
}

export interface DealFilterIndicatorProps {
  dealTierFilter: 'exceptional' | 'great' | 'good' | null;
  setDealTierFilter: (value: 'exceptional' | 'great' | 'good' | null) => void;
  vehicleCount: number;
}

export interface FreshInventoryIndicatorProps {
  freshInventoryFilter: boolean;
  setFreshInventoryFilter: (value: boolean) => void;
  vehicleCount: number;
}
