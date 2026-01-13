// Vehiscore™ Configuration
// Shop types, settings, and core configuration for the vehicle recommendation system

import { Car, Truck, Bike, Ship, Snowflake, Trophy, Waves } from "lucide-react";
import type { LucideIcon } from "lucide-react";

// Valid shop types across all 7 vehicle categories
export type ShopType = 'auto' | 'atv' | 'pwc' | 'boat' | 'rv' | 'snowmobile' | 'cycle';

// Shop configuration structure
export interface ShopConfig {
  id: ShopType;
  label: string;
  description: string;
  icon: LucideIcon;
}

// All 7 shop types supported by Vehiscore
export const SHOP_CONFIGS: Record<ShopType, ShopConfig> = {
  auto: {
    id: 'auto',
    label: 'Auto',
    description: 'Cars, Trucks, SUVs',
    icon: Car,
  },
  atv: {
    id: 'atv',
    label: 'ATV',
    description: 'ATVs, UTVs, Side-by-Sides',
    icon: Trophy,
  },
  pwc: {
    id: 'pwc',
    label: 'PWC',
    description: 'Jet Skis, WaveRunners, Sea-Doos',
    icon: Waves,
  },
  boat: {
    id: 'boat',
    label: 'Boat',
    description: 'Boats, Watercraft',
    icon: Ship,
  },
  rv: {
    id: 'rv',
    label: 'RV',
    description: 'Motorhomes, Travel Trailers, Fifth Wheels',
    icon: Ship,
  },
  snowmobile: {
    id: 'snowmobile',
    label: 'Snowmobile',
    description: 'Snowmobiles',
    icon: Snowflake,
  },
  cycle: {
    id: 'cycle',
    label: 'Motorcycle',
    description: 'Motorcycles, Scooters',
    icon: Bike,
  },
};

// Shop type options for UI selection
export const SHOP_TYPE_OPTIONS = [
  { value: 'auto', label: 'Auto', icon: Car },
  { value: 'atv', label: 'ATV', icon: Trophy },
  { value: 'pwc', label: 'PWC', icon: Waves },
  { value: 'boat', label: 'Boat', icon: Ship },
  { value: 'rv', label: 'RV', icon: Ship },
  { value: 'snowmobile', label: 'Snowmobile', icon: Snowflake },
  { value: 'cycle', label: 'Motorcycle', icon: Bike },
] as const;

// Get shop configuration by type
export function getShopConfig(shopType: ShopType): ShopConfig {
  return SHOP_CONFIGS[shopType];
}

// Distance options in miles
export const DISTANCE_OPTIONS = [
  { value: 50, label: '50 miles' },
  { value: 100, label: '100 miles' },
  { value: 250, label: '250 miles' },
  { value: 500, label: '500 miles' },
  { value: 1000, label: '1000 miles' },
  { value: 999999, label: 'Nationwide' },
] as const;

// Match score color coding
export function getMatchScoreColor(score: number): string {
  if (score >= 90) return 'text-green-600 dark:text-green-400'; // Excellent
  if (score >= 75) return 'text-blue-600 dark:text-blue-400'; // Great
  if (score >= 60) return 'text-yellow-600 dark:text-yellow-400'; // Good
  return 'text-gray-600 dark:text-gray-400'; // Fair
}

export function getMatchScoreBadge(score: number): string {
  if (score >= 90) return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'; // Excellent
  if (score >= 75) return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'; // Great
  if (score >= 60) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'; // Good
  return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'; // Fair
}

export function getMatchScoreLabel(score: number): string {
  if (score >= 90) return 'Excellent Match';
  if (score >= 75) return 'Great Match';
  if (score >= 60) return 'Good Match';
  return 'Fair Match';
}

// Environment configuration
export const vehiscoreConfig = {
  // AI Analysis limits
  maxVehiclesToAnalyze: 40, // Max vehicles to send to AI for scoring
  maxResultsToShow: 20, // Max results to display in UI
  
  // API Settings
  searchshopApiBaseUrl: 'https://www.searchshop.com/api/inventory-feed',
  
  // Session expiration (7 days)
  sessionExpirationDays: 7,
  
  // Cache TTL (1 hour)
  vehicleCacheTTL: 3600,
} as const;

export type VehiscoreConfig = typeof vehiscoreConfig;
