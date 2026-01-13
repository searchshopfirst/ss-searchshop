export interface Filters {
  zipcode: string;
  distance: string;
  q?: string;
  vehicleTypes: string[];
  makes: string[];
  models: string[];
  floorplans: string[];
  homeDelivery: boolean;
  condition: string[];
  fuelType: string[];
  priceRange: [number, number];
  yearRange: [number, number];
  mileageRange: [number, number];
  lengthRange: [number, number];
  sleepingCapacity: [number, number];
  transmission?: string;
  driveTrain?: string;
  oemCertified?: boolean;
  featured?: boolean;
  exteriorColors?: string[];
  horsepower?: [number, number];
  doors?: number;
  weight?: [number, number];
  dealerId?: string;
  greatDealsOnly?: boolean;
  extendedAttributes?: Record<string, string | boolean>;
}
