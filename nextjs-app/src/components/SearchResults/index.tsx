"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { SlidersHorizontal, X, ChevronRight as BreadcrumbSeparator, Sparkles, Loader2, ArrowUpDown, AlertTriangle } from "lucide-react";
import SaveSearchButton from "../SaveSearchButton";
import { AISearchSummary } from "../AISearchSummary";
import EngagingLoader from "../EngagingLoader";
import { VehicleTypeSelector } from "../VehicleTypeSelector";
import { BudgetRangeSelector } from "../BudgetRangeSelector";
import type { Filters } from "@/types/filters";
import type { Vehicle } from "@/lib/db/schema";
import { saveSearchContext } from "@/lib/searchContext";
import { trackSearch } from "@/lib/userActivity";
import { apiRequest } from "@/lib/queryClient";
import { useVertical } from "@/hooks/useVertical";
import { useToast } from "@/hooks/use-toast";
import { useLocationDetection } from "@/hooks/use-location-detection";
import { getOptimizedImageUrl } from "@/lib/imageUtils";
import { QuickFilters } from "../QuickFilters";
import { NoResultsGuidance } from "../NoResultsGuidance";
import { SearchBreadcrumbs } from "../SearchBreadcrumbs";
import { saveScrollPosition, getScrollPosition } from "@/lib/filterPersistence";
import { ActiveFilterBadges } from "./ActiveFilterBadges";
import { VehicleGridSection } from "./VehicleGridSection";
import { SearchResultsHeader } from "./SearchResultsHeader";
import { SeasonalBanner } from "./SeasonalBanner";
import { PopularSearchesCarousel } from "./PopularSearchesCarousel";
import { CompactInsightCard } from "./CompactInsightCard";
import type { SearchResultsProps, MapBounds, VehicleType, Make } from "./types";

export default function SearchResults({ filters: rawFilters, setFilters, onFilterClick, onTotalCountChange, isResolvingUrlParams = false, showInsights: externalShowInsights, onShowInsightsChange, sortBy: externalSortBy, onSortByChange }: SearchResultsProps) {
  const filters = useMemo(() => ({
    ...rawFilters,
    vehicleTypes: rawFilters.vehicleTypes || [],
    makes: rawFilters.makes || [],
    models: rawFilters.models || [],
    floorplans: rawFilters.floorplans || [],
    condition: rawFilters.condition || [],
    fuelType: rawFilters.fuelType || [],
    priceRange: rawFilters.priceRange || [0, 500000],
    yearRange: rawFilters.yearRange || [2015, 2024],
    mileageRange: rawFilters.mileageRange || [0, 100000],
    lengthRange: rawFilters.lengthRange || [0, 45],
    sleepingCapacity: rawFilters.sleepingCapacity || [1, 10],
    extendedAttributes: rawFilters.extendedAttributes || {},
  }), [rawFilters]);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const [internalSortBy, setInternalSortBy] = useState("distance");
  
  const sortBy = externalSortBy ?? internalSortBy;
  const setSortBy = (value: string) => {
    if (onSortByChange) {
      onSortByChange(value);
    } else {
      setInternalSortBy(value);
    }
  };
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [dealTierFilter, setDealTierFilter] = useState<'exceptional' | 'great' | 'good' | null>(null);
  const [freshInventoryFilter, setFreshInventoryFilter] = useState(false);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);
  const [isMapBoundsLoading, setIsMapBoundsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const itemsPerPage = 24;
  
  useEffect(() => {
    setMounted(true);
    const savedPosition = getScrollPosition('search');
    if (savedPosition !== null) {
      requestAnimationFrame(() => {
        window.scrollTo(0, savedPosition);
      });
    }
  }, []);
  
  useEffect(() => {
    const handleBeforeUnload = () => {
      saveScrollPosition('search', window.scrollY);
    };
    
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const link = target.closest('a');
      if (link && link.href.includes('/vehicle/')) {
        saveScrollPosition('search', window.scrollY);
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleClick);
    
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleClick);
    };
  }, []);
  
  const { vertical, verticalConfig } = useVertical();
  const { toast } = useToast();
  const { data: locationData } = useLocationDetection();
  
  const isFromAISearch = searchParams?.get('aiSearch') === 'true';
  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);

  // Use vertical-specific API endpoints for types and makes
  const typesEndpoint = `/api/${vertical}-types`;
  const makesEndpoint = `/api/${vertical}-makes`;
  
  const { data: typesData } = useQuery<{ types: VehicleType[] }>({
    queryKey: [typesEndpoint],
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    enabled: !!vertical,
  });

  const { data: makesData } = useQuery<{ makes: Make[] }>({
    queryKey: [makesEndpoint],
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    enabled: !!vertical,
  });

  const vehicleTypes = typesData?.types || [];
  const makes = makesData?.makes || [];

  const pluralizeTypeName = (name: string, count: number): string => {
    if (count === 1) return name;
    
    const lowerName = name.toLowerCase();
    
    if (lowerName.endsWith('s')) {
      return name;
    }
    if (lowerName.endsWith('x') || lowerName.endsWith('ch') || lowerName.endsWith('sh')) {
      return name + 'es';
    }
    if (lowerName.endsWith('y') && !/[aeiou]y$/i.test(lowerName)) {
      return name.slice(0, -1) + 'ies';
    }
    if (lowerName === 'pwc' || lowerName === 'atv') {
      return name + 's';
    }
    if ((lowerName === 'class a' || lowerName === 'class b' || lowerName === 'class c') && 
        !lowerName.includes('motorhome')) {
      return name + ' Motorhomes';
    }
    
    return name + 's';
  };
  
  const getVehicleTypeLabel = (count: number) => {
    if (filters.vehicleTypes.length === 1) {
      const selectedType = vehicleTypes.find(t => t.id === filters.vehicleTypes[0]);
      if (selectedType) {
        return pluralizeTypeName(selectedType.displayName, count);
      }
    }
    if (count === 1) {
      return verticalConfig?.name || 'Vehicle';
    }
    return verticalConfig?.plural || 'Vehicles';
  };

  const [currentPage, setCurrentPage] = useState(0);
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [totalFromApi, setTotalFromApi] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [internalShowInsights, setInternalShowInsights] = useState(false);
  const [seasonalBannerDismissed, setSeasonalBannerDismissed] = useState(false);
  const [compactInsight, setCompactInsight] = useState<string | null>(null);
  const [compactInsightDismissed, setCompactInsightDismissed] = useState(false);
  
  const showInsights = externalShowInsights ?? internalShowInsights;
  const setShowInsights = (value: boolean) => {
    if (onShowInsightsChange) {
      onShowInsightsChange(value);
    } else {
      setInternalShowInsights(value);
    }
  };
  
  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    if (filters.vehicleTypes.length > 0) params.append('vehicleTypes', filters.vehicleTypes.join(','));
    if (filters.makes.length > 0) params.append('makes', filters.makes.join(','));
    if (filters.models.length > 0) params.append('models', filters.models.join(','));
    if (filters.condition.length > 0) params.append('condition', filters.condition.join(','));
    if (filters.fuelType.length > 0) params.append('fuelType', filters.fuelType.join(','));
    if (filters.priceRange[0] !== 0) params.append('minPrice', filters.priceRange[0].toString());
    if (filters.priceRange[1] !== 500000) params.append('maxPrice', filters.priceRange[1].toString());
    if (filters.yearRange[0] !== 2015) params.append('minYear', filters.yearRange[0].toString());
    if (filters.yearRange[1] !== 2024) params.append('maxYear', filters.yearRange[1].toString());
    if (filters.mileageRange[0] !== 0) params.append('minMileage', filters.mileageRange[0].toString());
    if (filters.mileageRange[1] !== 100000) params.append('maxMileage', filters.mileageRange[1].toString());
    if (filters.lengthRange[0] !== 0) params.append('minLength', filters.lengthRange[0].toString());
    if (filters.lengthRange[1] !== 45) params.append('maxLength', filters.lengthRange[1].toString());
    if (filters.sleepingCapacity[0] !== 1) params.append('minSleeps', filters.sleepingCapacity[0].toString());
    if (filters.sleepingCapacity[1] !== 10) params.append('maxSleeps', filters.sleepingCapacity[1].toString());
    if (filters.transmission) params.append('transmission', filters.transmission);
    if (filters.driveTrain) params.append('driveTrain', filters.driveTrain);
    if (filters.exteriorColors && filters.exteriorColors.length > 0) params.append('exteriorColors', filters.exteriorColors.join(','));
    if (filters.oemCertified) params.append('oemCertified', 'true');
    if (filters.featured) params.append('featured', 'true');
    if (filters.homeDelivery) params.append('homeDelivery', 'true');
    if (filters.greatDealsOnly) params.append('greatDealsOnly', 'true');
    if (filters.dealerId) params.append('dealerId', filters.dealerId);
    if (filters.q && filters.q.trim()) params.append('q', filters.q.trim());
    params.append('sortBy', sortBy);
    if (filters.zipcode) params.append('zipcode', filters.zipcode);
    if (filters.distance) params.append('distance', filters.distance);
    if (locationData?.lat) params.append('userLat', locationData.lat.toString());
    if (locationData?.lng) params.append('userLng', locationData.lng.toString());
    params.append('vertical', vertical);
    return params;
  }, [filters, sortBy, vertical, locationData]);

  const { data: vehiclesData, isLoading: vehiclesLoading, isFetching: vehiclesFetching } = useQuery<{ vehicles: Vehicle[], total: number }>({
    queryKey: ['/api/vehicles', vertical, filtersKey, sortBy, 0],
    enabled: viewMode === 'list' && !isResolvingUrlParams,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const params = buildQueryParams();
      params.append('limit', itemsPerPage.toString());
      params.append('offset', '0');
      const response = await fetch(`/api/vehicles?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch vehicles');
      return response.json();
    },
  });

  const budgetCountsKey = useMemo(() => {
    return JSON.stringify({
      vertical,
      vehicleTypes: filters.vehicleTypes,
      makes: filters.makes,
      models: filters.models,
      floorplans: filters.floorplans,
      condition: filters.condition,
      fuelType: filters.fuelType,
      yearRange: filters.yearRange,
      greatDealsOnly: filters.greatDealsOnly,
      dealerId: filters.dealerId,
    });
  }, [vertical, filters.vehicleTypes, filters.makes, filters.models, filters.floorplans, filters.condition, filters.fuelType, filters.yearRange, filters.greatDealsOnly, filters.dealerId]);

  const { data: budgetCounts, isLoading: budgetCountsLoading } = useQuery<Record<string, number>>({
    queryKey: ['/api/budget-counts', budgetCountsKey],
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('vertical', vertical);
      if (filters.vehicleTypes.length > 0) params.append('vehicleTypes', filters.vehicleTypes.join(','));
      if (filters.makes.length > 0) params.append('makes', filters.makes.join(','));
      if (filters.models.length > 0) params.append('models', filters.models.join(','));
      if (filters.floorplans.length > 0) params.append('floorplans', filters.floorplans.join(','));
      if (filters.condition.length > 0) params.append('condition', filters.condition.join(','));
      if (filters.fuelType.length > 0) params.append('fuelType', filters.fuelType.join(','));
      if (filters.yearRange[0] !== 2015) params.append('minYear', filters.yearRange[0].toString());
      if (filters.yearRange[1] !== 2024) params.append('maxYear', filters.yearRange[1].toString());
      if (filters.greatDealsOnly) params.append('greatDealsOnly', 'true');
      if (filters.dealerId) params.append('dealerId', filters.dealerId);
      const response = await fetch(`/api/budget-counts?${params.toString()}`);
      if (!response.ok) return {};
      return response.json();
    },
  });

  useEffect(() => {
    setCurrentPage(0);
    setShowInsights(false);
    if (viewMode === 'list') {
      setMapBounds(null);
    }
  }, [filtersKey, sortBy, vertical, viewMode]);

  useEffect(() => {
    if (vehiclesData?.vehicles) {
      setAllVehicles(vehiclesData.vehicles);
      setTotalFromApi(vehiclesData.total || 0);
    }
  }, [vehiclesData]);

  const handleLoadMore = async () => {
    if (isLoadingMore) return;
    
    const scrollPosition = window.scrollY;
    const nextPage = currentPage + 1;
    setIsLoadingMore(true);
    
    try {
      const params = buildQueryParams();
      params.append('limit', itemsPerPage.toString());
      params.append('offset', (nextPage * itemsPerPage).toString());
      
      const response = await fetch(`/api/vehicles?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();
      
      if (data.vehicles && data.vehicles.length > 0) {
        setAllVehicles(prev => {
          const existingIds = new Set(prev.map(v => v.id));
          const newVehicles = data.vehicles.filter((v: Vehicle) => !existingIds.has(v.id));
          return [...prev, ...newVehicles];
        });
        setCurrentPage(nextPage);
        
        requestAnimationFrame(() => {
          window.scrollTo(0, scrollPosition);
        });
      }
    } catch (error) {
      console.error('Error loading more vehicles:', error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const { data: totalCountData, isLoading: totalCountLoading } = useQuery<{ total: number }>({
    queryKey: ['/api/vehicles/count', vertical, filtersKey],
    enabled: !isResolvingUrlParams,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    queryFn: async () => {
      const params = new URLSearchParams();
      
      if (filters.vehicleTypes.length > 0) params.append('vehicleTypes', filters.vehicleTypes.join(','));
      if (filters.makes.length > 0) params.append('makes', filters.makes.join(','));
      if (filters.models.length > 0) params.append('models', filters.models.join(','));
      if (filters.floorplans.length > 0) params.append('floorplans', filters.floorplans.join(','));
      if (filters.condition.length > 0) params.append('condition', filters.condition.join(','));
      if (filters.fuelType.length > 0) params.append('fuelType', filters.fuelType.join(','));
      
      if (filters.priceRange[0] !== 0) params.append('minPrice', filters.priceRange[0].toString());
      if (filters.priceRange[1] !== 500000) params.append('maxPrice', filters.priceRange[1].toString());
      if (filters.yearRange[0] !== 2015) params.append('minYear', filters.yearRange[0].toString());
      if (filters.yearRange[1] !== 2024) params.append('maxYear', filters.yearRange[1].toString());
      if (filters.mileageRange[0] !== 0) params.append('minMileage', filters.mileageRange[0].toString());
      if (filters.mileageRange[1] !== 100000) params.append('maxMileage', filters.mileageRange[1].toString());
      if (filters.lengthRange[0] !== 0) params.append('minLength', filters.lengthRange[0].toString());
      if (filters.lengthRange[1] !== 45) params.append('maxLength', filters.lengthRange[1].toString());
      if (filters.sleepingCapacity[0] !== 1) params.append('minSleepingCapacity', filters.sleepingCapacity[0].toString());
      if (filters.sleepingCapacity[1] !== 10) params.append('maxSleepingCapacity', filters.sleepingCapacity[1].toString());
      
      if (filters.greatDealsOnly) params.append('greatDealsOnly', 'true');
      
      params.append('vertical', vertical);
      
      const res = await fetch(`/api/vehicles/count?${params.toString()}`);
      return res.json();
    },
  });

  useEffect(() => {
    if (onTotalCountChange) {
      onTotalCountChange(totalCountData?.total ?? 0, totalCountLoading);
    }
  }, [totalCountData?.total, totalCountLoading, onTotalCountChange]);

  const getDealTierFromMarketComparison = (marketComparison: number | null | undefined): 'exceptional' | 'great' | 'good' | null => {
    if (!marketComparison) return null;
    if (marketComparison <= -15) return 'exceptional';
    if (marketComparison <= -10) return 'great';
    if (marketComparison < 0) return 'good';
    return null;
  };

  const isFreshInventory = (createdAt: string | Date | null | undefined): boolean => {
    if (!createdAt) return false;
    const created = new Date(createdAt);
    const now = new Date();
    const daysOld = Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
    return daysOld <= 14;
  };

  const buildMarketComparison = (vehicle: any) => {
    const dealTier = vehicle.dealTier as 'exceptional' | 'great' | 'good' | null;
    const percentBelowMarket = vehicle.percentBelowMarket;
    
    if (!dealTier && !percentBelowMarket) return undefined;
    
    return {
      marketMedian: vehicle.marketMedianPrice ? Number(vehicle.marketMedianPrice) : 0,
      similarCount: 0,
      savingsAmount: vehicle.marketSavingsAmount ? Number(vehicle.marketSavingsAmount) : 0,
      percentBelowMarket: percentBelowMarket || 0,
      isGoodDeal: vehicle.isGreatDeal || false,
      dealTier: dealTier,
    };
  };

  const vehicles = useMemo(() => {
    let filtered = allVehicles;
    
    if (dealTierFilter) {
      filtered = filtered.filter(vehicle => {
        const tier = (vehicle as any).dealTier || getDealTierFromMarketComparison((vehicle as any).percentBelowMarket);
        return tier === dealTierFilter;
      });
    }
    
    if (freshInventoryFilter) {
      filtered = filtered.filter(vehicle => isFreshInventory((vehicle as any).createdAt));
    }
    
    return filtered;
  }, [allVehicles, dealTierFilter, freshInventoryFilter]);

  useEffect(() => {
    if (vehicles.length === 0) return;
    
    const firstFourVehicles = vehicles.slice(0, 4);
    firstFourVehicles.forEach((vehicle) => {
      const vehicleImages = (vehicle as any).images as string[] | null;
      if (!vehicleImages || vehicleImages.length === 0) return;
      
      const firstImage = vehicleImages[0];
      if (!firstImage) return;
      
      const optimizedUrl = getOptimizedImageUrl(firstImage, 'card');
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = optimizedUrl;
      link.fetchPriority = 'high';
      document.head.appendChild(link);
    });
    
    return () => {
      const preloadLinks = document.querySelectorAll('link[rel="preload"][as="image"]');
      preloadLinks.forEach(link => link.remove());
    };
  }, [vehicles]);

  const totalItems = totalFromApi || vehiclesData?.total || 0;
  const hasMore = allVehicles.length < totalItems && allVehicles.length > 0;

  const inventoryStats = useMemo(() => {
    if (!vehicles || vehicles.length === 0) return { newThisWeek: 0, priceDrops: 0, greatDeals: 0 };
    
    let newThisWeek = 0;
    let priceDrops = 0;
    let greatDeals = 0;
    
    vehicles.forEach((vehicle: any) => {
      if (isFreshInventory(vehicle.createdAt)) {
        newThisWeek++;
      }
      const dealTier = vehicle.dealTier as 'exceptional' | 'great' | 'good' | null;
      if (dealTier === 'exceptional' || dealTier === 'great' || vehicle.isGreatDeal) {
        greatDeals++;
      }
    });
    
    return { newThisWeek, priceDrops, greatDeals };
  }, [vehicles]);

  const handleExpandRadius = useCallback(() => {
    setFilters({ ...filters, distance: 'nationwide' });
  }, [filters, setFilters]);

  const { data: insightsData, isLoading: insightsLoading, error: insightsError } = useQuery({
    queryKey: ['/api/search/insights', vertical, filtersKey, totalItems],
    queryFn: async () => {
      const originalQuery = searchParams?.get('q') || filters.q;
      
      const response = await apiRequest("POST", "/api/search/insights", {
        searchCriteria: filters,
        vertical,
        fetchFromDb: true,
        totalCount: totalItems,
        originalQuery
      });
      
      const data: any = await response.json();
      
      if (data?.error) {
        throw new Error(data.error);
      }
      
      return data?.insights || null;
    },
    enabled: Boolean(showInsights && totalItems > 0),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (vehiclesData && !vehiclesLoading) {
      const hasMeaningfulFilters = 
        (filters.q && filters.q.trim()) ||
        filters.condition.length > 0 ||
        filters.vehicleTypes.length > 0 ||
        filters.makes.length > 0 ||
        filters.models.length > 0 ||
        filters.floorplans.length > 0 ||
        filters.fuelType.length > 0 ||
        filters.priceRange[0] !== 0 ||
        filters.priceRange[1] !== 500000 ||
        filters.yearRange[0] !== 2015 ||
        filters.yearRange[1] !== 2024 ||
        filters.mileageRange[0] !== 0 ||
        filters.mileageRange[1] !== 100000 ||
        filters.lengthRange[0] !== 0 ||
        filters.lengthRange[1] !== 45 ||
        filters.sleepingCapacity[0] !== 1 ||
        filters.sleepingCapacity[1] !== 10 ||
        filters.homeDelivery ||
        filters.oemCertified ||
        filters.featured;
      
      if (hasMeaningfulFilters) {
        trackSearch(filters, totalItems);
        
        const searchParamsTrack = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => {
          if (value != null && value !== '' && value !== false) {
            searchParamsTrack.append(key, String(value));
          }
        });
        
        apiRequest("POST", "/api/user-activity/track-search", {
          searchParams: searchParamsTrack.toString(),
          resultCount: totalItems,
        }).catch(err => console.error("Failed to track search:", err));
      }
    }
  }, [vehiclesData, vehiclesLoading, filters, totalItems]);

  useEffect(() => {
    if (vehicles.length > 0) {
      const vehicleIds = vehicles.map(v => v.id);
      saveSearchContext(vehicleIds, totalItems, filters);
    }
  }, [vehiclesData, filters, totalItems, vehicles]);

  const hasActiveFilters = Boolean(
    (filters.q && filters.q.trim()) ||
    filters.zipcode !== "" ||
    filters.distance !== "nationwide" ||
    filters.vehicleTypes.length > 0 ||
    filters.makes.length > 0 ||
    filters.models.length > 0 ||
    filters.floorplans.length > 0 ||
    filters.condition.length > 0 ||
    filters.fuelType.length > 0 ||
    filters.homeDelivery ||
    filters.priceRange[0] !== 0 || filters.priceRange[1] !== 500000 ||
    filters.yearRange[0] !== 2015 || filters.yearRange[1] !== 2024 ||
    filters.mileageRange[0] !== 0 || filters.mileageRange[1] !== 100000 ||
    filters.lengthRange[0] !== 0 || filters.lengthRange[1] !== 45 ||
    filters.sleepingCapacity[0] !== 1 || filters.sleepingCapacity[1] !== 10 ||
    filters.transmission !== undefined ||
    filters.driveTrain !== undefined ||
    filters.oemCertified ||
    filters.featured ||
    (filters.exteriorColors && filters.exteriorColors.length > 0) ||
    filters.horsepower !== undefined ||
    filters.doors !== undefined ||
    filters.weight !== undefined ||
    (filters.extendedAttributes && Object.keys(filters.extendedAttributes).length > 0)
  );

  const removeVehicleType = (id: string) => {
    setFilters({ ...filters, vehicleTypes: filters.vehicleTypes.filter((t: string) => t !== id) });
  };

  const removeMake = (id: string) => {
    setFilters({ ...filters, makes: filters.makes.filter((m: string) => m !== id) });
  };

  const removeModel = (id: string) => {
    setFilters({ ...filters, models: filters.models.filter((m: string) => m !== id) });
  };

  const removeFloorplan = (id: string) => {
    setFilters({ ...filters, floorplans: filters.floorplans.filter((f: string) => f !== id) });
  };

  const removeCondition = (cond: string) => {
    setFilters({ ...filters, condition: filters.condition.filter((c: string) => c !== cond) });
  };

  const removeFuelType = (fuel: string) => {
    setFilters({ ...filters, fuelType: filters.fuelType.filter((f: string) => f !== fuel) });
  };

  const removeExtendedAttribute = (key: string) => {
    const { [key]: removed, ...rest } = filters.extendedAttributes || {};
    setFilters({ ...filters, extendedAttributes: rest });
  };

  const resetPriceRange = () => {
    setFilters({ ...filters, priceRange: [0, 500000] });
  };

  const resetYearRange = () => {
    setFilters({ ...filters, yearRange: [2015, 2024] });
  };

  const resetMileageRange = () => {
    setFilters({ ...filters, mileageRange: [0, 100000] });
  };

  const resetLengthRange = () => {
    setFilters({ ...filters, lengthRange: [0, 45] });
  };

  const resetSleepingCapacity = () => {
    setFilters({ ...filters, sleepingCapacity: [1, 10] });
  };

  const handleQuickFilter = (filterType: string, value: any) => {
    if (filterType === 'priceRange') {
      setFilters({ ...filters, priceRange: value });
    } else if (filterType === 'mileageRange') {
      setFilters({ ...filters, mileageRange: value });
    } else if (filterType === 'condition') {
      setFilters({ ...filters, condition: value });
    } else if (filterType === 'greatDealsOnly') {
      setFilters({ ...filters, greatDealsOnly: value });
    } else if (filterType === 'freshInventory') {
      setFreshInventoryFilter(value);
    } else if (filterType === 'vehicleTypes') {
      setFilters({ ...filters, vehicleTypes: value });
    } else if (filterType === 'yearRange') {
      setFilters({ ...filters, yearRange: value });
    } else if (filterType === 'distance') {
      setFilters({ ...filters, distance: value });
    }
  };

  const handleClearAllFilters = () => {
    setFilters({
      ...filters,
      q: '',
      vehicleTypes: [],
      makes: [],
      models: [],
      floorplans: [],
      condition: [],
      fuelType: [],
      priceRange: [0, 500000],
      yearRange: [2015, new Date().getFullYear() + 1],
      mileageRange: [0, 100000],
      lengthRange: [0, 45],
      sleepingCapacity: [1, 10],
      distance: 'nationwide',
      homeDelivery: false,
      greatDealsOnly: false,
      extendedAttributes: {},
    });
    setDealTierFilter(null);
    setFreshInventoryFilter(false);
    toast({
      title: "Filters cleared",
      description: "Showing all vehicles",
    });
  };

  const quickFiltersElement = (
    <QuickFilters 
      vertical={vertical}
      onFilterClick={handleQuickFilter}
      activeFilters={{
        priceRange: filters.priceRange,
        mileageRange: filters.mileageRange,
        condition: filters.condition,
        greatDealsOnly: filters.greatDealsOnly,
        freshInventory: freshInventoryFilter,
      }}
    />
  );

  return (
    <div className="min-h-[800px]" style={{ contain: 'layout' }}>

      <SearchBreadcrumbs 
        filters={filters}
        vehicleTypesData={vehicleTypes}
        makesData={makes}
        currentPage="search"
      />

      {dealTierFilter && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800" data-testid="deal-filter-active">
          <Badge 
            className={`cursor-pointer ${
              dealTierFilter === 'exceptional' ? 'bg-green-600 hover:bg-green-700' : 
              dealTierFilter === 'great' ? 'bg-blue-600 hover:bg-blue-700' : 
              'bg-secondary hover:bg-secondary/80'
            }`}
          >
            {dealTierFilter === 'exceptional' ? 'Exceptional Deals' : 
             dealTierFilter === 'great' ? 'Great Deals' : 
             'Good Deals'}
          </Badge>
          <span className="text-sm text-muted-foreground">
            Showing {vehicles.length} vehicle{vehicles.length !== 1 ? 's' : ''} with {dealTierFilter} pricing
          </span>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-6 px-2 ml-auto"
            onClick={() => {
              setDealTierFilter(null);
              toast({
                title: "Filter cleared",
                description: "Showing all vehicles",
              });
            }}
            data-testid="button-clear-deal-filter"
          >
            <X className="w-4 h-4" />
            <span className="sr-only">Clear filter</span>
          </Button>
        </div>
      )}

      {freshInventoryFilter && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-primary/10 rounded-lg border border-primary/20" data-testid="fresh-inventory-filter-active">
          <Badge variant="default" className="bg-primary hover:bg-primary/90">
            Fresh Inventory
          </Badge>
          <span className="text-sm text-muted-foreground">
            Showing {vehicles.length} vehicle{vehicles.length !== 1 ? 's' : ''} listed in the last 14 days
          </span>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-6 px-2 ml-auto"
            onClick={() => {
              setFreshInventoryFilter(false);
              toast({
                title: "Filter cleared",
                description: "Showing all vehicles",
              });
            }}
            data-testid="button-clear-fresh-inventory-filter"
          >
            <X className="w-4 h-4" />
            <span className="sr-only">Clear filter</span>
          </Button>
        </div>
      )}

      {!seasonalBannerDismissed && totalItems > 0 && (
        <SeasonalBanner 
          vertical={vertical} 
          onDismiss={() => setSeasonalBannerDismissed(true)} 
        />
      )}

      <SearchResultsHeader
        totalItems={totalItems}
        vehicles={vehicles}
        filters={filters}
        verticalConfig={verticalConfig}
        locationData={locationData}
        isLoading={(isResolvingUrlParams || vehiclesLoading || totalCountLoading) && vehicles.length === 0}
        vehicleTypeLabel={getVehicleTypeLabel(totalItems)}
        inventoryStats={inventoryStats}
        onExpandRadius={handleExpandRadius}
      />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-2">
        <div className="hidden sm:flex sm:items-center gap-2 sm:flex-wrap">
          <SaveSearchButton filters={filters} />
          
          <Button
            size="sm"
            className={showInsights 
              ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90 text-white border-0 shadow-md transition-opacity duration-200 no-default-hover-elevate"
              : "bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90 text-white border-0 shadow-md transition-opacity duration-200 no-default-hover-elevate disabled:opacity-50 disabled:cursor-not-allowed"
            }
            onClick={() => setShowInsights(!showInsights)}
            disabled={vehicles.length === 0}
            data-testid="button-scout-insights"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            {showInsights ? "Hide Insights" : "Scout Insights"}
          </Button>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[180px]" data-testid="select-sort">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="distance">Distance: Nearest</SelectItem>
              <SelectItem value="relevance">Relevance</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
              <SelectItem value="year-new">Year: Newest</SelectItem>
              <SelectItem value="mileage-low">Mileage: Low to High</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <ActiveFilterBadges
        filters={filters}
        vehicleTypes={vehicleTypes}
        makes={makes}
        mounted={mounted}
        hasActiveFilters={hasActiveFilters}
        setFilters={setFilters}
        onFilterClick={onFilterClick}
        removeVehicleType={removeVehicleType}
        removeMake={removeMake}
        removeModel={removeModel}
        removeFloorplan={removeFloorplan}
        removeCondition={removeCondition}
        removeFuelType={removeFuelType}
        removeExtendedAttribute={removeExtendedAttribute}
        resetPriceRange={resetPriceRange}
        resetYearRange={resetYearRange}
        resetMileageRange={resetMileageRange}
        resetLengthRange={resetLengthRange}
        resetSleepingCapacity={resetSleepingCapacity}
      />

      <div className="mb-6" style={{ contain: 'layout' }}>
        {filters.vehicleTypes.length === 0 ? (
          <VehicleTypeSelector 
            hideTitle={true} 
            showCounts={true} 
            leftContent={quickFiltersElement}
            selectedTypeId={undefined}
            onSelect={(typeId, typeSlug) => {
              setFilters({ ...filters, vehicleTypes: [typeId] });
            }}
          />
        ) : (
          <BudgetRangeSelector
            hideTitle={true}
            leftContent={quickFiltersElement}
            currentPriceRange={filters.priceRange}
            budgetCounts={budgetCounts}
            isLoadingCounts={budgetCountsLoading}
            onSelect={(minPrice, maxPrice) => {
              setFilters({ ...filters, priceRange: [minPrice, maxPrice] });
            }}
          />
        )}
      </div>

      {totalItems > 0 && !hasActiveFilters && (
        <PopularSearchesCarousel vertical={vertical} className="mb-6" />
      )}

      <Dialog open={showInsights && insightsLoading} modal>
        <DialogContent className="fixed inset-0 h-full w-full max-w-full max-h-full rounded-none border-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:h-auto sm:w-auto sm:max-w-md sm:rounded-lg sm:border p-0" hideClose>
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 h-full w-full flex flex-col items-center justify-center p-6">
            <div className="text-center mb-4">
              <div className="flex justify-center mb-3">
                <Sparkles className="w-8 h-8 text-amber-500 animate-pulse" />
              </div>
              <h3 className="text-xl font-bold bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent mb-2">
                Scout is Analyzing
              </h3>
              <p className="text-sm text-muted-foreground">
                Reviewing {totalItems.toLocaleString()} vehicles to find the best deals and market trends
              </p>
            </div>
            <EngagingLoader
              messages={[
                "Scanning through all listings...",
                "Analyzing pricing patterns...",
                "Identifying exceptional deals...",
                "Comparing market values...",
                "Evaluating dealer inventory...",
                "Finding the top 20 best deals...",
                "Generating buying recommendations...",
                "Preparing your personalized insights...",
              ]}
              interval={2500}
              fullScreen={false}
              showIcons={false}
            />
          </div>
        </DialogContent>
      </Dialog>

      {showInsights && !insightsLoading && insightsError && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
            <AlertTriangle className="w-5 h-5" />
            <span className="font-medium">Scout couldn't analyze these results</span>
          </div>
          <p className="text-sm text-red-600 dark:text-red-400 mt-1">
            Please try again or contact support if the issue persists.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => setShowInsights(false)}
          >
            Close
          </Button>
        </div>
      )}

      <div style={{ contain: 'layout' }}>
        {showInsights && insightsData && !insightsLoading && (
          <div className="mb-6">
            <AISearchSummary 
              summary={insightsData.summary}
              contextualInsight={insightsData.contextualInsight}
              vertical={vertical}
            />
          </div>
        )}
      </div>

      {!isResolvingUrlParams && !vehiclesLoading && !vehiclesFetching && vehicles.length === 0 && !showInsights && (
        <NoResultsGuidance 
          filters={filters}
          onClearFilters={handleClearAllFilters}
          onAdjustFilter={handleQuickFilter}
        />
      )}

      {vehicles.length > 0 && !(showInsights && insightsData && !insightsLoading) && (
        <VehicleGridSection
          vehicles={vehicles}
          vehiclesLoading={vehiclesLoading}
          vertical={vertical}
          buildMarketComparison={buildMarketComparison}
        />
      )}

      {!(showInsights && insightsData && !insightsLoading) && (
        <div 
          className="flex flex-col items-center gap-3 py-8"
          data-testid="load-more-section"
        >
          {isLoadingMore && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading more results...</span>
            </div>
          )}
          {!isLoadingMore && !vehiclesLoading && hasMore && vehicles.length > 0 && (
            <Button 
              variant="outline" 
              onClick={handleLoadMore}
              data-testid="button-load-more"
            >
              Load More ({vehicles.length.toLocaleString()} of {totalItems.toLocaleString()})
            </Button>
          )}
          {!isLoadingMore && !vehiclesLoading && !hasMore && vehicles.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Showing all {totalItems.toLocaleString()} results
            </p>
          )}
        </div>
      )}
    </div>
  );
}
