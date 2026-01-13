import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { Loader2, TrendingDown } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import type { Filters } from "@/types/filters";
import { useQuery } from "@tanstack/react-query";
import { useVertical } from "@/hooks/useVertical";
import { LocationFilter } from "./LocationFilter";
import { RangeFilters } from "./RangeFilters";
import { CheckboxFilters } from "./CheckboxFilters";
import { KeywordFilter } from "./KeywordFilter";
import type { FilterSidebarProps, FilterCounts } from "./types";
import { formatCount, motorizedTypeNames } from "./types";

export default function FilterSidebar({ 
  filters: rawFilters, 
  setFilters, 
  onClose, 
  openSection, 
  totalCount: externalTotalCount, 
  isLoadingTotal: externalIsLoadingTotal 
}: FilterSidebarProps) {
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
  
  const [accordionValue, setAccordionValue] = useState<string[]>([]);
  const [hasInitialized, setHasInitialized] = useState(false);
  const { vertical } = useVertical();

  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);
  const makesKey = useMemo(() => JSON.stringify(filters.makes), [filters.makes]);
  const modelsKey = useMemo(() => JSON.stringify(filters.models), [filters.models]);

  const { data: rvTypesData, isLoading: isLoadingTypes } = useQuery<{ types: any[] }>({
    queryKey: [`/api/${vertical}-types`],
  });

  const { data: rvMakesData, isLoading: isLoadingMakes } = useQuery<{ makes: any[] }>({
    queryKey: [`/api/${vertical}-makes`],
  });

  const { data: modelsData, isLoading: isLoadingModels } = useQuery({
    queryKey: [`/api/makes/${vertical}`, makesKey],
    enabled: filters.makes.length > 0,
    queryFn: async () => {
      const modelPromises = filters.makes.map(makeId => {
        const makeSlug = makeId.toLowerCase().replace(/\s+/g, '-');
        return fetch(`/api/makes/${vertical}/${makeSlug}/models`).then(res => res.json());
      });
      const results = await Promise.all(modelPromises);
      return results.flatMap(result => (result.models || []).map((m: any) => ({
        id: m.slug || m.name?.toLowerCase().replace(/\s+/g, '-'),
        displayName: m.name,
        searchSlug: m.slug || m.name?.toLowerCase().replace(/\s+/g, '-'),
        count: m.count
      })));
    },
  });

  const { data: floorplansData, isLoading: isLoadingFloorplans } = useQuery({
    queryKey: [`/api/${vertical}-floorplans`, modelsKey],
    enabled: filters.models.length > 0,
    queryFn: async () => {
      const floorplanPromises = filters.models.map(modelId =>
        fetch(`/api/${vertical}-floorplans/${modelId}`).then(res => res.json())
      );
      const results = await Promise.all(floorplanPromises);
      return results.flatMap(result => result.floorplans || []);
    },
  });

  const { data: filterLabelsData } = useQuery<{ filters: { fieldName: string; displayLabel: string; filterType: string | null }[] }>({
    queryKey: [`/api/normalized-filters/${vertical}`],
  });

  const { filterLabels, enabledFilters } = useMemo(() => {
    const labels: Record<string, string> = {};
    const enabled: Set<string> = new Set();
    const filtersResponse = filterLabelsData?.filters;
    if (Array.isArray(filtersResponse)) {
      filtersResponse.forEach(f => {
        const key = f.fieldName.toLowerCase();
        labels[key] = f.displayLabel;
        enabled.add(key);
      });
    } else if (filtersResponse && typeof filtersResponse === 'object') {
      const keyMapping: Record<string, string[]> = {
        'makes': ['make'],
        'types': ['type'],
        'years': ['year'],
        'prices': ['price'],
      };
      Object.keys(filtersResponse).forEach(key => {
        const mappedKeys = keyMapping[key.toLowerCase()] || [key.toLowerCase()];
        mappedKeys.forEach(k => enabled.add(k));
      });
      ['model', 'floorplan', 'condition', 'fuel_type', 'mileage', 'length', 'sleeps', 
       'transmission', 'drive_train', 'exterior_color'].forEach(k => enabled.add(k));
    }
    return { filterLabels: labels, enabledFilters: enabled };
  }, [filterLabelsData]);

  const getFilterLabel = (fieldName: string, fallback: string) => {
    return filterLabels[fieldName.toLowerCase()] || fallback;
  };

  const isFilterEnabled = (fieldName: string) => {
    return enabledFilters.has(fieldName.toLowerCase());
  };

  const { data: countsData } = useQuery<FilterCounts>({
    queryKey: ['/api/filter-counts', vertical, filtersKey],
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('vertical', vertical);
      if (filters.vehicleTypes.length) params.append('vehicleTypes', filters.vehicleTypes.join(','));
      if (filters.makes.length) params.append('makes', filters.makes.join(','));
      if (filters.models.length) params.append('models', filters.models.join(','));
      if (filters.floorplans.length) params.append('floorplans', filters.floorplans.join(','));
      if (filters.condition.length) params.append('condition', filters.condition.join(','));
      if (filters.fuelType.length) params.append('fuelType', filters.fuelType.join(','));
      if (filters.priceRange[0] > 0) params.append('minPrice', filters.priceRange[0].toString());
      if (filters.priceRange[1] < 500000) params.append('maxPrice', filters.priceRange[1].toString());
      if (filters.yearRange[0] > 2015) params.append('minYear', filters.yearRange[0].toString());
      if (filters.yearRange[1] < 2024) params.append('maxYear', filters.yearRange[1].toString());
      if (filters.greatDealsOnly) params.append('greatDealsOnly', 'true');
      
      const res = await fetch(`/api/filter-counts?${params.toString()}`);
      return res.json();
    },
  });

  const { data: totalCountData, isLoading: isLoadingTotal } = useQuery<{ total: number }>({
    queryKey: ['/api/vehicles/count', vertical, filtersKey],
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      const params = new URLSearchParams();
      
      if (filters.q) params.append('q', filters.q);
      if (filters.vehicleTypes.length) params.append('vehicleTypes', filters.vehicleTypes.join(','));
      if (filters.makes.length) params.append('makes', filters.makes.join(','));
      if (filters.models.length) params.append('models', filters.models.join(','));
      if (filters.floorplans.length) params.append('floorplans', filters.floorplans.join(','));
      if (filters.condition.length) params.append('condition', filters.condition.join(','));
      if (filters.fuelType.length) params.append('fuelType', filters.fuelType.join(','));
      if (filters.zipcode && filters.distance && filters.distance !== 'nationwide') {
        params.append('zipcode', filters.zipcode);
        params.append('distance', filters.distance);
      }
      if (filters.priceRange[0] > 0) params.append('minPrice', filters.priceRange[0].toString());
      if (filters.priceRange[1] < 500000) params.append('maxPrice', filters.priceRange[1].toString());
      if (filters.yearRange[0] > 2015) params.append('minYear', filters.yearRange[0].toString());
      if (filters.yearRange[1] < 2024) params.append('maxYear', filters.yearRange[1].toString());
      if (filters.mileageRange[0] > 0) params.append('minMileage', filters.mileageRange[0].toString());
      if (filters.mileageRange[1] < 100000) params.append('maxMileage', filters.mileageRange[1].toString());
      if (filters.lengthRange[0] > 0) params.append('minLength', filters.lengthRange[0].toString());
      if (filters.lengthRange[1] < 45) params.append('maxLength', filters.lengthRange[1].toString());
      if (filters.sleepingCapacity[0] > 1) params.append('minSleepingCapacity', filters.sleepingCapacity[0].toString());
      if (filters.sleepingCapacity[1] < 10) params.append('maxSleepingCapacity', filters.sleepingCapacity[1].toString());
      if (filters.greatDealsOnly) params.append('greatDealsOnly', 'true');
      params.append('vertical', vertical);
      
      const res = await fetch(`/api/vehicles/count?${params.toString()}`);
      return res.json();
    },
  });

  const vehicleTypes = rvTypesData?.types || [];
  const makes = rvMakesData?.makes || [];
  const availableModels = modelsData || [];
  const availableFloorplans = floorplansData || [];
  const counts = countsData || { vehicleTypes: {}, makes: {}, models: {}, floorplans: {}, condition: {}, fuelType: {} };

  const hasOnlyNonMotorized = filters.vehicleTypes.length > 0 && 
    filters.vehicleTypes.every(typeId => {
      const type = vehicleTypes.find((t: any) => t.id === typeId);
      return type && !motorizedTypeNames.includes(type.displayName);
    });

  useEffect(() => {
    if (openSection) {
      setAccordionValue(prev => {
        if (!prev.includes(openSection)) {
          return [...prev, openSection];
        }
        return prev;
      });
    }
  }, [openSection]);

  useEffect(() => {
    if (hasInitialized) return;
    setHasInitialized(true);
    
    const sectionsToExpand: string[] = [];
    
    if (filters.q) sectionsToExpand.push("keyword");
    if (filters.zipcode && filters.distance && filters.distance !== "nationwide") sectionsToExpand.push("location");
    if (filters.vehicleTypes.length > 0) sectionsToExpand.push("type");
    if (filters.makes.length > 0) sectionsToExpand.push("make");
    if (filters.models.length > 0) sectionsToExpand.push("model");
    if (filters.floorplans.length > 0) sectionsToExpand.push("floorplan");
    if (filters.condition.length > 0) sectionsToExpand.push("condition");
    if (filters.fuelType.length > 0) sectionsToExpand.push("fuel");
    if (filters.priceRange[0] > 0 || filters.priceRange[1] < 500000) sectionsToExpand.push("price");
    if (filters.yearRange[0] > 2015 || filters.yearRange[1] < 2024) sectionsToExpand.push("year");
    if (filters.mileageRange[0] > 0 || filters.mileageRange[1] < 100000) sectionsToExpand.push("mileage");
    if (filters.lengthRange[0] > 0 || filters.lengthRange[1] < 45) sectionsToExpand.push("length");
    if (filters.sleepingCapacity[0] > 1 || filters.sleepingCapacity[1] < 10) sectionsToExpand.push("sleeping");
    
    if (sectionsToExpand.length > 0) {
      setAccordionValue(sectionsToExpand);
    }
  }, [filters, hasInitialized]);

  const totalCount = externalTotalCount !== undefined ? externalTotalCount : (totalCountData?.total ?? 0);
  const isCountLoading = externalIsLoadingTotal !== undefined ? externalIsLoadingTotal : isLoadingTotal;

  return (
    <div className="w-full lg:w-[280px] bg-white dark:bg-gray-900 rounded-lg border border-card-border p-4 flex flex-col">
      <div className="mb-4">
        <h2 className="font-semibold text-lg">Filters</h2>
      </div>

      <div className="sticky top-0 z-10 mb-6 p-3 bg-primary rounded-lg">
        <div className="text-sm text-primary-foreground/80 mb-1">Matching Vehicles</div>
        <div className="text-2xl font-bold text-primary-foreground" data-testid="text-vehicle-count">
          {isCountLoading ? (
            <Loader2 className="h-6 w-6 animate-spin inline-block" />
          ) : (
            formatCount(totalCount)
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="space-y-2 pb-4 mb-4 border-b">
          <div className="flex items-center gap-2">
            <Checkbox 
              id="great-deals-only" 
              data-testid="checkbox-great-deals-only"
              checked={filters.greatDealsOnly}
              onCheckedChange={(checked) => {
                setFilters({ ...filters, greatDealsOnly: checked as boolean });
              }}
            />
            <Label htmlFor="great-deals-only" className="text-sm flex-1 cursor-pointer flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-green-600" />
              <span className="font-semibold text-green-700 dark:text-green-400">Deals Only</span>
            </Label>
          </div>
          <p className="text-xs text-muted-foreground ml-6">
            Show only vehicles priced below market value
          </p>
        </div>

        <Accordion type="multiple" value={accordionValue} onValueChange={setAccordionValue} className="space-y-2">
          <KeywordFilter filters={filters} setFilters={setFilters} vertical={vertical} />
          <LocationFilter filters={filters} setFilters={setFilters} />
          <CheckboxFilters
            filters={filters}
            setFilters={setFilters}
            counts={counts}
            isFilterEnabled={isFilterEnabled}
            getFilterLabel={getFilterLabel}
            hasOnlyNonMotorized={hasOnlyNonMotorized}
            vertical={vertical}
            vehicleTypes={vehicleTypes}
            makes={makes}
            availableModels={availableModels}
            availableFloorplans={availableFloorplans}
            isLoadingTypes={isLoadingTypes}
            isLoadingMakes={isLoadingMakes}
            isLoadingModels={isLoadingModels}
            isLoadingFloorplans={isLoadingFloorplans}
          />
          <RangeFilters
            filters={filters}
            setFilters={setFilters}
            isFilterEnabled={isFilterEnabled}
            getFilterLabel={getFilterLabel}
            hasOnlyNonMotorized={hasOnlyNonMotorized}
            vertical={vertical}
          />
        </Accordion>
      </div>

      <div className="pt-4 mt-auto border-t">
        <Button
          variant="outline"
          className="w-full text-sm font-medium"
          onClick={() => {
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
          }}
          data-testid="button-sidebar-clear-all"
        >
          Clear All Filters
        </Button>
      </div>
    </div>
  );
}
