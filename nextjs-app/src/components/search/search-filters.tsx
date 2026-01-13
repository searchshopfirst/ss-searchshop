"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X } from "lucide-react";

interface FilterOption {
  id: string;
  name: string;
  displayName: string;
}

interface SearchFiltersProps {
  vertical: string;
  types: FilterOption[];
  makes: FilterOption[];
  yearRange: { minYear: number; maxYear: number };
  priceRange: { minPrice: number; maxPrice: number };
  conditions: string[];
}

export function SearchFilters({
  vertical,
  types,
  makes,
  yearRange,
  priceRange,
  conditions,
}: SearchFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const ALL_VALUE = "__all__"; // Special value to represent "all/any" selection
  const currentType = searchParams.get("vehicleTypes") || ALL_VALUE;
  const currentMake = searchParams.get("makes") || ALL_VALUE;
  const currentCondition = searchParams.get("condition") || ALL_VALUE;
  const currentMinPrice = searchParams.get("minPrice") || "";
  const currentMaxPrice = searchParams.get("maxPrice") || "";
  const currentMinYear = searchParams.get("minYear") || ALL_VALUE;
  const currentMaxYear = searchParams.get("maxYear") || ALL_VALUE;

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== ALL_VALUE) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("offset");
    router.push(`/${vertical}/search?${params.toString()}`);
  };

  const clearFilters = () => {
    router.push(`/${vertical}/search`);
  };

  const hasFilters = (currentType && currentType !== ALL_VALUE) || 
    (currentMake && currentMake !== ALL_VALUE) || 
    (currentCondition && currentCondition !== ALL_VALUE) || 
    currentMinPrice || currentMaxPrice || 
    (currentMinYear && currentMinYear !== ALL_VALUE) || 
    (currentMaxYear && currentMaxYear !== ALL_VALUE);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filters</h3>
        {hasFilters && (
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={clearFilters}
            data-testid="button-clear-filters"
          >
            <X className="h-4 w-4 mr-1" />
            Clear
          </Button>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-2 block">Type</label>
          <Select value={currentType} onValueChange={(v) => updateFilter("vehicleTypes", v)}>
            <SelectTrigger data-testid="select-type">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All Types</SelectItem>
              {types.map((type) => (
                <SelectItem key={type.id} value={type.name}>
                  {type.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Make</label>
          <Select value={currentMake} onValueChange={(v) => updateFilter("makes", v)}>
            <SelectTrigger data-testid="select-make">
              <SelectValue placeholder="All Makes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All Makes</SelectItem>
              {makes.map((make) => (
                <SelectItem key={make.id} value={make.name}>
                  {make.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Condition</label>
          <Select value={currentCondition} onValueChange={(v) => updateFilter("condition", v)}>
            <SelectTrigger data-testid="select-condition">
              <SelectValue placeholder="Any Condition" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Any Condition</SelectItem>
              {conditions.map((condition) => (
                <SelectItem key={condition} value={condition}>
                  {condition}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Price Range</label>
          <div className="flex gap-2">
            <Input
              type="number"
              placeholder="Min"
              value={currentMinPrice}
              onChange={(e) => updateFilter("minPrice", e.target.value)}
              data-testid="input-min-price"
            />
            <Input
              type="number"
              placeholder="Max"
              value={currentMaxPrice}
              onChange={(e) => updateFilter("maxPrice", e.target.value)}
              data-testid="input-max-price"
            />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Year Range</label>
          <div className="flex gap-2">
            <Select value={currentMinYear} onValueChange={(v) => updateFilter("minYear", v)}>
              <SelectTrigger data-testid="select-min-year">
                <SelectValue placeholder="Min Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Any</SelectItem>
                {Array.from(
                  { length: yearRange.maxYear - yearRange.minYear + 1 },
                  (_, i) => yearRange.maxYear - i
                ).map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={currentMaxYear} onValueChange={(v) => updateFilter("maxYear", v)}>
              <SelectTrigger data-testid="select-max-year">
                <SelectValue placeholder="Max Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Any</SelectItem>
                {Array.from(
                  { length: yearRange.maxYear - yearRange.minYear + 1 },
                  (_, i) => yearRange.maxYear - i
                ).map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </div>
  );
}
