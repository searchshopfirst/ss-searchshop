"use client";

import { Badge } from "@/components/ui/badge";
import { X, Filter } from "lucide-react";
import type { ActiveFilterBadgesProps } from "./types";

export function ActiveFilterBadges({
  filters,
  vehicleTypes,
  makes,
  mounted,
  hasActiveFilters,
  setFilters,
  onFilterClick,
  removeVehicleType,
  removeMake,
  removeModel,
  removeFloorplan,
  removeCondition,
  removeFuelType,
  removeExtendedAttribute,
  resetPriceRange,
  resetYearRange,
  resetMileageRange,
  resetLengthRange,
  resetSleepingCapacity,
}: ActiveFilterBadgesProps) {
  const badgeClass = "gap-1.5 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground border-0 px-3 py-1 text-xs font-medium";

  if (!mounted || !hasActiveFilters) {
    return <div className="hidden lg:block" style={{ minHeight: '0px', contain: 'layout' }} />;
  }

  return (
    <div className="hidden lg:block mb-4" style={{ contain: 'layout' }}>
      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg px-4 py-3 border border-slate-200 dark:border-slate-700" data-testid="active-filters-desktop">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 shrink-0">
            <Filter className="w-4 h-4" />
            <span>Active Filters:</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent flex-1">
            <div className="flex items-center gap-2 flex-nowrap min-w-max">
              {filters.q && filters.q.trim() && (
                <Badge className={badgeClass} data-testid="filter-badge-keyword" onClick={() => onFilterClick('keyword')}>
                  Keyword: "{filters.q}"
                  <button
                    onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, q: '' }); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-keyword"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.vehicleTypes.map((typeId: string) => {
                const type = vehicleTypes.find((t) => t.id === typeId);
                return type ? (
                  <Badge key={typeId} className={badgeClass} data-testid={`filter-badge-${typeId}`} onClick={() => onFilterClick('type')}>
                    {type.displayName}
                    <button
                      onClick={(e) => { e.stopPropagation(); removeVehicleType(typeId); }}
                      className="ml-1 rounded-full hover:bg-white/20"
                      data-testid={`remove-filter-${typeId}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ) : null;
              })}

              {filters.makes.map((makeId: string) => {
                const make = makes.find((m) => m.id === makeId);
                return make ? (
                  <Badge key={makeId} className={badgeClass} data-testid={`filter-badge-${makeId}`} onClick={() => onFilterClick('make')}>
                    {make.displayName}
                    <button
                      onClick={(e) => { e.stopPropagation(); removeMake(makeId); }}
                      className="ml-1 rounded-full hover:bg-white/20"
                      data-testid={`remove-filter-${makeId}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ) : null;
              })}

              {(filters.priceRange[0] !== 0 || filters.priceRange[1] !== 500000) && (
                <Badge className={badgeClass} data-testid="filter-badge-price" onClick={() => onFilterClick('price')}>
                  ${filters.priceRange[0].toLocaleString()} - ${filters.priceRange[1].toLocaleString()}
                  <button
                    onClick={(e) => { e.stopPropagation(); resetPriceRange(); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-price"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {(filters.yearRange[0] !== 2015 || filters.yearRange[1] !== 2024) && (
                <Badge className={badgeClass} data-testid="filter-badge-year" onClick={() => onFilterClick('year')}>
                  {filters.yearRange[0]} - {filters.yearRange[1]}
                  <button
                    onClick={(e) => { e.stopPropagation(); resetYearRange(); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-year"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {(filters.mileageRange[0] !== 0 || filters.mileageRange[1] !== 100000) && (
                <Badge className={badgeClass} data-testid="filter-badge-mileage" onClick={() => onFilterClick('mileage')}>
                  {filters.mileageRange[0].toLocaleString()} - {filters.mileageRange[1].toLocaleString()} mi
                  <button
                    onClick={(e) => { e.stopPropagation(); resetMileageRange(); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-mileage"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.models.map((modelId: string) => (
                <Badge key={modelId} className={badgeClass} data-testid={`filter-badge-model-${modelId}`} onClick={() => onFilterClick('model')}>
                  Model: {modelId}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeModel(modelId); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid={`remove-filter-model-${modelId}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}

              {filters.floorplans.map((floorplanId: string) => (
                <Badge key={floorplanId} className={badgeClass} data-testid={`filter-badge-floorplan-${floorplanId}`} onClick={() => onFilterClick('floorplan')}>
                  Floorplan: {floorplanId}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeFloorplan(floorplanId); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid={`remove-filter-floorplan-${floorplanId}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}

              {filters.condition.map((cond: string) => (
                <Badge key={cond} className={badgeClass} data-testid={`filter-badge-condition-${cond}`} onClick={() => onFilterClick('condition')}>
                  {cond === 'new' ? 'New' : 'Used'}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeCondition(cond); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid={`remove-filter-condition-${cond}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}

              {filters.fuelType.map((fuel: string) => (
                <Badge key={fuel} className={badgeClass} data-testid={`filter-badge-fuel-${fuel}`} onClick={() => onFilterClick('fuel')}>
                  {fuel.charAt(0).toUpperCase() + fuel.slice(1)}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeFuelType(fuel); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid={`remove-filter-fuel-${fuel}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}

              {(filters.lengthRange[0] !== 0 || filters.lengthRange[1] !== 45) && (
                <Badge className={badgeClass} data-testid="filter-badge-length" onClick={() => onFilterClick('length')}>
                  {filters.lengthRange[0]}' - {filters.lengthRange[1]}' Length
                  <button
                    onClick={(e) => { e.stopPropagation(); resetLengthRange(); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-length"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {(filters.sleepingCapacity[0] !== 1 || filters.sleepingCapacity[1] !== 10) && (
                <Badge className={badgeClass} data-testid="filter-badge-sleeps" onClick={() => onFilterClick('sleeping')}>
                  Sleeps {filters.sleepingCapacity[0]}-{filters.sleepingCapacity[1]}
                  <button
                    onClick={(e) => { e.stopPropagation(); resetSleepingCapacity(); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-sleeps"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.homeDelivery && (
                <Badge className={badgeClass} data-testid="filter-badge-delivery" onClick={() => onFilterClick('delivery')}>
                  Home Delivery
                  <button
                    onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, homeDelivery: false }); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-delivery"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.transmission && (
                <Badge className={badgeClass} data-testid="filter-badge-transmission" onClick={() => onFilterClick('powertrain')}>
                  {filters.transmission}
                  <button
                    onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, transmission: undefined }); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-transmission"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.driveTrain && (
                <Badge className={badgeClass} data-testid="filter-badge-drivetrain" onClick={() => onFilterClick('powertrain')}>
                  {filters.driveTrain}
                  <button
                    onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, driveTrain: undefined }); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-drivetrain"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.oemCertified && (
                <Badge className={badgeClass} data-testid="filter-badge-certified" onClick={() => onFilterClick('special-features')}>
                  OEM Certified
                  <button
                    onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, oemCertified: false }); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-certified"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {filters.featured && (
                <Badge className={badgeClass} data-testid="filter-badge-featured" onClick={() => onFilterClick('special-features')}>
                  Featured
                  <button
                    onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, featured: false }); }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid="remove-filter-featured"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              )}

              {(filters.exteriorColors || []).map((color: string) => (
                <Badge key={color} className={`${badgeClass} capitalize`} data-testid={`filter-badge-color-${color}`} onClick={() => onFilterClick('appearance')}>
                  {color}
                  <button
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      const newColors = (filters.exteriorColors || []).filter((c: string) => c !== color);
                      setFilters({ ...filters, exteriorColors: newColors.length > 0 ? newColors : undefined }); 
                    }}
                    className="ml-1 rounded-full hover:bg-white/20"
                    data-testid={`remove-filter-color-${color}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}

              {filters.extendedAttributes && Object.entries(filters.extendedAttributes).map(([key, value]) => {
                if (value === undefined || value === false) return null;
                return (
                  <Badge key={key} className={badgeClass} data-testid={`filter-badge-attr-${key}`} onClick={() => onFilterClick('special-features')}>
                    {key.replace(/_/g, ' ')}
                    <button
                      onClick={(e) => { e.stopPropagation(); removeExtendedAttribute(key); }}
                      className="ml-1 rounded-full hover:bg-white/20"
                      data-testid={`remove-filter-attr-${key}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
