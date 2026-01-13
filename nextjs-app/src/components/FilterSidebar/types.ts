import type { Filters } from "@/types/filters";

export interface FilterSidebarProps {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  onClose?: () => void;
  openSection?: string;
  totalCount?: number;
  isLoadingTotal?: boolean;
}

export interface FilterCounts {
  vehicleTypes: Record<string, number>;
  makes: Record<string, number>;
  models: Record<string, number>;
  floorplans: Record<string, number>;
  condition: Record<string, number>;
  fuelType: Record<string, number>;
}

export interface LocationFilterProps {
  filters: Filters;
  setFilters: (filters: Filters) => void;
}

export interface RangeFilterProps {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  isFilterEnabled: (fieldName: string) => boolean;
  getFilterLabel: (fieldName: string, fallback: string) => string;
  hasOnlyNonMotorized: boolean;
  vertical: string;
}

export interface CheckboxFilterProps {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  counts: FilterCounts;
  isFilterEnabled: (fieldName: string) => boolean;
  getFilterLabel: (fieldName: string, fallback: string) => string;
  hasOnlyNonMotorized: boolean;
  vertical: string;
  vehicleTypes: any[];
  makes: any[];
  availableModels: any[];
  availableFloorplans: any[];
  isLoadingTypes: boolean;
  isLoadingMakes: boolean;
  isLoadingModels: boolean;
  isLoadingFloorplans: boolean;
}

export const formatCount = (count: number): string => {
  return count.toLocaleString('en-US');
};

export const popularMakesByVertical: Record<string, string[]> = {
  rv: ['Forest River', 'Thor Motor Coach', 'Winnebago', 'Keystone', 'Jayco', 'Coachmen', 'Dutchmen', 'Grand Design'],
  auto: ['Ford', 'Chevrolet', 'Toyota', 'Honda', 'Ram', 'GMC', 'Jeep', 'Dodge'],
  boat: ['Sea Ray', 'Yamaha', 'Bayliner', 'Tracker', 'Lund', 'Ranger', 'Pontoon', 'Bass Pro'],
  cycle: ['Harley-Davidson', 'Honda', 'Yamaha', 'Kawasaki', 'Suzuki', 'BMW', 'Ducati', 'Indian'],
  atv: ['Polaris', 'Can-Am', 'Honda', 'Yamaha', 'Kawasaki', 'Arctic Cat', 'Suzuki', 'CFMoto'],
  snowmobile: ['Polaris', 'Ski-Doo', 'Arctic Cat', 'Yamaha']
};

export const motorizedTypeNames = ['Class A Motorhome', 'Class B Motorhome', 'Class B+ Motorhome', 'Class C Motorhome'];
