export interface SearchCriteria {
  vehicleTypes?: string[];
  makes?: string[];
  models?: string[];
  priceRange?: [number, number];
  yearRange?: [number, number];
  condition?: string[];
  q?: string;
  mileageRange?: [number, number];
  features?: string[];
}

export interface VehicleResult {
  id: string;
  title: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  advertisedPrice: string | null;
  retailPrice: string | null;
  condition: string | null;
  mileage: number | null;
  imageUrls: string[] | null;
  features: string[] | null;
  percentBelowMarket: number | null;
  dealTier: string | null;
  createdAt: Date | null;
  vehicleType: string | null;
  dealerName?: string | null;
  city?: string | null;
  state?: string | null;
  standardFeatures?: string[] | null;
  optionalFeatures?: string[] | null;
}

export interface MarketStats {
  avgPrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  totalDeals: number;
  freshInventoryCount: number;
}
