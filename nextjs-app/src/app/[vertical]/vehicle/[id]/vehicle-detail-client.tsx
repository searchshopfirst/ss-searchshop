"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { throttle } from "@/lib/throttle";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import NextImage from "next/image";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { ChevronRight as BreadcrumbSeparator, ChevronLeft, ChevronRight, MapPin, Phone, Star, Heart, Share2, Calendar, Gauge, Ruler, Fuel, Home, Bell, MessageCircle, MessageSquare, Eye, Bookmark, DollarSign, FileCheck, TrendingDown, TrendingUp, GitCompare, X, HelpCircle, Mail, Weight, Activity, ListFilter, Link2, FileText, Image, Settings, Check, Circle, Wrench, Zap, Box, Package, Shield, Award, Info, Bath, UtensilsCrossed, Gift, CircleDot, Cog, Disc3, Armchair, Droplets, Wind, Sparkles, Video, Building2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { getNavigationInfo } from "@/lib/searchContext";
import { trackVehicleView } from "@/lib/userActivity";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import VehicleCard from "@/components/VehicleCard";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { VehicleDetailSkeleton } from "@/components/Skeletons";
import { cleanDescription, normalizeModelCode } from "@/lib/textUtils";
import { filterValidImages } from "@/lib/image-utils";
import { getOptimizedImageUrl } from "@/lib/imageUtils";
import { ViewerCounter } from "@/components/ViewerCounter";
import { DealerResponseTime } from "@/components/DealerResponseTime";
import { Skeleton } from "@/components/ui/skeleton";
import { sanitizeHtml, sanitizeVideoEmbed } from "@/lib/sanitize";
import { VehicleQA } from "@/components/VehicleQA";
import { ShareVehicleModal } from "@/components/ShareVehicleModal";
import { PreQualificationModal } from "@/components/PreQualificationModal";
import { useSignupPrompt } from "@/contexts/signup-prompt-context";

const BuildMyDeal = dynamic(() => import("@/components/BuildMyDeal"), {
  ssr: false,
  loading: () => null,
});

const AppointmentBookingModal = dynamic(
  () => import("@/components/AppointmentBookingModal").then(mod => ({ default: mod.AppointmentBookingModal })),
  {
    ssr: false,
    loading: () => null,
  }
);

const ChatWidget = dynamic(
  () => import("@/components/ChatWidget").then(mod => ({ default: mod.ChatWidget })),
  {
    ssr: false,
    loading: () => null,
  }
);

const RechartsLineChart = dynamic(
  () => import("recharts").then(mod => mod.LineChart),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> }
);

const RechartsLine = dynamic(
  () => import("recharts").then(mod => mod.Line),
  { ssr: false }
);

const RechartsXAxis = dynamic(
  () => import("recharts").then(mod => mod.XAxis),
  { ssr: false }
);

const RechartsYAxis = dynamic(
  () => import("recharts").then(mod => mod.YAxis),
  { ssr: false }
);

const RechartsCartesianGrid = dynamic(
  () => import("recharts").then(mod => mod.CartesianGrid),
  { ssr: false }
);

const RechartsTooltip = dynamic(
  () => import("recharts").then(mod => mod.Tooltip),
  { ssr: false }
);

const RechartsResponsiveContainer = dynamic(
  () => import("recharts").then(mod => mod.ResponsiveContainer),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> }
);

const RecommendedAccessories = dynamic(
  () => import("@/components/RecommendedAccessories").then(mod => mod.RecommendedAccessories),
  { ssr: false, loading: () => null }
);

// Mock images - using the same as search results for now
import classAImage from '@assets/generated_images/Class_A_RV_listing_5dce9415.png';
import trailerImage from '@assets/generated_images/Travel_trailer_RV_listing_133b0a1f.png';
import bowriderImage from '@assets/boat-bowrider.webp';
import bayBoatImage from '@assets/bay-boat-flipped.png';

// Vertical-specific default placeholder images
const verticalPlaceholders: Record<string, string> = {
  rv: classAImage,
  boat: "/boat-images/cruiser.jpg",
  cycle: "/cycle-type-images/cruiser.jpg",
  atv: "/atv-images/utility.jpg",
  auto: "/auto-images/sedan.jpg",
  snowmobile: "/snowmobile-images/trail.jpg",
};

// Vehicle type images - using local images
const vehicleTypeImages: Record<string, Record<string, string>> = {
  rv: {
    "Class A Motorhome": "/rv-images/class-a.png",
    "Class B Motorhome": "/rv-images/class-b.png",
    "Class B+ Motorhome": "/rv-images/class-b-plus.png",
    "Class C Motorhome": "/rv-images/class-c.png",
    "Fifth Wheel": "/rv-images/fifth-wheel.png",
    "Travel Trailer": "/rv-images/travel-trailer.png",
    "Pop Up Camper": "/rv-images/pop-up-camper.png",
    "Park Model": "/rv-images/destination-trailer.png",
    "Teardrop Trailer": "/rv-images/teardrop-trailer.png",
    "Truck Camper": "/rv-images/truck-camper.png",
    "Toy Hauler": "/rv-images/toy-hauler.png",
    "Expandable Trailer": "/rv-images/expandable-trailer.png",
    "Destination Trailer": "/rv-images/destination-trailer.png",
  },
  boat: {
    "Bay Boat": "/boat-images/bay-boat.jpg",
    "Bowrider": "/boat-images/bowrider.jpg",
    "Bass Boat": "/boat-images/bass-boat.jpg",
    "Cruiser": "/boat-images/cruiser.jpg",
    "Cabin Cruiser": "/boat-images/cabin-cruiser.png",
    "PWC": "/boat-images/pwc.jpg",
    "Personal Watercraft": "/boat-images/pwc.jpg",
    "Ski Wakeboard": "/boat-images/ski-wakeboard.jpg",
    "Deck Boat": "/boat-images/deck-boat.jpg",
    "Pontoon": "/boat-images/pontoon.jpg",
    "Center Console": "/boat-images/center-console.jpg",
    "Cuddy Cabin": "/boat-images/cuddy-cabin.jpeg",
    "Sportfishing": "/boat-images/sportfishing.jpg",
    "Walkaround": "/boat-images/walkaround.jpg",
  },
  cycle: {
    "Cruiser": "/cycle-type-images/cruiser.jpg",
    "Sport Bike": "/cycle-type-images/sport-bike.jpg",
    "Touring": "/cycle-type-images/touring.jpg",
    "Dirt Bike": "/cycle-type-images/motocross.jpg",
    "Motocross": "/cycle-type-images/motocross.jpg",
    "Scooter": "/cycle-type-images/touring.jpg",
    "Standard": "/cycle-type-images/standard.jpg",
    "Naked Bike": "/cycle-type-images/naked-bike.jpg",
    "Cafe Racer": "/cycle-type-images/cafe-racer.jpg",
    "Adventure": "/cycle-type-images/adventure.jpg",
    "Dual Sport": "/cycle-type-images/dual-sport.jpg",
    "Trail": "/cycle-type-images/trail.jpg",
    "Electric": "/cycle-type-images/electric.jpg",
  },
  atv: {
    "Utility": "/atv-images/utility.jpg",
    "Sport": "/atv-images/sport.jpg",
    "Side by Side": "/atv-images/side-by-side.jpg",
    "UTV": "/atv-images/side-by-side.jpg",
    "Youth": "/atv-images/youth.jpg",
    "Mud": "/atv-images/mud.jpg",
    "Racing": "/atv-images/racing.jpg",
  },
  auto: {
    "Sedan": "/auto-images/sedan.jpg",
    "SUV": "/auto-images/suv.jpg",
    "Truck": "/auto-images/truck.jpg",
    "Coupe": "/auto-images/coupe.jpg",
    "Minivan": "/auto-images/minivan.jpg",
    "Van": "/auto-images/van.jpg",
    "Convertible": "/auto-images/convertible.jpg",
    "Wagon": "/auto-images/wagon.jpg",
    "Hatchback": "/auto-images/hatchback.jpg",
    "Sports Car": "/auto-images/sports-car.png",
    "Electric": "/auto-images/electric.jpg",
    "Luxury": "/auto-images/luxury.jpg",
  },
  snowmobile: {
    "Trail": "/snowmobile-images/trail.jpg",
    "Mountain": "/snowmobile-images/mountain.jpg",
    "Touring": "/snowmobile-images/touring.jpg",
    "Performance": "/snowmobile-images/performance.jpg",
    "Crossover": "/snowmobile-images/crossover.jpg",
    "Youth": "/snowmobile-images/youth.jpg",
  },
};

// Helper to get vehicle type image
const getVehicleTypeImage = (vertical: string, vehicleType: string | null | undefined): string | null => {
  if (!vehicleType) return null;
  const verticalImages = vehicleTypeImages[vertical];
  if (!verticalImages) return null;
  
  // Try exact match first
  if (verticalImages[vehicleType]) return verticalImages[vehicleType];
  
  // Try case-insensitive match
  const normalizedType = vehicleType.toLowerCase();
  for (const [key, url] of Object.entries(verticalImages)) {
    if (key.toLowerCase() === normalizedType) return url;
  }
  
  // Try partial match
  for (const [key, url] of Object.entries(verticalImages)) {
    if (normalizedType.includes(key.toLowerCase()) || key.toLowerCase().includes(normalizedType)) {
      return url;
    }
  }
  
  return null;
};

// Price history type
interface PriceHistoryEntry {
  date: string;
  price: number;
  previousPrice: number | null;
  change: number | null;
  changePercent: number | null;
  source: string;
}

type CreditTier = "poor" | "fair" | "good" | "excellent";

// Extended attribute definition structure
interface AttributeDefinition {
  name?: string;
  label?: string;
}

// Extended attribute for vehicle (used for custom fields)
interface ExtendedAttribute {
  definition?: AttributeDefinition;
  value?: string;
}

// Vehicle type for getNormalizedValue function - contains vertical and normalized field names
interface NormalizedVehicle {
  vertical: string;
  type?: string;
  make?: string;
  model?: string;
  rvTypeName?: string;
  rvMakeName?: string;
  rvModelName?: string;
  boatTypeName?: string;
  boatMakeName?: string;
  boatModelName?: string;
  autoTypeName?: string;
  autoMakeName?: string;
  autoModelName?: string;
  cycleTypeName?: string;
  cycleMakeName?: string;
  cycleModelName?: string;
  atvTypeName?: string;
  atvMakeName?: string;
  atvModelName?: string;
  snowmobileTypeName?: string;
  snowmobileMakeName?: string;
  snowmobileModelName?: string;
  [key: string]: string | undefined;
}

// Input type for parseFeatures function
type FeaturesInput = string | string[] | null | undefined;

// Similar vehicle for comparison and display
interface SimilarVehicle {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  price: number | null;
  imageUrl: string | null;
  city: string;
  state: string;
  dealerCity?: string;
  dealerState?: string;
  [key: string]: string | number | null | undefined;
}

// Helper function to escape special regex characters
const escapeRegex = (str: string): string => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Helper function to check if description is meaningful or just a title rehash
const hasRealDescription = (description: string, vehicle: { year?: number; make?: string; model?: string; floorplan?: string; condition?: string }): boolean => {
  if (!description || description.trim().length === 0) {
    return false;
  }

  // Strip HTML tags for analysis
  const plainText = description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  
  // If very short (less than 50 characters), likely just title
  if (plainText.length < 50) {
    return false;
  }

  // Create normalized versions for comparison
  const normalizedDesc = plainText.toLowerCase();
  const year = vehicle.year?.toString() || '';
  const make = vehicle.make?.toLowerCase() || '';
  const model = vehicle.model?.toLowerCase() || '';
  const floorplan = vehicle.floorplan?.toLowerCase() || '';
  const condition = vehicle.condition?.toLowerCase() || '';
  
  // Remove all the vehicle identifiers from description (escape special regex chars)
  let cleanedDesc = normalizedDesc;
  if (year) cleanedDesc = cleanedDesc.replace(new RegExp(escapeRegex(year), 'g'), '');
  if (make) cleanedDesc = cleanedDesc.replace(new RegExp(escapeRegex(make).replace(/\s+/g, '\\s+'), 'g'), '');
  if (model) cleanedDesc = cleanedDesc.replace(new RegExp(escapeRegex(model).replace(/\s+/g, '\\s+'), 'g'), '');
  if (floorplan) cleanedDesc = cleanedDesc.replace(new RegExp(escapeRegex(floorplan).replace(/\s+/g, '\\s+'), 'g'), '');
  if (condition) cleanedDesc = cleanedDesc.replace(new RegExp(escapeRegex(condition), 'g'), '');
  
  // Remove common non-meaningful words
  cleanedDesc = cleanedDesc.replace(/\b(rv|for|sale|the|a|an|and|or|in)\b/g, '');
  cleanedDesc = cleanedDesc.replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
  
  // If what's left is very short (< 30 chars), it's just a title rehash
  if (cleanedDesc.length < 30) {
    return false;
  }
  
  return true;
};

// Helper function to get normalized type/make/model value based on vehicle vertical
const getNormalizedValue = (vehicle: NormalizedVehicle, field: 'type' | 'make' | 'model'): string | null => {
  if (!vehicle || !vehicle.vertical) return null;
  
  const vertical = vehicle.vertical;
  const fieldNameMap: Record<string, string> = {
    'rv': field === 'type' ? 'rvTypeName' : field === 'make' ? 'rvMakeName' : 'rvModelName',
    'boat': field === 'type' ? 'boatTypeName' : field === 'make' ? 'boatMakeName' : 'boatModelName',
    'auto': field === 'type' ? 'autoTypeName' : field === 'make' ? 'autoMakeName' : 'autoModelName',
    'cycle': field === 'type' ? 'cycleTypeName' : field === 'make' ? 'cycleMakeName' : 'cycleModelName',
    'atv': field === 'type' ? 'atvTypeName' : field === 'make' ? 'atvMakeName' : 'atvModelName',
    'snowmobile': field === 'type' ? 'snowmobileTypeName' : field === 'make' ? 'snowmobileMakeName' : 'snowmobileModelName',
  };
  
  const normalizedFieldName = fieldNameMap[vertical];
  if (!normalizedFieldName) return null;
  
  // Return normalized value if it exists, otherwise fall back to raw value
  return vehicle[normalizedFieldName] || vehicle[field] || null;
};

// Helper function to convert technical type names to user-friendly names
const getFriendlyTypeName = (type: string | null | undefined, vertical: string = 'rv'): string => {
  // Vertical-specific default names
  const defaults: Record<string, string> = {
    'rv': 'RVs',
    'boat': 'Boats',
    'cycle': 'Motorcycles',
    'atv': 'ATVs',
    'auto': 'Vehicles',
    'snowmobile': 'Snowmobiles'
  };
  
  if (!type) {
    // Return vertical-specific default
    return defaults[vertical] || 'Vehicles';
  }
  
  // Handle "Other" type - return vertical-specific default instead
  if (type.toLowerCase() === 'other') {
    return defaults[vertical] || 'Vehicles';
  }
  
  // RV-specific type mapping
  const rvTypeMap: { [key: string]: string } = {
    'Motor Home Class A': 'Class A RVs',
    'Motor Home Class B': 'Class B RVs',
    'Motor Home Class C': 'Class C RVs',
    'Travel Trailer': 'Travel Trailers',
    'Fifth Wheel': 'Fifth Wheels',
    'Toy Hauler': 'Toy Haulers',
    'Pop-Up Camper': 'Pop-Up Campers',
    'Truck Camper': 'Truck Campers',
    'Destination Trailer': 'Destination Trailers',
    'Expandable Trailer': 'Expandable Trailers',
    'Folding Trailer': 'Folding Trailers',
    'Hybrid': 'Hybrid RVs',
    'Park Model': 'Park Models',
    'Teardrop Trailer': 'Teardrop Trailers',
  };
  
  // For RV vertical, use the specific mapping
  if (vertical === 'rv' && rvTypeMap[type]) {
    return rvTypeMap[type];
  }
  
  // For other verticals, return the type as-is (can be enhanced later)
  return type;
};

// Vertical-specific types for accordion sections
const verticalTypes: Record<string, Array<{ type: string; label: string }>> = {
  rv: [
    { type: 'class-a', label: 'Class A Motorhomes' },
    { type: 'class-b', label: 'Class B Camper Vans' },
    { type: 'class-c', label: 'Class C Motorhomes' },
    { type: 'travel-trailer', label: 'Travel Trailers' },
    { type: 'fifth-wheel', label: 'Fifth Wheels' },
    { type: 'toy-hauler', label: 'Toy Haulers' },
    { type: 'pop-up-camper', label: 'Pop-Up Campers' },
    { type: 'truck-camper', label: 'Truck Campers' },
    { type: 'teardrop', label: 'Teardrop Trailers' },
    { type: 'hybrid', label: 'Hybrid Trailers' },
    { type: 'destination-trailer', label: 'Destination Trailers' },
    { type: 'park-model', label: 'Park Models' },
  ],
  auto: [
    { type: 'sedan', label: 'Sedans' },
    { type: 'suv', label: 'SUVs' },
    { type: 'truck', label: 'Trucks' },
    { type: 'coupe', label: 'Coupes' },
    { type: 'convertible', label: 'Convertibles' },
    { type: 'hatchback', label: 'Hatchbacks' },
    { type: 'wagon', label: 'Wagons' },
    { type: 'van', label: 'Vans' },
    { type: 'minivan', label: 'Minivans' },
    { type: 'crossover', label: 'Crossovers' },
    { type: 'sports-car', label: 'Sports Cars' },
    { type: 'electric', label: 'Electric Vehicles' },
  ],
  boat: [
    { type: 'bowrider', label: 'Bowriders' },
    { type: 'pontoon', label: 'Pontoon Boats' },
    { type: 'center-console', label: 'Center Consoles' },
    { type: 'bass-boat', label: 'Bass Boats' },
    { type: 'cruiser', label: 'Cruisers' },
    { type: 'personal-watercraft', label: 'PWC' },
    { type: 'ski-wakeboard', label: 'Ski & Wakeboard Boats' },
    { type: 'deck-boat', label: 'Deck Boats' },
    { type: 'fishing-boat', label: 'Fishing Boats' },
    { type: 'sailboat', label: 'Sailboats' },
    { type: 'yacht', label: 'Yachts' },
  ],
  cycle: [
    { type: 'cruiser', label: 'Cruisers' },
    { type: 'sport-bike', label: 'Sport Bikes' },
    { type: 'touring', label: 'Touring' },
    { type: 'standard', label: 'Standard' },
    { type: 'dual-sport', label: 'Dual Sport' },
    { type: 'dirt-bike', label: 'Dirt Bikes' },
    { type: 'scooter', label: 'Scooters' },
    { type: 'adventure', label: 'Adventure' },
    { type: 'naked-bike', label: 'Naked Bikes' },
    { type: 'electric', label: 'Electric' },
    { type: 'chopper', label: 'Choppers' },
    { type: 'motocross', label: 'Motocross' },
  ],
  atv: [
    { type: 'sport', label: 'Sport ATVs' },
    { type: 'utility', label: 'Utility ATVs' },
    { type: 'sport-utility', label: 'Sport-Utility ATVs' },
    { type: 'youth', label: 'Youth ATVs' },
    { type: 'side-by-side', label: 'Side-by-Sides' },
    { type: 'utv', label: 'UTVs' },
    { type: 'recreational', label: 'Recreational' },
    { type: 'mud-trail', label: 'Mud/Trail' },
    { type: 'racing', label: 'Racing ATVs' },
  ],
  snowmobile: [
    { type: 'trail', label: 'Trail Snowmobiles' },
    { type: 'mountain', label: 'Mountain Snowmobiles' },
    { type: 'touring', label: 'Touring Snowmobiles' },
    { type: 'crossover', label: 'Crossover Snowmobiles' },
    { type: 'performance', label: 'Performance Snowmobiles' },
    { type: 'utility', label: 'Utility Snowmobiles' },
    { type: 'youth', label: 'Youth Snowmobiles' },
    { type: 'sport', label: 'Sport Snowmobiles' },
  ],
};

// Vertical-specific makes for accordion sections
const verticalMakes: Record<string, string[]> = {
  rv: [
    'Airstream', 'Coachmen', 'Entegra', 'Fleetwood', 'Forest River',
    'Grand Design', 'Heartland', 'Jayco', 'Keystone', 'Monaco',
    'Newmar', 'Northwood', 'Outdoors RV', 'Palomino', 'Prevost',
    'Thor', 'Tiffin', 'Venture RV', 'Winnebago', 'TAXA Outdoors',
    'Brinkley', 'Alliance RV', 'Cruiser RV', 'East to West'
  ],
  auto: [
    'Toyota', 'Honda', 'Ford', 'Chevrolet', 'BMW', 'Mercedes-Benz',
    'Audi', 'Lexus', 'Tesla', 'Nissan', 'Hyundai', 'Kia',
    'Mazda', 'Subaru', 'Volkswagen', 'Jeep', 'Ram', 'GMC',
    'Porsche', 'Volvo', 'Acura', 'Infiniti', 'Cadillac', 'Lincoln'
  ],
  boat: [
    'Sea Ray', 'Bayliner', 'Boston Whaler', 'Grady-White', 'Yamaha',
    'Chaparral', 'Tracker', 'Ranger', 'Malibu', 'Mastercraft',
    'Bennington', 'Harris', 'Tahoe', 'Lund', 'Crestliner',
    'Nautique', 'Cobalt', 'Regal', 'Four Winns', 'Sea-Doo',
    'Kawasaki', 'Brunswick', 'Wellcraft', 'Robalo'
  ],
  cycle: [
    'Harley-Davidson', 'Honda', 'Yamaha', 'Kawasaki', 'Suzuki',
    'BMW', 'Ducati', 'Triumph', 'Indian', 'KTM',
    'Aprilia', 'Husqvarna', 'Royal Enfield', 'Moto Guzzi', 'MV Agusta',
    'Can-Am', 'Zero', 'Vespa', 'Piaggio', 'CFMoto',
    'Beta', 'GasGas', 'Benelli', 'Norton'
  ],
  atv: [
    'Polaris', 'Can-Am', 'Honda', 'Yamaha', 'Kawasaki',
    'Arctic Cat', 'Suzuki', 'CFMoto', 'Textron', 'Segway',
    'John Deere', 'Kubota', 'Tracker', 'KYMCO', 'Hisun',
    'Linhai', 'TaoTao', 'Massimo', 'Intimidator', 'Argo'
  ],
  snowmobile: [
    'Ski-Doo', 'Polaris', 'Arctic Cat', 'Yamaha', 'Lynx',
    'Taiga', 'Alpina', 'BRP', 'Bombardier'
  ],
};

// Vertical display names
const verticalDisplayNames: Record<string, string> = {
  rv: 'RV',
  auto: 'Auto',
  boat: 'Boat',
  cycle: 'Motorcycle',
  atv: 'ATV',
  snowmobile: 'Snowmobile',
};

// Vertical plural names for labels
const verticalPluralNames: Record<string, string> = {
  rv: 'RVs',
  auto: 'Vehicles',
  boat: 'Boats',
  cycle: 'Motorcycles',
  atv: 'ATVs',
  snowmobile: 'Snowmobiles',
};

// Helper functions for compare list - safe for SSR
const getCompareList = (): string[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem('compareVehicles');
  return stored ? JSON.parse(stored) : [];
};

const saveCompareList = (list: string[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('compareVehicles', JSON.stringify(list));
};

// Helper functions for engagement tracking - safe for SSR
const ENGAGEMENT_KEY = 'vehicle-view-count';
const ENGAGEMENT_THRESHOLD = 5;

const getEngagementCount = (): number => {
  if (typeof window === 'undefined') return 0;
  const stored = sessionStorage.getItem(ENGAGEMENT_KEY);
  return stored ? parseInt(stored, 10) : 0;
};

const incrementEngagementCount = (): number => {
  if (typeof window === 'undefined') return 0;
  const current = getEngagementCount();
  const newCount = current + 1;
  sessionStorage.setItem(ENGAGEMENT_KEY, newCount.toString());
  return newCount;
};

export default function VehicleDetail() {
  // Get route params from Next.js
  const routeParams = useParams() as { vertical?: string; id?: string };
  const router = useRouter();
  const { user } = useUser();
  const { openSignupPrompt, isOpen: isSignupPromptOpen } = useSignupPrompt();
  
  // Get vertical and vehicle ID from route params
  const routeVertical = routeParams?.vertical || 'rv';
  const initialVehicleId = routeParams?.id || "";
  
  // Local state for current vehicle ID - allows navigation without full page reload
  const [currentVehicleId, setCurrentVehicleId] = useState(initialVehicleId);
  
  // Sync currentVehicleId when route params change (e.g., direct URL navigation)
  useEffect(() => {
    if (initialVehicleId && initialVehicleId !== currentVehicleId) {
      setCurrentVehicleId(initialVehicleId);
    }
  }, [initialVehicleId]);
  
  // Handle browser back/forward navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      // Extract vehicle ID from current URL
      const pathParts = window.location.pathname.split('/');
      const vehicleIndex = pathParts.indexOf('vehicle');
      if (vehicleIndex !== -1 && pathParts[vehicleIndex + 1]) {
        const newId = pathParts[vehicleIndex + 1];
        if (newId !== currentVehicleId) {
          setCurrentVehicleId(newId);
          setCurrentImageIndex(0);
        }
      }
    };
    
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentVehicleId]);
  
  // Use currentVehicleId for data fetching
  const vehicleId = currentVehicleId;
  
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImageIndex, setLightboxImageIndex] = useState(0);
  const [lightboxFormOpen, setLightboxFormOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  
  // Helper functions for saved vehicles (localStorage) - safe for SSR
  const getSavedVehiclesList = (): string[] => {
    if (typeof window === 'undefined') return [];
    const stored = localStorage.getItem('savedVehicles');
    return stored ? JSON.parse(stored) : [];
  };

  const saveSavedVehiclesList = (list: string[]) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('savedVehicles', JSON.stringify(list));
  };
  
  // Load saved state on mount
  useEffect(() => {
    const savedList = getSavedVehiclesList();
    setIsSaved(savedList.includes(vehicleId));
  }, [vehicleId]);
  
  // Handler for save/unsave
  const handleSaveToggle = () => {
    const savedList = getSavedVehiclesList();
    const isCurrentlySaved = savedList.includes(vehicleId);
    
    if (isCurrentlySaved) {
      // Remove from saved
      const updated = savedList.filter(id => id !== vehicleId);
      saveSavedVehiclesList(updated);
      setIsSaved(false);
      toast({
        title: "Removed from saved vehicles",
        description: "This vehicle has been removed from your saved list.",
      });
    } else {
      // Add to saved
      const updated = [...savedList, vehicleId];
      saveSavedVehiclesList(updated);
      setIsSaved(true);
      toast({
        title: "Vehicle saved!",
        description: "This vehicle has been added to your saved list.",
      });
    }
  };
  const [downPayment, setDownPayment] = useState(20);
  const [loanTerm, setLoanTerm] = useState("180");
  const [interestRate, setInterestRate] = useState(6.5);
  const [creditTier, setCreditTier] = useState<CreditTier>("good");
  const [alertDialogOpen, setAlertDialogOpen] = useState(false);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  const [showAllSimilar, setShowAllSimilar] = useState(false);
  const [marketInsightsOpen, setMarketInsightsOpen] = useState(false);
  const [buildMyDealOpen, setBuildMyDealOpen] = useState(false);
  const [descriptionModalOpen, setDescriptionModalOpen] = useState(false);
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const [preQualifyOpen, setPreQualifyOpen] = useState(false);
  const similarVehiclesRef = useRef<HTMLDivElement | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [viewAllFeaturesOpen, setViewAllFeaturesOpen] = useState(false);
  const [viewAllStandardOpen, setViewAllStandardOpen] = useState(false);
  const [viewAllOptionalOpen, setViewAllOptionalOpen] = useState(false);

  // Request Info form state
  const [requestInfoDialogOpen, setRequestInfoDialogOpen] = useState(false);
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");

  // Set body background
  useEffect(() => {
    document.body.style.background = '#FAFAFA';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Load compare list on mount
  useEffect(() => {
    setCompareList(getCompareList());
  }, []);

  // Listen for storage changes from other tabs/pages
  useEffect(() => {
    const handleStorageChange = () => {
      setCompareList(getCompareList());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Reset showAllSimilar when navigating to a different vehicle
  useEffect(() => {
    setShowAllSimilar(false);
    setLoadingTimeout(false); // Reset timeout state on vehicle change
    window.scrollTo(0, 0); // Scroll to top when vehicle changes
  }, [vehicleId]);

  // Throttled scroll handler for sticky header
  const throttledHandleScroll = useMemo(
    () => throttle(() => {
      if (window.scrollY > 400) {
        setShowStickyHeader(true);
      } else {
        setShowStickyHeader(false);
      }
    }, 100),
    []
  );

  useEffect(() => {
    window.addEventListener('scroll', throttledHandleScroll, { passive: true });
    return () => window.removeEventListener('scroll', throttledHandleScroll);
  }, [throttledHandleScroll]);

  // Credit tier to interest rate mapping
  const creditRates = {
    poor: 11.0,
    fair: 9.0,
    good: 6.5,
    excellent: 4.5,
  };

  const handleCreditTierChange = (tier: CreditTier) => {
    setCreditTier(tier);
    setInterestRate(creditRates[tier]);
  };

  const handlePreviousVehicle = () => {
    if (!navigationInfo?.previousId) return;
    
    // Update URL without full page reload (preserves ad zones and footer)
    const newUrl = `/${routeVertical}/vehicle/${navigationInfo.previousId}`;
    window.history.pushState({ vehicleId: navigationInfo.previousId }, '', newUrl);
    setCurrentVehicleId(navigationInfo.previousId);
    setCurrentImageIndex(0); // Reset image carousel
    window.scrollTo(0, 0); // Scroll to top
  };

  const handleNextVehicle = () => {
    if (!navigationInfo?.nextId) return;
    
    // Update URL without full page reload (preserves ad zones and footer)
    const newUrl = `/${routeVertical}/vehicle/${navigationInfo.nextId}`;
    window.history.pushState({ vehicleId: navigationInfo.nextId }, '', newUrl);
    setCurrentVehicleId(navigationInfo.nextId);
    setCurrentImageIndex(0); // Reset image carousel
    window.scrollTo(0, 0); // Scroll to top
  };


  const openLightbox = (index: number) => {
    setLightboxImageIndex(index);
    setLightboxOpen(true);
  };

  const nextLightboxImage = () => {
    if (images && images.length > 0) {
      setLightboxImageIndex((prev) => (prev + 1) % images.length);
    }
  };

  const prevLightboxImage = () => {
    if (images && images.length > 0) {
      setLightboxImageIndex((prev) => (prev - 1 + images.length) % images.length);
    }
  };

  // Touch swipe support for lightbox (state declarations)
  const [lightboxTouchStart, setLightboxTouchStart] = useState<number | null>(null);
  const [lightboxTouchEnd, setLightboxTouchEnd] = useState<number | null>(null);
  const lightboxMinSwipeDistance = 50;

  // Keyboard navigation for lightbox (must be here with other hooks, before conditional returns)
  useEffect(() => {
    if (!lightboxOpen) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          prevLightboxImage();
          break;
        case 'ArrowRight':
          e.preventDefault();
          nextLightboxImage();
          break;
        case 'Escape':
          e.preventDefault();
          setLightboxOpen(false);
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  const handleLightboxTouchStart = (e: React.TouchEvent) => {
    setLightboxTouchEnd(null);
    setLightboxTouchStart(e.targetTouches[0].clientX);
  };

  const handleLightboxTouchMove = (e: React.TouchEvent) => {
    setLightboxTouchEnd(e.targetTouches[0].clientX);
  };

  const handleLightboxTouchEnd = () => {
    if (!lightboxTouchStart || !lightboxTouchEnd) return;
    
    const distance = lightboxTouchStart - lightboxTouchEnd;
    const isLeftSwipe = distance > lightboxMinSwipeDistance;
    const isRightSwipe = distance < -lightboxMinSwipeDistance;
    
    if (isLeftSwipe) {
      nextLightboxImage();
    } else if (isRightSwipe) {
      prevLightboxImage();
    }
    
    setLightboxTouchStart(null);
    setLightboxTouchEnd(null);
  };

  // Fetch all vehicle data in a single consolidated call for performance
  const { data: fullData, isLoading, error, fetchStatus } = useQuery<{
    vehicle: any;
    marketComparison?: {
      marketMedianPrice: number;
      similarCount: number;
      savingsAmount: number;
      percentBelowMarket: number;
      dealTier: 'exceptional' | 'great' | 'good' | null;
    } | null;
    priceHistory: {
      priceHistory: PriceHistoryEntry[];
      currentPrice: number | null;
      retailPrice: number | null;
    };
    similarVehicles: Array<{
      id: string;
      title: string;
      year: number;
      make: string;
      model: string;
      price: number | null;
      imageUrl: string | null;
      city: string;
      state: string;
    }>;
    fieldVisibility: Array<{
      id: string;
      fieldName: string;
      displayLabel: string;
      fieldCategory: string;
      fieldOrder: number;
      isCoreField: boolean;
      isCustomField: boolean;
    }>;
  }>({
    queryKey: ["/api/vehicles", vehicleId, "full"],
    enabled: !!vehicleId,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 2,
    retryDelay: 500,
  });
  
  // Extract data from consolidated response
  const data = fullData ? { 
    vehicle: fullData.vehicle, 
    extendedAttributes: [] as Array<{ definition?: { name?: string; label?: string }; value?: string }>,
    marketComparison: fullData.marketComparison 
  } : undefined;
  
  // Log error details if present (only in development)
  if (error && process.env.NODE_ENV === 'development') {
    console.error("Query error details:", error);
  }

  // Loading timeout - if loading takes more than 20 seconds, show error
  useEffect(() => {
    if (isLoading && !loadingTimeout) {
      const timer = setTimeout(() => {
        if (isLoading) {
          setLoadingTimeout(true);
        }
      }, 20000); // 20 second timeout
      return () => clearTimeout(timer);
    }
    // Reset timeout when loading completes
    if (!isLoading && loadingTimeout) {
      setLoadingTimeout(false);
    }
  }, [isLoading, loadingTimeout]);

  // Track vehicle view for user activity
  useEffect(() => {
    if (data?.vehicle && vehicleId) {
      const vehicle = data.vehicle;
      // Track locally for anonymous users
      trackVehicleView({
        id: vehicleId,
        year: vehicle.year,
        make: vehicle.make,
        model: vehicle.model,
        price: vehicle.price?.toString() || "0",
        imageUrl: vehicle.imageUrl || "",
      });
      
      // Track on server if authenticated
      apiRequest("POST", "/api/user-activity/track-view", {
        vehicleId: vehicleId,
      }).catch(err => console.error("Failed to track view:", err));
      
      // Track engagement for anonymous users - show signup prompt after 5+ views
      if (!user) {
        const viewCount = incrementEngagementCount();
        if (viewCount === ENGAGEMENT_THRESHOLD) {
          setTimeout(() => {
            openSignupPrompt('engagement');
          }, 2000);
        }
      }
    }
  }, [data?.vehicle, vehicleId, user, openSignupPrompt]);

  // Get navigation info from search context (sessionStorage)
  // This is much more efficient than fetching 10,000 vehicles
  const navigationInfo = vehicleId ? getNavigationInfo(vehicleId) : null;

  // Use dealer data from consolidated response
  const dealerData = fullData?.vehicle?.dealer ? { dealer: fullData.vehicle.dealer } : undefined;

  // Use similar vehicles from consolidated response
  const similarVehiclesData = fullData?.similarVehicles 
    ? { vehicles: fullData.similarVehicles.map(v => ({
        ...v,
        dealerCity: v.city,
        dealerState: v.state,
      })) } 
    : undefined;

  // Use price history from consolidated response
  const priceHistoryData = fullData?.priceHistory;
  const priceHistory = priceHistoryData?.priceHistory || [];

  // Use field visibility from consolidated response
  const fieldVisibilityData = fullData?.fieldVisibility 
    ? { fields: fullData.fieldVisibility }
    : undefined;

  // Fetch detailed market insights only when modal opens (lazy load)
  const { data: marketInsightsData, isLoading: marketInsightsLoading } = useQuery<{
    vehicle: {
      id: string;
      title: string;
      year: number;
      price: number;
      type: string;
      condition: string;
    };
    marketStats: {
      medianPrice: number;
      minPrice: number;
      maxPrice: number;
      similarCount: number;
      savingsAmount: number;
      percentBelowMarket: number;
    };
    similarVehicles: Array<{
      id: string;
      title: string;
      year: number;
      make: string;
      model: string;
      floorplan: string | null;
      price: number;
      priceDiff: number;
      imageUrl: string | null;
    }>;
  }>({
    queryKey: ["/api/vehicles", vehicleId, "market-insights"],
    enabled: marketInsightsOpen && !!vehicleId,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Fetch filter counts for browse sections (types, makes, states)
  const { data: filterCountsData } = useQuery<{
    vehicleTypes: Record<string, number>;
    makes: Record<string, number>;
    states: Record<string, number>;
  }>({
    queryKey: ["/api/filter-counts", { vertical: routeParams.vertical || 'rv' }],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
  
  const { toast } = useToast();

  // Track viewing history
  const trackViewMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      return await apiRequest("POST", "/api/account/viewing-history", { vehicleId });
    },
  });

  // Submit contact form mutation
  const contactMutation = useMutation({
    mutationFn: async (formData: { name: string; email: string; phone: string; message: string }) => {
      return await apiRequest("POST", "/api/leads", {
        ...formData,
        vehicleId: vehicleId,
        dealerId: data?.vehicle?.dealerId || null,
        leadType: "request_info",
      });
    },
    onSuccess: () => {
      // Close dialogs/forms
      setRequestInfoDialogOpen(false);
      setLightboxFormOpen(false);
      // Reset form
      setContactName("");
      setContactEmail("");
      setContactPhone("");
      setContactMessage("");
      // Show success toast (if available)
      // toast({ title: "Request Sent!", description: "The dealer will contact you soon." });
      alert("Request sent! The dealer will contact you soon.");
    },
    onError: (error) => {
      console.error("Contact form error:", error);
      alert("Failed to send request. Please try again.");
    },
  });

  // Handle contact form submission
  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    contactMutation.mutate({
      name: contactName,
      email: contactEmail,
      phone: contactPhone,
      message: contactMessage,
    });
  };

  // Track view when vehicle is loaded (for authenticated users)
  useEffect(() => {
    if (data?.vehicle && user && vehicleId) {
      // Track the view after a short delay to avoid tracking quick bounces
      const timer = setTimeout(() => {
        trackViewMutation.mutate(vehicleId);
      }, 2000); // 2 second delay
      
      return () => clearTimeout(timer);
    }
  }, [data?.vehicle, user, vehicleId]);

  // Set default message when vehicle data loads
  useEffect(() => {
    if (data?.vehicle && !contactMessage) {
      setContactMessage(`I'm interested in this ${data.vehicle.year} ${data.vehicle.make} ${data.vehicle.model}. Please contact me with more information.`);
    }
  }, [data?.vehicle]);

  // Preload adjacent images for instant navigation (must be before early returns)
  useEffect(() => {
    if (!data?.vehicle?.imageUrls || data.vehicle.imageUrls.length <= 1) return;
    
    const images = data.vehicle.imageUrls;
    const indicesToPreload = [
      (currentImageIndex + 1) % images.length,
      (currentImageIndex + 2) % images.length,
      (currentImageIndex - 1 + images.length) % images.length,
    ];
    
    indicesToPreload.forEach((idx) => {
      const img = new window.Image();
      img.src = getOptimizedImageUrl(images[idx], 'full');
    });
  }, [currentImageIndex, data?.vehicle?.imageUrls]);

  // Loading and error states
  if (isLoading && !loadingTimeout) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-6">
          <VehicleDetailSkeleton />
        </div>
      </main>
    );
  }

  // Loading timeout - offer retry
  if (loadingTimeout && isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="text-lg">Loading is taking longer than expected...</div>
        <div className="text-sm text-muted-foreground mb-4">The vehicle information may be temporarily unavailable.</div>
        <div className="flex gap-3">
          <Button onClick={() => window.location.reload()}>
            Retry
          </Button>
          <Button variant="outline" onClick={() => window.history.back()}>
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  if (error || !data?.vehicle) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-16">
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle>Vehicle Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              This vehicle is no longer available. It may have been sold or removed from our inventory.
            </p>
            <div className="flex gap-3">
              <Button onClick={() => router.back()} variant="outline">
                Go Back
              </Button>
              <Button onClick={() => router.push("/")}>
                Browse Vehicles
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const vehicleData = data.vehicle;
  const vertical = vehicleData.vertical || 'rv';
  
  // Get vertical-specific placeholder image for fallback (only used when actual images fail to load)
  const fallbackImage = verticalPlaceholders[vertical] || classAImage;
  
  // Get plural vertical name
  const getVerticalPluralName = (vert: string) => {
    const pluralNames: Record<string, string> = {
      'rv': 'RVs',
      'boat': 'Boats',
      'pwc': 'PWCs',
      'cycle': 'Motorcycles',
      'atv': 'ATVs',
      'auto': 'Vehicles',
      'snowmobile': 'Snowmobiles'
    };
    return pluralNames[vert] || 'Vehicles';
  };
  
  // Scroll to similar vehicles section with offset for sticky header
  const scrollToSimilarVehicles = () => {
    if (similarVehiclesRef.current) {
      const headerOffset = 150; // Account for sticky header height
      const elementPosition = similarVehiclesRef.current.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
      
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };
  
  // Check if vehicle has a motorized powerplant (engine/motor)
  // For RVs: only motorhomes are motorized (not travel trailers, fifth wheels, etc.)
  // For other verticals: all vehicles typically have engines
  const isMotorized = (type: string | null, vehicleVertical: string = 'rv'): boolean => {
    // For non-RV verticals, vehicles are typically motorized
    if (vehicleVertical !== 'rv') {
      return true; // Boats, cycles, ATVs, autos, snowmobiles all have engines
    }
    
    // RV-specific logic: only motorhomes have engines
    if (!type) return false;
    const lowerType = type.toLowerCase();
    return lowerType.includes('motor home') || 
           lowerType.includes('motorhome') ||
           lowerType === 'class a' || 
           lowerType === 'class b' || 
           lowerType === 'class c' ||
           lowerType === 'a' || 
           lowerType === 'c';
  };

  // Backward compatibility wrapper
  const isMotorHome = (type: string | null): boolean => {
    return isMotorized(type, vertical);
  };

  // Use all extended attributes - Field Visibility system controls what's shown
  const extendedAttributes = data.extendedAttributes || [];
  
  const dealer = dealerData?.dealer;

  // Helper function to parse features - handles both array and string formats with tilde/comma delimiters
  const parseFeatures = (data: FeaturesInput): string[] => {
    if (!data) return [];
    
    let items: string[] = [];
    
    if (Array.isArray(data)) {
      // If it's already an array, each element might still contain tilde-separated features
      // So we need to split each array element
      items = data.flatMap((item: string) => {
        if (!item) return [];
        // Split each array element on tildes or commas
        const delimiter = item.includes('~') ? '~' : ',';
        return item.split(delimiter).map((f: string) => f.trim());
      });
    } else {
      // If it's a string, split on tildes or commas
      const delimiter = (data as string).includes('~') ? '~' : ',';
      items = (data as string).split(delimiter).map((f: string) => f.trim());
    }
    
    // Filter out empty strings and malformed JSON fragments
    return items.filter((f: string) => {
      if (!f || f.length === 0) return false;
      
      // Filter out partial/malformed JSON specification fragments
      // These are split JSON entries that can't be properly parsed
      const lowerF = f.toLowerCase();
      
      // Skip entries that are clearly JSON field names/structure
      if (f.startsWith('"specification-') || f.startsWith('{"specification-')) return false;
      if (f.endsWith('"}') && !f.includes(':')) return false; // Orphaned closing brace
      if (lowerF.includes('specification-value') && !f.startsWith('{')) return false; // Partial JSON
      if (lowerF.includes('specification-name') && !f.startsWith('{')) return false;
      
      // Skip entries that are just continuation of split JSON
      if (/^[A-Za-z0-9\s\-]+"\}?$/.test(f) && f.length < 50) return false;
      
      return true;
    });
  };

  // Parse features and image URLs - filter out empty strings
  const features = parseFeatures(vehicleData.features);
  const standardFeatures = parseFeatures(vehicleData.standardFeatures);
  const optionalFeatures = parseFeatures(vehicleData.optionalFeatures);
  
  const rawImageUrls = vehicleData.imageUrls && Array.isArray(vehicleData.imageUrls) && vehicleData.imageUrls.length > 0
    ? vehicleData.imageUrls 
    : (typeof vehicleData.imageUrls === 'string' && vehicleData.imageUrls.trim() 
        ? vehicleData.imageUrls.split(',').map((url: string) => url.trim()) 
        : []);
  
  // Filter out placeholder images - API already provides correct order from dealer feed
  const sortedImageUrls = filterValidImages(rawImageUrls);
  
  // Ensure imageUrls is always an array with at least one element
  const safeImageUrls = (sortedImageUrls && sortedImageUrls.length > 0) ? sortedImageUrls : [fallbackImage];

  // Calculate days available
  const daysAvailable = vehicleData.inventorySince 
    ? Math.floor((Date.now() - new Date(vehicleData.inventorySince).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // Helper to get length in feet - prioritize feet field, fallback to inches converted to feet
  const getLengthInFeet = () => {
    // First, check if vehicleData.length (feet) exists
    if (vehicleData.length) {
      return vehicleData.length;
    }
    
    // If not, look for length_inches extended attribute and convert to feet
    const lengthInchesAttr = extendedAttributes.find(
      (attr: ExtendedAttribute) => attr.definition?.name === 'length_inches'
    );
    
    if (lengthInchesAttr && lengthInchesAttr.value) {
      const inches = parseFloat(lengthInchesAttr.value);
      if (!isNaN(inches)) {
        // Convert inches to feet and round to 1 decimal place
        return Math.round((inches / 12) * 10) / 10;
      }
    }
    
    return null;
  };

  // Create vehicle object with fallbacks for display
  // Pricing Logic: Collect all available prices
  const allPrices = [
    vehicleData.price,
    vehicleData.msrp,
    vehicleData.stickerPrice,
    vehicleData.retailPrice,
    vehicleData.advertisedPrice
  ].filter(p => p && p > 0); // Only include prices that exist and are greater than 0

  // Determine display price and strikethrough price based on count
  let displayPrice = 0;
  let strikethroughPrice = null;

  if (allPrices.length === 0) {
    // No prices available - will show "Call for Price"
    displayPrice = 0;
  } else if (allPrices.length === 1) {
    // One price - show that price
    displayPrice = allPrices[0];
  } else {
    // Two or more prices - show lowest as display, highest as strikethrough
    displayPrice = Math.min(...allPrices);
    strikethroughPrice = Math.max(...allPrices);
  }

  // Construct title with floorplan - always append floorplan if it exists
  const baseTitle = vehicleData.title || `${vehicleData.year} ${vehicleData.make} ${vehicleData.model}`;
  const titleWithFloorplan = vehicleData.floorplan && !baseTitle.toUpperCase().includes(vehicleData.floorplan.toUpperCase())
    ? `${baseTitle} ${vehicleData.floorplan.toUpperCase()}`
    : baseTitle;

  // Centralized text cleanup function for all field values
  const cleanupText = (text: string): string => {
    // Detect and parse JSON-formatted specification data
    // Pattern: {"specification-name":"Name" or "specification-value":"Value"}
    // Also handles escaped quotes and partial JSON: "specification-value":"..."
    if (text.includes('specification-name') || text.includes('specification-value')) {
      // Handle the common case where the string is just the value part without the name
      // Pattern: "specification-value":"actual value here"}
      if (text.startsWith('"specification-value"') || text.startsWith('"specification-name"')) {
        const cleanedMatch = text.match(/^"specification-(?:value|name)"\s*:\s*"([^"]+)"/);
        if (cleanedMatch) {
          const value = cleanedMatch[1]
            .replace(/<[^>]*>/g, '') // Remove HTML tags
            .replace(/\s+/g, ' ') // Normalize whitespace
            .trim();
          return value;
        }
      }
      try {
        // First, try to parse the whole string as JSON (handling escaped quotes)
        let jsonString = text;
        
        // If the string starts with { and contains escaped quotes, try to parse it
        if (jsonString.trim().startsWith('{')) {
          const parsed = JSON.parse(jsonString);
          
          if (parsed['specification-name'] && parsed['specification-value']) {
            // Both name and value - format as "Name: Value"
            const value = parsed['specification-value']
              .replace(/<[^>]*>/g, '') // Remove HTML tags
              .replace(/\s+/g, ' ') // Normalize whitespace
              .trim();
            return `${parsed['specification-name']}: ${value}`;
          } else if (parsed['specification-name']) {
            return parsed['specification-name'];
          } else if (parsed['specification-value']) {
            const value = parsed['specification-value']
              .replace(/<[^>]*>/g, '') // Remove HTML tags
              .replace(/\s+/g, ' ') // Normalize whitespace
              .trim();
            return value;
          }
        }
      } catch (e) {
        // If JSON parsing fails, try to extract values using regex (handles both escaped and non-escaped)
        // Handle specification-name
        const nameMatch = text.match(/specification-name["\s:]*["']([^"']+)/);
        
        // Handle specification-value - match everything between the quotes/braces
        // Use [\s\S] instead of . with /s flag for ES5 compatibility
        let valueMatch = text.match(/specification-value["\s:]*["']([^"'}]+)/);
        
        // If simple match failed, try to capture longer value with potential HTML
        if (!valueMatch) {
          valueMatch = text.match(/specification-value["\s:]*["']([\s\S]+?)["'}]/);
        }
        
        if (nameMatch && valueMatch) {
          // Both name and value - format as "Name: Value"
          const value = valueMatch[1]
            .replace(/<[^>]*>/g, '') // Remove HTML tags
            .replace(/\\"/g, '"') // Un-escape quotes
            .replace(/\s+/g, ' ') // Normalize whitespace
            .trim();
          return `${nameMatch[1]}: ${value}`;
        } else if (nameMatch) {
          return nameMatch[1];
        } else if (valueMatch) {
          const value = valueMatch[1]
            .replace(/<[^>]*>/g, '') // Remove HTML tags
            .replace(/\\"/g, '"') // Un-escape quotes
            .replace(/\s+/g, ' ') // Normalize whitespace
            .trim();
          return value;
        }
      }
    }
    
    let cleaned = text
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/^[•\-\*]\s*/, '') // Remove leading bullets
      .replace(/&nbsp;/g, ' ') // Replace nbsp
      .replace(/&amp;/g, '&') // Decode &
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
    
    // Remove category prefixes like "Exterior@", "Interior@", etc.
    if (cleaned.includes('@')) {
      const parts = cleaned.split('@');
      if (parts.length === 2) {
        // Simple case: "Category@Value"
        cleaned = parts[1].trim();
      } else if (parts.length > 2) {
        // Multiple @ symbols, take everything after the first @
        cleaned = parts.slice(1).join('@').trim();
      }
    }
    
    // Normalize ALL CAPS text to proper case (but preserve acronyms)
    // Strategy: Find runs of 3+ consecutive ALL CAPS words and normalize them
    cleaned = cleaned.replace(/\b([A-Z][A-Z]+)(\s+[A-Z][A-Z]+){2,}\b/g, (match) => {
      // This is a run of 3+ ALL CAPS words - normalize to title case
      return match.toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
    });
    
    // Also check overall text for ALL CAPS
    const uppercaseCount = (cleaned.match(/[A-Z]/g) || []).length;
    const totalLetters = (cleaned.match(/[a-zA-Z]/g) || []).length;
    
    // If more than 50% of letters are uppercase, normalize everything
    if (totalLetters > 0 && (uppercaseCount / totalLetters) > 0.5) {
      // Convert to lowercase first
      cleaned = cleaned.toLowerCase();
      
      // Capitalize first letter of each word (title case)
      cleaned = cleaned.replace(/\b\w/g, char => char.toUpperCase());
    } else {
      // Just capitalize first letter if needed
      if (cleaned.length > 0 && cleaned.charAt(0) === cleaned.charAt(0).toLowerCase()) {
        cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
      }
    }
    
    // Remove (STD) and (STANDARD) tags
    cleaned = cleaned.replace(/\s*\(Std\)\s*/gi, ' ');
    cleaned = cleaned.replace(/\s*\(Standard\)\s*/gi, ' ');
    
    // Preserve common acronyms and technical abbreviations in ALL CAPS
    const preserveCaps = [
      // Common tech
      'AM/FM', 'FM/AM', 'CD', 'DVD', 'GPS', 'USB', 'AUX', 'AC', 'DC', 'LED', 'LCD', 'HD', 'TV', 
      // Vehicle systems
      'ABS', 'AWD', 'FWD', 'RWD', '4WD', 'TPMS', 'ESC', 'HVAC', 'A/C',
      // Measurements
      'MPG', 'RPM', 'HP', 'MPH', 'KPH', 'VIN', 'BSW', 'SL', 'CM',
      // Engine/transmission terms
      'DOHC', 'SOHC', 'VVT', 'VLP', 'STD', 'CVT', 'I4', 'V6', 'V8', 'SIDI', 'DR',
      // Other
      'VIN', 'SUV', 'RV', 'ATV', 'PWC', 'LT', 'LS', 'LTZ', 'SLT', 'SLE', 'WT', 'WK', 'LRR'
    ];
    
    preserveCaps.forEach(acronym => {
      const regex = new RegExp(`\\b${acronym}\\b`, 'gi');
      cleaned = cleaned.replace(regex, acronym);
    });
    
    // Clean up extra spaces from removed (STD) tags
    cleaned = cleaned.replace(/\s{2,}/g, ' ');
    
    // Final cleanup - trim the result
    cleaned = cleaned.trim();
    
    // Filter out garbage entries that should not be displayed as features
    // 1. Separator lines (strings made mostly of dashes, equals, underscores, etc.)
    if (/^[\-=_*~.]{2,}$/.test(cleaned)) {
      return '';
    }
    
    // 2. Very short codes that look like model numbers (e.g., "131rk", "140re", "176bh")
    // Pattern: 2-4 digits followed by 2-3 letters, less than 8 chars total
    if (/^\d{2,4}[a-zA-Z]{1,3}$/.test(cleaned) && cleaned.length < 8) {
      return '';
    }
    
    // 3. Meta notes and instructions that aren't actual features
    const garbagePatterns = [
      /^please note:/i,
      /^note:/i,
      /features and options separated by/i,
      /models below/i,
      /standard features/i,
      /optional features/i,
      /^\*+$/,
      /^-+$/,
    ];
    
    for (const pattern of garbagePatterns) {
      if (pattern.test(cleaned)) {
        return '';
      }
    }
    
    // 4. Too short to be meaningful (less than 3 chars after cleanup)
    if (cleaned.length < 3) {
      return '';
    }
    
    return cleaned;
  };

  // Helper function to format field values with appropriate units and formatting
  const formatFieldValue = (label: string, value: string): string => {
    // First, clean up the text
    let cleanedValue = cleanupText(value);
    
    // Handle concatenated data with special delimiters (~, @, etc.)
    // Split on both commas AND tildes (common in feed data)
    if (cleanedValue.includes(',') || cleanedValue.includes('~')) {
      const parts = cleanedValue
        .split(/[,~]/) // Split on commas OR tildes
        .map(p => p.trim())
        .map(p => {
          // Remove category prefixes like "Exterior@", "Interior@", etc.
          if (p.includes('@')) {
            return p.split('@')[1] || p;
          }
          return p;
        })
        .filter(p => p.length > 0);
      
      if (parts.length > 3) {
        // If more than 3 values, just show the first one
        cleanedValue = parts[0];
      } else if (parts.length > 1) {
        // If 2-3 values, show them joined with commas
        cleanedValue = parts.slice(0, 3).join(', ');
      } else {
        cleanedValue = parts[0] || cleanedValue;
      }
    }
    
    const lowerLabel = label.toLowerCase();
    
    // Normalize model numbers and codes (Model Number, Trim Code, Style Code, etc.)
    // These should be displayed in ALL CAPS
    if (lowerLabel.includes('model') || 
        lowerLabel.includes('trim') || 
        lowerLabel.includes('code') || 
        lowerLabel.includes('style')) {
      cleanedValue = normalizeModelCode(cleanedValue);
    }
    const numericValue = parseFloat(cleanedValue.replace(/[^0-9.-]/g, ''));
    
    // Check if value is numeric
    const isNumeric = !isNaN(numericValue);
    
    // Weight fields - add lbs
    if (isNumeric && (lowerLabel.includes('weight') || lowerLabel.includes('gvwr') || lowerLabel.includes('payload'))) {
      return numericValue.toLocaleString() + ' lbs';
    }
    
    // Tank/Capacity fields - add gallons
    if (isNumeric && (lowerLabel.includes('tank') || lowerLabel.includes('fuel capacity') || lowerLabel.includes('water capacity') || lowerLabel.includes('holding'))) {
      return numericValue.toLocaleString() + ' gal';
    }
    
    // Length/Height/Width dimensions - smart unit detection
    if (isNumeric && (lowerLabel.includes('length') || lowerLabel.includes('height') || lowerLabel.includes('width') || lowerLabel.includes('wheelbase'))) {
      // Explicit inch indicators
      if (lowerLabel.includes('inch') || value.includes('"')) {
        return numericValue.toLocaleString() + ' in';
      }
      
      // Smart detection based on typical RV dimensions:
      // - Width: typically 96-102 inches (8-8.5 ft) - if > 20, it's inches
      // - Height: typically 120-140 inches (10-11.5 ft) - if > 20, it's inches  
      // - Length: typically 20-45 feet - if < 200, it's feet
      
      if (lowerLabel.includes('width')) {
        // Width > 20 is almost certainly in inches (normal is 96-102")
        if (numericValue > 20) {
          const feet = (numericValue / 12).toFixed(1);
          return `${feet} ft`;
        }
        return numericValue.toLocaleString() + ' ft';
      }
      
      if (lowerLabel.includes('height')) {
        // Height > 20 is almost certainly in inches (normal is 120-140")
        if (numericValue > 20) {
          const feet = (numericValue / 12).toFixed(1);
          return `${feet} ft`;
        }
        return numericValue.toLocaleString() + ' ft';
      }
      
      // Wheelbase - typically in inches (cars/ATVs: 80-120", RVs: 150-300")
      if (lowerLabel.includes('wheelbase')) {
        // If value > 20, it's stored as inches (divide by 10 for display)
        if (numericValue > 20) {
          const inches = (numericValue / 10).toFixed(1);
          return `${inches} in`;
        }
        // Otherwise already in reasonable units
        return numericValue.toLocaleString() + ' in';
      }
      
      // Length - typically stored in feet
      return numericValue.toLocaleString() + ' ft';
    }
    
    // Speed - add mph
    if (isNumeric && (lowerLabel.includes('speed') || lowerLabel.includes('mph'))) {
      return numericValue.toLocaleString() + ' mph';
    }
    
    // Horsepower - add hp
    if (isNumeric && (lowerLabel.includes('horsepower') || lowerLabel.includes('hp'))) {
      return numericValue.toLocaleString() + ' hp';
    }
    
    // Torque - add lb-ft
    if (isNumeric && lowerLabel.includes('torque')) {
      return numericValue.toLocaleString() + ' lb-ft';
    }
    
    // RPM
    if (isNumeric && lowerLabel.includes('rpm')) {
      return numericValue.toLocaleString() + ' RPM';
    }
    
    // Engine displacement/CC
    if (isNumeric && (lowerLabel.includes('displacement') || lowerLabel.includes('cc') || lowerLabel.includes('liter'))) {
      if (lowerLabel.includes('liter') || lowerLabel.includes('l ')) {
        return numericValue.toLocaleString() + 'L';
      }
      return numericValue.toLocaleString() + ' cc';
    }
    
    // Mileage/Odometer - add miles (if not already there)
    if (isNumeric && (lowerLabel.includes('mileage') || lowerLabel.includes('odometer') || lowerLabel.includes('miles'))) {
      return numericValue.toLocaleString() + ' mi';
    }
    
    // Hours - add hrs
    if (isNumeric && lowerLabel.includes('hours')) {
      return numericValue.toLocaleString() + ' hrs';
    }
    
    // MPG - add mpg
    if (isNumeric && lowerLabel.includes('mpg')) {
      return numericValue.toLocaleString() + ' mpg';
    }
    
    // Generic numeric values - just add commas
    if (isNumeric && cleanedValue.match(/^\d+$/)) {
      return numericValue.toLocaleString();
    }
    
    // Return cleaned value if no special formatting needed
    return cleanedValue;
  };
  
  // Helper function to check if a field is enabled in field visibility
  const isFieldEnabled = (fieldName: string): boolean => {
    if (!fieldVisibilityData?.fields) {
      return true; // Default to showing if no field visibility data
    }
    return fieldVisibilityData.fields.some(f => f.fieldName === fieldName);
  };
  
  // Helper function to capitalize first letter of field label
  const capitalizeLabel = (label: string): string => {
    if (!label || label.length === 0) return label;
    return label.charAt(0).toUpperCase() + label.slice(1);
  };
  
  // Helper function to format category names (ensure proper capitalization)
  const formatCategoryName = (category: string): string => {
    if (!category || category.length === 0) return category;
    
    // First, capitalize the first letter of the entire string
    let formatted = capitalizeLabel(category);
    
    // Then capitalize first letter after common delimiters (/, &, -, etc.)
    formatted = formatted.replace(/([\/&\-\s]+)([a-z])/g, (match, delimiter, letter) => {
      return delimiter + letter.toUpperCase();
    });
    
    return formatted;
  };
  
  // Helper function to organize fields by category based on field visibility settings
  const organizeFieldsByCategory = () => {
    if (!fieldVisibilityData?.fields) {
      return {}; // Return empty if no field visibility data
    }
    
    // Fields already displayed in the price card and key specs badges - don't duplicate in accordion
    // Note: Use snake_case to match field names from Field Visibility API
    const priceCardFields = new Set([
      // Price card fields
      'stock_number', 'vin', 'year', 'make', 'model', 'type', 
      'price', 'msrp', 'advertised_price', 'floorplan',
      // Badge/overlay fields (condition shown on image, other badges above accordion)
      'condition', 'mileage', 'length', 'length_inches', 'fuel_type', 'sleeps',
      // Weight fields (shown in GVWR badge for towable vehicles)
      'gross_weight', 'weight'
    ]);
    
    const organized: Record<string, Array<{ label: string; value: string; fieldOrder: number }>> = {};
    
    // Process each enabled field from field visibility
    fieldVisibilityData.fields.forEach((visField) => {
      const fieldName = visField.fieldName;
      
      // Skip fields already shown in price card to avoid duplication
      if (priceCardFields.has(fieldName)) {
        return;
      }
      
      let fieldValue: string | null = null;
      
      // Check if it's a core field (from vehicles table)
      if (visField.isCoreField && vehicleData[fieldName]) {
        fieldValue = String(vehicleData[fieldName]);
        
        // Special handling for normalized fields - use normalized names if available
        if (vehicleData.vertical) {
          const vertical = vehicleData.vertical;
          
          // Type field - use normalized type name
          if (fieldName === 'type') {
            const normalizedTypeName = 
              vertical === 'rv' ? vehicleData.rvTypeName :
              vertical === 'boat' ? vehicleData.boatTypeName :
              vertical === 'auto' ? vehicleData.autoTypeName :
              vertical === 'cycle' ? vehicleData.cycleTypeName :
              vertical === 'atv' ? vehicleData.atvTypeName :
              vertical === 'snowmobile' ? vehicleData.snowmobileTypeName :
              null;
            
            if (normalizedTypeName) {
              fieldValue = normalizedTypeName;
            }
          }
          
          // Make field - use normalized make name
          if (fieldName === 'make') {
            const normalizedMakeName = 
              vertical === 'rv' ? vehicleData.rvMakeName :
              vertical === 'boat' ? vehicleData.boatMakeName :
              vertical === 'auto' ? vehicleData.autoMakeName :
              vertical === 'cycle' ? vehicleData.cycleMakeName :
              vertical === 'atv' ? vehicleData.atvMakeName :
              vertical === 'snowmobile' ? vehicleData.snowmobileMakeName :
              null;
            
            if (normalizedMakeName) {
              fieldValue = normalizedMakeName;
            }
          }
          
          // Model field - use normalized model name
          if (fieldName === 'model') {
            const normalizedModelName = 
              vertical === 'rv' ? vehicleData.rvModelName :
              vertical === 'boat' ? vehicleData.boatModelName :
              vertical === 'auto' ? vehicleData.autoModelName :
              vertical === 'cycle' ? vehicleData.cycleModelName :
              vertical === 'atv' ? vehicleData.atvModelName :
              vertical === 'snowmobile' ? vehicleData.snowmobileModelName :
              null;
            
            if (normalizedModelName) {
              fieldValue = normalizedModelName;
            }
          }
        }
      }
      
      // Check if it's a custom field (from extended attributes)
      if (visField.isCustomField) {
        const attr = extendedAttributes.find((a: ExtendedAttribute) => 
          a.definition?.name === fieldName || 
          a.definition?.label === visField.displayLabel
        );
        if (attr?.value) {
          fieldValue = attr.value;
        }
      }
      
      // Only add fields that have actual data
      // Filter out:
      // - null, undefined, empty strings
      // - boolean false
      // - zero values (0, 0.00)
      // - common placeholder values (N/A, None, Unknown, -, No data)
      if (!fieldValue) return;
      
      const trimmed = fieldValue.trim();
      if (trimmed.length === 0) return;
      
      const trimmedLower = trimmed.toLowerCase();
      const isInvalidValue = 
        trimmedLower === 'null' ||
        trimmedLower === 'undefined' ||
        trimmedLower === 'false' ||
        trimmedLower === 'n/a' ||
        trimmedLower === 'none' ||
        trimmedLower === 'unknown' ||
        trimmedLower === 'no data' ||
        trimmedLower === '-' ||
        trimmedLower === '--' ||
        trimmed === '0' ||
        trimmed === '0.00';
      
      if (!isInvalidValue) {
        const category = visField.fieldCategory;
        if (!organized[category]) {
          organized[category] = [];
        }
        organized[category].push({
          label: capitalizeLabel(visField.displayLabel),
          value: formatFieldValue(visField.displayLabel, fieldValue),
          fieldOrder: visField.fieldOrder
        });
      }
    });
    
    // Sort fields within each category by fieldOrder
    Object.keys(organized).forEach(category => {
      organized[category].sort((a, b) => a.fieldOrder - b.fieldOrder);
    });
    
    return organized;
  };
  
  const fieldsByCategoryUnsorted = organizeFieldsByCategory();
  
  // Sort categories to put specific ones at the top
  const fieldsByCategory = (() => {
    const priorityOrder = [
      'general',  // Matches "General Information", "General Specifications", "General", etc.
      'dimension',  // Matches "Dimensions & Capacities", "Dimensions", etc.
      'weight',
      'package'  // Matches "Packages & Options", "Packages", etc.
    ];
    
    const sorted: Record<string, Array<{label: string; value: string}>> = {};
    
    // Add priority categories first (in order)
    priorityOrder.forEach(priorityKeyword => {
      const matchingKey = Object.keys(fieldsByCategoryUnsorted).find(key => 
        key.toLowerCase().includes(priorityKeyword)
      );
      if (matchingKey && fieldsByCategoryUnsorted[matchingKey]) {
        sorted[matchingKey] = fieldsByCategoryUnsorted[matchingKey];
      }
    });
    
    // Add remaining categories
    Object.keys(fieldsByCategoryUnsorted).forEach(key => {
      if (!sorted[key]) {
        sorted[key] = fieldsByCategoryUnsorted[key];
      }
    });
    
    return sorted;
  })();
  
  // Helper function to get relevant icon for category
  const getCategoryIcon = (category: string) => {
    const lowerCategory = category.toLowerCase();
    
    // Bathroom/Plumbing/Water Systems
    if (lowerCategory.includes('bathroom') || lowerCategory.includes('plumbing') || lowerCategory.includes('shower') || lowerCategory.includes('toilet')) {
      return Bath;
    }
    // Kitchen/Appliances/Cooking
    if (lowerCategory.includes('kitchen') || lowerCategory.includes('appliance') || lowerCategory.includes('cooking') || lowerCategory.includes('refrigerat')) {
      return UtensilsCrossed;
    }
    // Packages/Options/Upgrades
    if (lowerCategory.includes('package') || lowerCategory.includes('option') || lowerCategory.includes('upgrade')) {
      return Gift;
    }
    // Brakes/Braking System
    if (lowerCategory.includes('brake')) {
      return Disc3;
    }
    // Wheels/Tires/Rims
    if (lowerCategory.includes('wheel') || lowerCategory.includes('tire') || lowerCategory.includes('rim')) {
      return CircleDot;
    }
    // Suspension/Springs
    if (lowerCategory.includes('suspension') || lowerCategory.includes('spring')) {
      return Cog;
    }
    // HVAC/Climate/Air Conditioning
    if (lowerCategory.includes('hvac') || lowerCategory.includes('climate') || lowerCategory.includes('air condition') || lowerCategory.includes('heating')) {
      return Wind;
    }
    // Entertainment/Audio/Video
    if (lowerCategory.includes('entertainment') || lowerCategory.includes('audio') || lowerCategory.includes('video') || lowerCategory.includes('stereo')) {
      return Sparkles;
    }
    // Seating/Furniture
    if (lowerCategory.includes('seating') || lowerCategory.includes('seat') || lowerCategory.includes('furniture')) {
      return Armchair;
    }
    // Water/Holding Tanks (not bathroom related)
    if (lowerCategory.includes('water') || lowerCategory.includes('holding') || lowerCategory.includes('fresh water') || lowerCategory.includes('gray water')) {
      return Droplets;
    }
    // Engine/Motor/Power
    if (lowerCategory.includes('engine') || lowerCategory.includes('motor') || lowerCategory.includes('powertrain')) {
      return Settings;
    }
    // Transmission/Drivetrain
    if (lowerCategory.includes('transmission') || lowerCategory.includes('drivetrain') || lowerCategory.includes('drive')) {
      return Zap;
    }
    // Dimensions/Measurements/Size
    if (lowerCategory.includes('dimension') || lowerCategory.includes('measurement') || lowerCategory.includes('size')) {
      return Ruler;
    }
    // Interior/Living/Accommodation
    if (lowerCategory.includes('interior') || lowerCategory.includes('living') || lowerCategory.includes('accommodation')) {
      return Home;
    }
    // Fuel/Tank/Consumption
    if (lowerCategory.includes('fuel') || lowerCategory.includes('tank') || lowerCategory.includes('consumption')) {
      return Fuel;
    }
    // Performance/Speed
    if (lowerCategory.includes('performance') || lowerCategory.includes('speed')) {
      return Activity;
    }
    // Price/Financial/Cost
    if (lowerCategory.includes('price') || lowerCategory.includes('financial') || lowerCategory.includes('cost')) {
      return DollarSign;
    }
    // Features/Equipment/Amenities
    if (lowerCategory.includes('feature') || lowerCategory.includes('equipment') || lowerCategory.includes('amenity')) {
      return Star;
    }
    // Exterior/Body
    if (lowerCategory.includes('exterior') || lowerCategory.includes('body')) {
      return Image;
    }
    // Weight/Capacity/Load
    if (lowerCategory.includes('weight') || lowerCategory.includes('capacity') || lowerCategory.includes('load')) {
      return Weight;
    }
    // Safety/Security
    if (lowerCategory.includes('safety') || lowerCategory.includes('security')) {
      return Shield;
    }
    // Warranty/Coverage
    if (lowerCategory.includes('warrant') || lowerCategory.includes('coverage') || lowerCategory.includes('protection')) {
      return Award;
    }
    // Electrical/Electronics/Technology
    if (lowerCategory.includes('electric') || lowerCategory.includes('electronic') || lowerCategory.includes('tech')) {
      return Wrench;
    }
    // Mechanical/Mechanics/Construction
    if (lowerCategory.includes('mechanic') || lowerCategory.includes('construction') || lowerCategory.includes('build')) {
      return Wrench;
    }
    // Specifications/Technical/Details
    if (lowerCategory.includes('spec') || lowerCategory.includes('technical') || lowerCategory.includes('detail')) {
      return Info;
    }
    // Storage/Cargo
    if (lowerCategory.includes('storage') || lowerCategory.includes('cargo')) {
      return Package;
    }
    // Chassis/Frame/Structure
    if (lowerCategory.includes('chassis') || lowerCategory.includes('frame') || lowerCategory.includes('structure')) {
      return Box;
    }
    // Condition/Status
    if (lowerCategory.includes('condition') || lowerCategory.includes('status')) {
      return Gauge;
    }
    // Other/General/Additional/Miscellaneous
    if (lowerCategory.includes('other') || lowerCategory.includes('general') || lowerCategory.includes('misc') || lowerCategory.includes('additional')) {
      return FileText;
    }
    
    // Default icon for unmatched categories
    return ListFilter;
  };
  
  // Get GVWR from extended attributes for towable vehicles
  const grossWeightAttr = extendedAttributes.find((a: ExtendedAttribute) => 
    a.definition?.name === 'gross_weight' || a.definition?.label === 'Gross Weight'
  );
  const gvwr = grossWeightAttr?.value ? parseInt(grossWeightAttr.value) : null;

  const vehicle = {
    id: vehicleData.id,
    title: titleWithFloorplan,
    year: vehicleData.year,
    make: vehicleData.make || "",
    model: vehicleData.model || "",
    type: vehicleData.type || null,
    floorplan: vehicleData.floorplan ? vehicleData.floorplan.toUpperCase() : "",
    stockNumber: vehicleData.stockNumber || null,
    vin: vehicleData.vin || null,
    price: displayPrice,
    originalPrice: strikethroughPrice || displayPrice,
    msrp: vehicleData.msrp || null,
    advertisedPrice: vehicleData.advertisedPrice || null,
    condition: vehicleData.condition as "used" | "new" || "used",
    status: vehicleData.status || "In Stock",
    mileage: vehicleData.mileage || 0,
    length: getLengthInFeet(),
    width: vehicleData.width || null,
    interiorHeight: vehicleData.interiorHeight || null,
    exteriorHeight: vehicleData.exteriorHeight || null,
    weight: vehicleData.weight || null,
    gvwr: gvwr,
    fuelType: vehicleData.fuelType || null,
    mpgCity: vehicleData.mpgCity || null,
    mpgHighway: vehicleData.mpgHighway || null,
    engine: vehicleData.engine || vehicleData.engineDescription || null,
    engineType: vehicleData.engineType || null,
    transmission: vehicleData.transmission || null,
    driveTrain: vehicleData.driveTrain || null,
    wheelbase: vehicleData.wheelbase || null,
    sleeps: vehicleData.sleeps || vehicleData.capacity || null,
    doors: vehicleData.doors || null,
    horsepower: vehicleData.horsepower || null,
    interiorColor: vehicleData.interiorColor || null,
    exteriorColor: vehicleData.exteriorColor || null,
    location: (dealer?.city && dealer?.state) 
      ? `${dealer.city}, ${dealer.state}` 
      : (vehicleData.location && typeof vehicleData.location === 'string' && !vehicleData.location.toLowerCase().includes('none') ? vehicleData.location : ""),
    homeDelivery: vehicleData.homeDelivery || false,
    oemCertified: vehicleData.oemCertified || false,
    carfaxHighlights: vehicleData.carfaxHighlights || null,
    videoLink: vehicleData.videoLink || null,
    videoEmbedCode: vehicleData.videoEmbedCode || null,
    inventoryUrl: vehicleData.inventoryUrl || null,
    viewsLast30Days: vehicleData.views || 0,
    saveCount: vehicleData.saves || 0,
    productRating: 4.7,
    productReviewCount: 3,
    dealer: {
      id: dealer?.id || vehicleData.dealerId || null,
      name: dealer?.name || "Contact Dealer",
      phone: dealer?.phone || "Contact for Info",
      email: dealer?.email || "info@dealer.com",
      address: dealer?.address || (typeof vehicleData.location === 'string' ? vehicleData.location : "") || "",
      city: dealer?.city || "",
      state: dealer?.state || "",
      zip: dealer?.zip || "",
      hours: dealer?.hours || "Contact for Hours",
      rating: dealer?.rating || 0,
      reviewCount: dealer?.reviewCount || 0,
      logoUrl: dealer?.logoUrl || null,
      avgResponseTimeMinutes: dealer?.avgResponseTimeMinutes || null,
    },
    images: safeImageUrls,
    description: vehicleData.description || "",
    features: features,
    standardFeatures: standardFeatures,
    optionalFeatures: optionalFeatures,
    daysAvailable: daysAvailable,
    distance: vehicleData.distance || null,
    buildMyDeal: true,
  };

  const savings = strikethroughPrice && vehicle.price > 0 ? strikethroughPrice - vehicle.price : 0;
  const monthlyPayment = vehicle.price > 0 ? Math.round(
    (vehicle.price * (1 - downPayment / 100)) *
    (interestRate / 100 / 12) /
    (1 - Math.pow(1 + interestRate / 100 / 12, -parseInt(loanTerm)))
  ) : 0;

  const images = vehicle.images || [fallbackImage];

  const nextImage = () => {
    if (images && images.length > 0) {
      setCurrentImageIndex((prev) => (prev + 1) % images.length);
    }
  };

  const prevImage = () => {
    if (images && images.length > 0) {
      setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
    }
  };

  // Minimum swipe distance (in px)
  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;
    
    if (isLeftSwipe) {
      nextImage();
    }
    if (isRightSwipe) {
      prevImage();
    }
  };

  // Compare functionality
  const isInCompare = compareList.includes(vehicle.id);

  const toggleCompare = () => {
    let newList: string[];
    if (isInCompare) {
      newList = compareList.filter(id => id !== vehicle.id);
    } else {
      if (compareList.length >= 4) {
        alert('You can compare up to 4 vehicles at a time');
        return;
      }
      newList = [...compareList, vehicle.id];
    }
    setCompareList(newList);
    saveCompareList(newList);
    window.dispatchEvent(new Event('storage'));
  };

  const removeFromCompare = (id: string) => {
    const newList = compareList.filter(vehicleId => vehicleId !== id);
    setCompareList(newList);
    saveCompareList(newList);
    window.dispatchEvent(new Event('storage'));
  };

  const goToComparison = () => {
    router.push('/compare');
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-background pb-24 lg:pb-0 ">
      {/* Sticky Header - appears on scroll, positioned directly below main header */}
      <div
        className={`fixed left-0 right-0 bg-card border-b border-border shadow-md z-40 transition-transform duration-300 ${
          showStickyHeader ? 'translate-y-0' : '-translate-y-[200%]'
        }`}
        style={{ top: 'calc(81px + env(safe-area-inset-top, 0px))' }}
        data-testid="sticky-header"
      >
        <div className="w-full px-3 md:px-6 py-2">
          <div className="flex items-center gap-2 md:gap-4">
            {/* Left: Thumbnail + Vehicle Info */}
            <button 
              className="w-10 h-10 md:w-14 md:h-14 flex-shrink-0 overflow-hidden rounded-md cursor-pointer hover:opacity-90 transition-opacity bg-gray-100 dark:bg-gray-800 flex items-center justify-center"
              onClick={() => openLightbox(0)}
              data-testid="sticky-thumbnail-lightbox"
            >
              <img
                src={images[0]}
                alt={vehicle.title}
                className="max-w-full max-h-full w-auto h-auto object-contain"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (target.src !== fallbackImage) {
                    target.src = fallbackImage;
                  }
                }}
              />
            </button>
            <div className="flex-1 min-w-0 mr-1">
              <div className="text-xs md:text-sm font-medium text-foreground truncate" data-testid="sticky-vehicle-title">
                {vehicle.year} {vehicle.make} {vehicle.model}
              </div>
              <span className="text-sm md:text-lg font-bold text-primary whitespace-nowrap" data-testid="sticky-vehicle-price">
                {vehicle.price > 0 ? formatCurrency(vehicle.price) : 'Call'}
              </span>
            </div>

            {/* Right: Action Icons + CTA Buttons */}
            <div className="flex items-center gap-1 flex-shrink-0">
              <Button
                variant={isSaved ? "default" : "outline"}
                size="icon"
                className="h-7 w-7 hidden sm:flex"
                onClick={handleSaveToggle}
                data-testid="sticky-save"
              >
                <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`} />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 hidden sm:flex"
                data-testid="sticky-share"
                onClick={() => setShareModalOpen(true)}
              >
                <Share2 className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="sm"
                className="h-8 px-2 text-xs text-white border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                style={{ backgroundColor: '#F8981D' }}
                onClick={() => setBuildMyDealOpen(true)}
                data-testid="sticky-build-deal"
              >
                Build My Deal
              </Button>
              <Button
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => setRequestInfoDialogOpen(true)}
                data-testid="sticky-request-info"
              >
                <Mail className="w-3.5 h-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Request Info</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
      
      <HeroAdSection>
        <AdZone zoneKey="vehicle-detail-top" className="w-full" />
      </HeroAdSection>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-6">
        {/* Navigation Controls - Only show when viewing from search results */}
        {navigationInfo && navigationInfo.totalCount > 0 && (
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handlePreviousVehicle}
                disabled={!navigationInfo?.hasPrevious}
                data-testid="button-prev-vehicle"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleNextVehicle}
                disabled={!navigationInfo?.hasNext}
                data-testid="button-next-vehicle"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
              <span className="text-sm text-muted-foreground ml-2">
                Result <a href={`/${vertical}/search`} className="text-foreground font-medium hover:underline" data-testid="link-result-count">
                  {navigationInfo.currentIndex + 1} of {navigationInfo.totalCount.toLocaleString()}
                </a>
              </span>
            </div>
            <a href={`/${routeVertical}/search`} className="text-sm text-primary hover:underline" data-testid="link-all-results">
              All Results
            </a>
          </div>
        )}

        {/* Breadcrumb - hidden on mobile, Similar button always visible */}
        <div className="flex items-center justify-between gap-4 mb-4 pt-2 flex-wrap">
          <div className="hidden md:flex items-center gap-1 sm:gap-2 text-xs sm:text-sm text-muted-foreground flex-wrap" data-testid="breadcrumb">
            <a href="/" className="hover:text-foreground hover-elevate px-1 sm:px-2 py-1 rounded-md">
              Home
            </a>
            <BreadcrumbSeparator className="w-3 h-3 sm:w-4 sm:h-4" />
            <a href={`/${vertical}/search`} className="hover:text-foreground hover-elevate px-1 sm:px-2 py-1 rounded-md">
              {getVerticalPluralName(vertical)} for Sale
            </a>
            <BreadcrumbSeparator className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="text-foreground font-medium truncate">{vehicle.title}</span>
          </div>
          {similarVehiclesData?.vehicles && similarVehiclesData.vehicles.length > 0 && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={scrollToSimilarVehicles}
              data-testid="button-more-vehicles"
              className="flex-shrink-0"
            >
              Similar {getVerticalPluralName(vertical)}
            </Button>
          )}
        </div>

        {/* Mobile-only Vehicle Title - appears above gallery on small screens */}
        <div className="lg:hidden mb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-foreground" data-testid="vehicle-title-mobile">
            {vehicle.title}
          </h1>
          {vehicle.floorplan && !vehicle.title?.toUpperCase().includes(vehicle.floorplan?.toUpperCase()) && (
            <p className="text-base text-muted-foreground mt-1" data-testid="vehicle-floorplan-mobile">
              {vehicle.floorplan}
            </p>
          )}
          <div className="flex items-center gap-3 mt-2">
            <span className="text-xl font-bold text-primary" data-testid="vehicle-price-mobile">
              {vehicle.price > 0 ? formatCurrency(vehicle.price) : 'Call for Price'}
            </span>
            {vehicle.condition && (
              <Badge variant={vehicle.condition === "new" ? "default" : "secondary"} className={vehicle.condition === "new" ? "bg-green-600" : ""}>
                {vehicle.condition === "new" ? "New" : "Used"}
              </Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full overflow-hidden">
          {/* Main Content - Left 2/3 */}
          <div className="lg:col-span-2 space-y-6 overflow-hidden">
            {/* Image Gallery */}
            <Card className="bg-[#FCFCFC] dark:bg-card overflow-hidden w-full max-w-full">
              <div 
                className="relative aspect-[16/10] bg-gray-100 dark:bg-gray-800 overflow-hidden rounded-t-lg touch-pan-y w-full max-w-full flex items-center justify-center cursor-pointer"
                style={{ isolation: 'isolate' }}
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
                onClick={() => openLightbox(currentImageIndex)}
                data-testid="main-image-container"
              >
                <img
                  src={getOptimizedImageUrl(images[currentImageIndex], 'full') || fallbackImage}
                  alt={vehicle.title}
                  className="max-w-full max-h-full w-auto h-auto object-contain pointer-events-none"
                  loading="eager"
                  decoding="async"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    const rawUrl = images[currentImageIndex];
                    // Try original URL first, then fallback
                    if (rawUrl && target.src !== rawUrl && target.src !== fallbackImage) {
                      target.src = rawUrl;
                    } else if (target.src !== fallbackImage) {
                      target.src = fallbackImage;
                    }
                  }}
                />
                
                {/* Navigation Arrows */}
                {images.length > 1 && (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); prevImage(); }}
                      style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)' }}
                      className="bg-white dark:bg-gray-800 rounded-full p-2 sm:p-3 hover-elevate active-elevate-2 z-10 shadow-lg"
                      data-testid="button-prev-image"
                    >
                      <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 text-foreground" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); nextImage(); }}
                      style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)' }}
                      className="bg-white dark:bg-gray-800 rounded-full p-2 sm:p-3 hover-elevate active-elevate-2 z-10 shadow-lg"
                      data-testid="button-next-image"
                    >
                      <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 text-foreground" />
                    </button>
                  </>
                )}

                {/* Image Counter - Clickable to open lightbox */}
                <button
                  onClick={(e) => { e.stopPropagation(); openLightbox(currentImageIndex); }}
                  className="absolute bottom-4 right-4 bg-black/70 text-white px-3 py-1 rounded-full text-sm cursor-pointer hover:bg-black/90 transition-colors"
                  data-testid="button-open-lightbox"
                >
                  {currentImageIndex + 1} / {images.length}
                </button>

                {/* Badges */}
                <div className="absolute top-4 left-4 flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                  {vehicle.status === "Sold" && (
                    <Badge className="bg-red-600 text-white dark:bg-red-600 dark:text-white" data-testid="badge-sold">
                      Sold
                    </Badge>
                  )}
                  {vehicle.condition === "new" ? (
                    <Badge className="bg-green-600 text-white dark:bg-green-600 dark:text-white">
                      New
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-background">
                      Used
                    </Badge>
                  )}
                  {vehicle.homeDelivery && (
                    <Badge className="bg-blue-600 text-white dark:bg-blue-600 dark:text-white" data-testid="badge-home-delivery">
                      Home Delivery
                    </Badge>
                  )}
                  {vehicle.oemCertified && (
                    <Badge className="bg-purple-600 text-white dark:bg-purple-600 dark:text-white" data-testid="badge-oem-certified">
                      OEM Certified
                    </Badge>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="absolute top-4 right-4 flex gap-2 z-20" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleSaveToggle(); }}
                    className="bg-white dark:bg-gray-800 rounded-full p-2.5 hover-elevate active-elevate-2 shadow-md"
                    aria-label={isSaved ? "Remove from saved" : "Save vehicle"}
                    data-testid="button-save-vehicle"
                  >
                    <Heart className={`w-5 h-5 ${isSaved ? "fill-red-500 text-red-500" : "text-foreground"}`} />
                  </button>
                  <button
                    className="bg-white dark:bg-gray-800 rounded-full p-2.5 hover-elevate active-elevate-2 shadow-md"
                    aria-label="Share vehicle"
                    data-testid="button-share"
                    onClick={(e) => { e.stopPropagation(); setShareModalOpen(true); }}
                  >
                    <Share2 className="w-5 h-5 text-foreground" />
                  </button>
                </div>
              </div>

              {/* Thumbnail Strip - Hidden on mobile for faster load */}
              <div className="hidden lg:block relative group/thumbstrip">
                {/* Left scroll button */}
                {images.length > 3 && (
                  <button
                    onClick={() => {
                      const container = document.getElementById('main-thumbnail-container');
                      if (container) container.scrollBy({ left: -200, behavior: 'smooth' });
                    }}
                    className="absolute left-1 top-1/2 -translate-y-1/2 z-10 bg-white/95 dark:bg-gray-800/95 rounded-full p-1.5 sm:p-2 shadow-md opacity-0 group-hover/thumbstrip:opacity-100 transition-opacity hover-elevate active-elevate-2"
                    data-testid="button-thumb-scroll-left"
                  >
                    <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-foreground" />
                  </button>
                )}
                
                <div 
                  id="main-thumbnail-container"
                  className="flex gap-2 sm:gap-3 p-3 sm:p-4 overflow-x-auto scrollbar-hide"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                  {images.map((img: string, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => openLightbox(idx)}
                      className={`flex-shrink-0 w-20 h-20 sm:w-28 sm:h-28 md:w-36 md:h-36 rounded-md border-2 ${
                        idx === currentImageIndex ? "border-primary" : "border-transparent"
                      }`}
                      data-testid={`thumbnail-${idx}`}
                    >
                      <div className="w-full h-full overflow-hidden rounded-sm bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                        <img 
                          src={img} 
                          alt={`Thumbnail ${idx + 1}`} 
                          className="max-w-full max-h-full w-auto h-auto object-contain"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (target.src !== fallbackImage) {
                              target.src = fallbackImage;
                            }
                          }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
                
                {/* Right scroll button */}
                {images.length > 3 && (
                  <button
                    onClick={() => {
                      const container = document.getElementById('main-thumbnail-container');
                      if (container) container.scrollBy({ left: 200, behavior: 'smooth' });
                    }}
                    className="absolute right-1 top-1/2 -translate-y-1/2 z-10 bg-white/95 dark:bg-gray-800/95 rounded-full p-1.5 sm:p-2 shadow-md opacity-0 group-hover/thumbstrip:opacity-100 transition-opacity hover-elevate active-elevate-2"
                    data-testid="button-thumb-scroll-right"
                  >
                    <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-foreground" />
                  </button>
                )}
              </div>
            </Card>

            {/* Quick Actions and Info */}
            <div>
              <div className="flex flex-wrap gap-2 mb-4">
                <Dialog open={alertDialogOpen} onOpenChange={setAlertDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" data-testid="button-alert-me">
                        <Bell className="w-4 h-4 mr-1" />
                        Alert Me
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-lg z-[100000]" data-testid="dialog-alert-me" onOpenAutoFocus={(e) => e.preventDefault()}>
                      <DialogHeader>
                        <DialogTitle>Set Price Alert</DialogTitle>
                        <DialogDescription>
                          Get notified when this vehicle's price drops or when similar vehicles become available.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="email">Email Address</Label>
                          <Input id="email" type="email" placeholder="your@email.com" data-testid="input-alert-email" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="alert-type">Alert Type</Label>
                          <Select defaultValue="price">
                            <SelectTrigger id="alert-type" data-testid="select-alert-type">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="price">Price Drop</SelectItem>
                              <SelectItem value="similar">Similar Vehicles</SelectItem>
                              <SelectItem value="both">Both</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button onClick={() => setAlertDialogOpen(false)} data-testid="button-set-alert">Set Alert</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  <Button 
                    variant={isInCompare ? "default" : "outline"} 
                    size="sm"
                    onClick={toggleCompare}
                    data-testid="button-compare"
                  >
                    <GitCompare className="w-4 h-4 mr-1" />
                    {isInCompare ? "In Compare" : "Compare"}
                  </Button>
              </div>
              
              <div className="flex flex-wrap items-center gap-4 text-sm mb-4">
                {vehicle.location && typeof vehicle.location === 'string' && vehicle.location !== "None, None" && !vehicle.location.toLowerCase().includes('none') && (
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span className="text-muted-foreground">{vehicle.location}</span>
                </div>
                )}
                {vehicle.daysAvailable !== null && (
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    <span>{vehicle.daysAvailable.toLocaleString()} days on market</span>
                  </div>
                )}
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-2 gap-3 text-sm mb-4" data-testid="quick-stats">
                <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                  <Eye className="w-4 h-4 text-primary flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground">{vehicle.viewsLast30Days.toLocaleString()} <span className="text-muted-foreground font-normal">{vehicle.viewsLast30Days === 1 ? 'view' : 'views'}</span></div>
                    <div className="text-xs text-muted-foreground">(30 days)</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                  <Bookmark className="w-4 h-4 text-primary flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground">{vehicle.saveCount.toLocaleString()} <span className="text-muted-foreground font-normal">saved</span></div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap">by users</div>
                  </div>
                </div>
              </div>


              {/* Key Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                {vehicle.mileage > 0 && (
                  <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                    <Gauge className="w-5 h-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Mileage</div>
                      <div className="font-semibold">{vehicle.mileage.toLocaleString()} mi</div>
                    </div>
                  </div>
                )}
                {vehicle.length && (
                  <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                    <Ruler className="w-5 h-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Length</div>
                      <div className="font-semibold">{vehicle.length.toLocaleString()} ft</div>
                    </div>
                  </div>
                )}
                {isMotorHome(vehicle.type) && vehicle.fuelType && (
                  <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                    <Fuel className="w-5 h-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Fuel Type</div>
                      <div className="font-semibold">{vehicle.fuelType}</div>
                    </div>
                  </div>
                )}
                {vehicle.sleeps && (
                  <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                    <Home className="w-5 h-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">Sleeps</div>
                      <div className="font-semibold">{vehicle.sleeps}</div>
                    </div>
                  </div>
                )}
                {!isMotorHome(vehicle.type) && vehicle.gvwr && (
                  <div className="flex items-center gap-2 p-3 bg-muted/20 rounded-md">
                    <Weight className="w-5 h-5 text-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">GVWR</div>
                      <div className="font-semibold">{vehicle.gvwr.toLocaleString()} lbs</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Vehicle Details - All Content */}
            <div className="w-full space-y-4">
              {/* Specifications - Organized by Category from Field Visibility */}
              {Object.keys(fieldsByCategory).length > 0 && (
                <Card className="bg-[#FCFCFC] dark:bg-card">
                  <CardHeader>
                    <CardTitle>Vehicle Specifications</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="w-full">
                      {Object.entries(fieldsByCategory).map(([category, fields], categoryIdx) => {
                        const CategoryIcon = getCategoryIcon(category);
                        return (
                          <div key={category}>
                            {categoryIdx > 0 && <Separator className="my-5" />}
                            <div className="flex items-center gap-2 mb-2">
                              <CategoryIcon className="w-4 h-4" />
                              <h3 className="text-base font-semibold">{formatCategoryName(category)}</h3>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0">
                              {fields.map((field, idx) => {
                                const cleanValue = cleanupText(String(field.value));
                                if (!cleanValue) return null;
                                return (
                                  <div key={`${category}-${field.label}-${idx}`} className="flex items-start py-0.5 gap-2 pl-2">
                                    <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                                    <span className="text-sm">{cleanValue}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Description - Only show if enabled in field visibility and has real content */}
              {isFieldEnabled('description') && hasRealDescription(vehicle.description, {
                year: vehicle.year,
                make: vehicle.make,
                model: vehicle.model,
                floorplan: vehicle.floorplan,
                condition: vehicle.condition
              }) && (() => {
                const cleanedDescription = cleanDescription(vehicle.description);
                const descriptionLength = cleanedDescription.replace(/<[^>]*>/g, '').length;
                const shouldTruncate = descriptionLength > 500;
                const truncatedDescription = shouldTruncate 
                  ? cleanedDescription.substring(0, 500) + '...'
                  : cleanedDescription;
                
                return (
                  <>
                    <Card className="bg-[#FCFCFC] dark:bg-card">
                      <CardHeader>
                        <CardTitle>Description</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div 
                          className="text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert"
                          dangerouslySetInnerHTML={{ 
                            __html: sanitizeHtml(truncatedDescription) 
                          }}
                          data-testid="vehicle-description"
                        />
                        {shouldTruncate && (
                          <Button
                            variant="ghost"
                            onClick={() => setDescriptionModalOpen(true)}
                            className="mt-2 px-0 h-auto font-normal text-primary hover:text-primary/80"
                            data-testid="button-toggle-description"
                          >
                            Read More
                          </Button>
                        )}
                      </CardContent>
                    </Card>

                    {/* Full Description Modal */}
                    {shouldTruncate && (
                      <Dialog open={descriptionModalOpen} onOpenChange={setDescriptionModalOpen}>
                        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-lg overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Full Description</DialogTitle>
                            <DialogDescription>
                              {vehicle.year} {vehicle.make} {vehicle.model}
                            </DialogDescription>
                          </DialogHeader>
                          <div 
                            className="text-muted-foreground leading-relaxed prose prose-lg max-w-none dark:prose-invert mt-4"
                            dangerouslySetInnerHTML={{ 
                              __html: sanitizeHtml(cleanedDescription) 
                            }}
                          />
                        </DialogContent>
                      </Dialog>
                    )}
                  </>
                );
              })()}

                {/* CARFAX Highlights */}
                {vehicle.carfaxHighlights && (
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardHeader>
                      <CardTitle>CARFAX Highlights</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div 
                        className="text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert"
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(cleanDescription(vehicle.carfaxHighlights)) }}
                      />
                    </CardContent>
                  </Card>
                )}

                {/* Video */}
                {(vehicle.videoLink || vehicle.videoEmbedCode) && (
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardHeader>
                      <CardTitle>Video</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {vehicle.videoEmbedCode ? (
                        <div 
                          className="aspect-video w-full"
                          dangerouslySetInnerHTML={{ __html: sanitizeVideoEmbed(vehicle.videoEmbedCode) }}
                        />
                      ) : vehicle.videoLink ? (
                        <div className="aspect-video w-full bg-muted/20 rounded-lg flex items-center justify-center">
                          <a 
                            href={vehicle.videoLink} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            Watch Video
                          </a>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                )}

              {/* Features Section - Only show if enabled in field visibility */}
                {isFieldEnabled('features') && vehicle.features.length > 0 && (
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardHeader>
                      <CardTitle>Features & Amenities</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0">
                        {vehicle.features.slice(0, 12).map((feature: string, idx: number) => {
                          const cleanFeature = cleanupText(feature);
                          if (!cleanFeature) return null;
                          
                          return (
                            <div key={idx} className="flex items-start py-0.5 gap-1.5 pl-2">
                              <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                              <span className="text-sm text-muted-foreground">{cleanFeature}</span>
                            </div>
                          );
                        })}
                      </div>
                      {vehicle.features.length > 12 && (
                        <div className="mt-4 text-center">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setViewAllFeaturesOpen(true)}
                            data-testid="button-view-all-features"
                          >
                            View All ({vehicle.features.length} Features)
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {isFieldEnabled('standard_features') && vehicle.standardFeatures.length > 0 && (
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardHeader>
                      <CardTitle>Standard Features</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0">
                        {vehicle.standardFeatures.slice(0, 12).map((feature: string, idx: number) => {
                          const cleanFeature = cleanupText(feature);
                          if (!cleanFeature) return null;
                          
                          return (
                            <div key={idx} className="flex items-start py-0.5 gap-1.5 pl-2">
                              <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                              <span className="text-sm text-muted-foreground">{cleanFeature}</span>
                            </div>
                          );
                        })}
                      </div>
                      {vehicle.standardFeatures.length > 12 && (
                        <div className="mt-4 text-center">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setViewAllStandardOpen(true)}
                            data-testid="button-view-all-standard"
                          >
                            View All ({vehicle.standardFeatures.length} Features)
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {isFieldEnabled('optional_features') && vehicle.optionalFeatures.length > 0 && (
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardHeader>
                      <CardTitle>Optional Features</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0">
                        {vehicle.optionalFeatures.slice(0, 12).map((feature: string, idx: number) => {
                          const cleanFeature = cleanupText(feature);
                          if (!cleanFeature) return null;
                          
                          return (
                            <div key={idx} className="flex items-start py-0.5 gap-1.5 pl-2">
                              <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                              <span className="text-sm text-muted-foreground">{cleanFeature}</span>
                            </div>
                          );
                        })}
                      </div>
                      {vehicle.optionalFeatures.length > 12 && (
                        <div className="mt-4 text-center">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setViewAllOptionalOpen(true)}
                            data-testid="button-view-all-optional"
                          >
                            View All ({vehicle.optionalFeatures.length} Features)
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Hardcoded sections removed - these fields now come from Field Visibility accordion */}

                {(vehicle.interiorColor || vehicle.exteriorColor) && (
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardHeader>
                      <CardTitle>Colors</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0">
                        {vehicle.interiorColor && (
                          <div className="flex items-start py-0.5 gap-3 pl-2">
                            <div className="flex items-center gap-1.5 text-muted-foreground text-sm flex-shrink-0">
                              <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600" />
                              <span>Interior Color</span>
                            </div>
                            <span className="text-sm font-medium">{vehicle.interiorColor}</span>
                          </div>
                        )}
                        {vehicle.exteriorColor && (
                          <div className="flex items-start py-0.5 gap-3 pl-2">
                            <div className="flex items-center gap-1.5 text-muted-foreground text-sm flex-shrink-0">
                              <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600" />
                              <span>Exterior Color</span>
                            </div>
                            <span className="text-sm font-medium">{vehicle.exteriorColor}</span>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>

            {/* Price History - only show if there's at least one actual price change */}
            {priceHistory.some(entry => entry.change && entry.change !== 0) && (
            <Card className="bg-[#FCFCFC] dark:bg-card">
              <CardHeader>
                <CardTitle>Price History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                  <>
                    {/* Price History Graph */}
                    <div className="h-64" data-testid="price-history-graph">
                      <RechartsResponsiveContainer width="100%" height="100%">
                        <RechartsLineChart data={priceHistory}>
                          <RechartsCartesianGrid strokeDasharray="3 3" />
                          <RechartsXAxis 
                            dataKey="date" 
                            tick={{ fontSize: 12 }}
                            tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          />
                          <RechartsYAxis 
                            tick={{ fontSize: 12 }}
                            tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                          />
                          <RechartsTooltip 
                            formatter={(value: number) => [`$${value.toLocaleString()}`, 'Price']}
                            labelFormatter={(label) => new Date(label).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                          />
                          <RechartsLine 
                            type="monotone" 
                            dataKey="price" 
                            stroke="hsl(var(--primary))" 
                            strokeWidth={2}
                            dot={{ fill: 'hsl(var(--primary))' }}
                          />
                        </RechartsLineChart>
                      </RechartsResponsiveContainer>
                    </div>

                    {/* Price History Table */}
                    <div>
                      <h3 className="font-semibold mb-3">Price Changes</h3>
                      <Table data-testid="price-history-table">
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Price</TableHead>
                            <TableHead className="text-right">Change</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {priceHistory
                            .filter((entry) => entry.previousPrice === null || (entry.change && entry.change !== 0))
                            .map((entry, index) => {
                            const priceDifference = entry.change || 0;
                            
                            return (
                              <TableRow key={`${entry.date}-${index}`} data-testid={`price-history-row-${index}`}>
                                <TableCell>
                                  {new Date(entry.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                                </TableCell>
                                <TableCell className="font-medium">
                                  {formatCurrency(entry.price)}
                                </TableCell>
                                <TableCell className="text-right">
                                  {entry.previousPrice !== null ? (
                                    <div className="flex items-center justify-end gap-1">
                                      {priceDifference < 0 ? (
                                        <>
                                          <TrendingDown className="w-4 h-4 text-green-600 dark:text-green-400" />
                                          <span className="text-green-600 dark:text-green-400 font-medium">
                                            -${Math.abs(priceDifference).toLocaleString()}
                                          </span>
                                        </>
                                      ) : priceDifference > 0 ? (
                                        <>
                                          <TrendingUp className="w-4 h-4 text-destructive" />
                                          <span className="text-destructive font-medium">
                                            +${priceDifference.toLocaleString()}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-muted-foreground">No change</span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground">Initial price</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </>
              </CardContent>
            </Card>
            )}

            {/* Financing & Budget Module */}
            <div id="financing-section" className="grid grid-cols-1 lg:grid-cols-2 gap-6 scroll-mt-24">
              {/* Left: Get Pre-Qualified */}
              <Card className="bg-[#FCFCFC] dark:bg-card">
                <CardContent className="p-6 space-y-4">
                  <div>
                    <h3 className="text-xl font-bold mb-2">Get Pre-Qualified</h3>
                    <p className="text-sm text-muted-foreground">
                      Check your financing options with no impact to your credit score. See personalized rates from our trusted lending partners.
                    </p>
                  </div>
                  
                  <div className="flex gap-3">
                    <Button 
                      className="text-white focus-visible:ring-0 focus-visible:ring-offset-0 border-0" 
                      style={{ backgroundColor: '#0066cc' }}
                      onClick={() => setPreQualifyOpen(true)}
                      data-testid="button-get-prequalified"
                    >
                      Get Pre-Qualified
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => setLearnMoreOpen(true)}
                      data-testid="button-learn-more"
                    >
                      Learn More
                    </Button>
                  </div>

                  <Separator />

                  <div>
                    <div className="text-sm text-muted-foreground mb-1">Estimated Purchase Price:</div>
                    <div className="text-3xl font-bold text-primary">
                      ${vehicle.price > 0 ? Math.round(vehicle.price).toLocaleString('en-US') : '164,000'}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Based on 15 year term at estimated monthly payment. Actual rates may vary.
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Right: Estimate Your Budget - Hidden on mobile */}
              <Card className="hidden lg:block bg-[#FCFCFC] dark:bg-card">
                <CardContent className="p-6 space-y-4">
                  <div>
                    <h3 className="text-xl font-bold mb-2">Estimate Your Budget</h3>
                    <p className="text-sm text-muted-foreground">
                      Calculate what you can afford based on your down payment and monthly budget.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="budget-down-payment" className="text-sm">Down Payment</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                        <Input
                          id="budget-down-payment"
                          type="number"
                          placeholder="20000"
                          className="pl-6 text-sm"
                          data-testid="input-budget-down-payment"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="budget-loan-term" className="text-sm">Loan Term</Label>
                      <Select defaultValue="15">
                        <SelectTrigger id="budget-loan-term" className="text-sm" data-testid="select-budget-loan-term">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10 years</SelectItem>
                          <SelectItem value="12">12 years</SelectItem>
                          <SelectItem value="15">15 years</SelectItem>
                          <SelectItem value="20">20 years</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="budget-monthly-payment" className="text-sm">Estimated Monthly Payment</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                        <Input
                          id="budget-monthly-payment"
                          type="number"
                          placeholder="800"
                          className="pl-6 text-sm"
                          data-testid="input-budget-monthly-payment"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-2">
                      <Label htmlFor="include-tradein" className="text-sm cursor-pointer">Include Trade-In</Label>
                      <Switch id="include-tradein" data-testid="switch-include-tradein" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Sidebar - Right 1/3 */}
          <div className="space-y-6">
            {/* Price Card */}
            <Card className="bg-[#FCFCFC] dark:bg-card">
              <CardContent className="p-6">
                <div className="space-y-4">
                  {/* Vehicle Title */}
                  <div>
                    <h1 className="text-2xl font-bold mb-1" data-testid="vehicle-title">{vehicle.title}</h1>
                    {getNormalizedValue(vehicle, 'type') && (
                      <p className="text-base text-muted-foreground" data-testid="vehicle-type">
                        {getNormalizedValue(vehicle, 'type')}
                      </p>
                    )}
                  </div>

                  {/* Live Viewer Counter */}
                  <ViewerCounter vehicleId={String(vehicle.id)} variant="badge" />

                  <Separator />

                  {vehicle.price > 0 && vehicle.originalPrice && vehicle.originalPrice > vehicle.price && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground line-through">
                        ${vehicle.originalPrice.toLocaleString()}
                      </span>
                      <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">
                        Save ${savings.toLocaleString()}
                      </Badge>
                    </div>
                  )}
                  
                  <div>
                    <div className="text-3xl font-bold text-primary whitespace-nowrap" data-testid="vehicle-price">
                      {vehicle.price > 0 ? formatCurrency(vehicle.price) : 'Call for Price'}
                    </div>
                    {vehicle.price > 0 && (
                      <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                        <span>Est. ${monthlyPayment.toLocaleString()}/mo</span>
                        <button
                          onClick={() => {
                            document.getElementById('financing-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="hover-elevate active-elevate-2 rounded-full p-0.5"
                          data-testid="button-financing-help"
                        >
                          <HelpCircle className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Stock Number and VIN */}
                  {(vehicle.stockNumber || vehicle.vin) && (
                    <div className="space-y-1 text-sm">
                      {vehicle.stockNumber && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Stock #</span>
                          <span className="font-medium" data-testid="text-stock-number">{vehicle.stockNumber}</span>
                        </div>
                      )}
                      {vehicle.vin && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">VIN</span>
                          <span className="font-medium text-xs" data-testid="text-vin">{vehicle.vin}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <Separator />

                  {/* Price Analysis - Unique Card-Based Design */}
                  {data.marketComparison && (() => {
                    const listPrice = Number(vehicle.advertisedPrice);
                    const avgPrice = data.marketComparison.marketMedianPrice;
                    const priceDiff = avgPrice - listPrice;
                    const percentDiff = Math.round((priceDiff / avgPrice) * 100);
                    
                    // Only show price analysis when vehicle is at or below market (hide "Above Market")
                    if (percentDiff < -5) return null;
                        
                    // Determine deal rating
                    let dealRating: 'excellent' | 'great' | 'fair' = 'fair';
                    let ratingConfig = {
                      label: 'Fair Price',
                      bgColor: 'bg-amber-50 dark:bg-amber-950/30',
                      borderColor: 'border-amber-200 dark:border-amber-800',
                      textColor: 'text-amber-700 dark:text-amber-400',
                      iconBg: 'bg-amber-100 dark:bg-amber-900/50',
                      icon: '●'
                    };
                    
                    if (percentDiff >= 10) {
                      dealRating = 'excellent';
                      ratingConfig = {
                        label: 'Excellent Deal',
                        bgColor: 'bg-emerald-50 dark:bg-emerald-950/30',
                        borderColor: 'border-emerald-200 dark:border-emerald-800',
                        textColor: 'text-emerald-700 dark:text-emerald-400',
                        iconBg: 'bg-emerald-100 dark:bg-emerald-900/50',
                        icon: '★'
                      };
                    } else if (percentDiff >= 3) {
                      dealRating = 'great';
                      ratingConfig = {
                        label: 'Great Deal',
                        bgColor: 'bg-teal-50 dark:bg-teal-950/30',
                        borderColor: 'border-teal-200 dark:border-teal-800',
                        textColor: 'text-teal-700 dark:text-teal-400',
                        iconBg: 'bg-teal-100 dark:bg-teal-900/50',
                        icon: '✓'
                      };
                    }
                    
                    const typeImage = getVehicleTypeImage(routeVertical, getNormalizedValue(vehicle, 'type'));
                    
                    return (
                      <div className="-mx-6 px-4 py-6 bg-[#FCFCFC] dark:bg-muted/30 lg:mx-0 lg:px-0 lg:py-0 lg:bg-transparent" data-testid="price-analysis">
                        <div className="space-y-4">
                            {/* Deal Rating Badge */}
                            <div className={`rounded-lg border ${ratingConfig.borderColor} ${ratingConfig.bgColor} p-4`}>
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-full ${ratingConfig.iconBg} flex items-center justify-center text-lg ${ratingConfig.textColor}`}>
                                  {ratingConfig.icon}
                                </div>
                                <div className="flex-1">
                                  <div className={`font-bold text-lg ${ratingConfig.textColor}`}>
                                    {ratingConfig.label}
                                  </div>
                                  {priceDiff > 0 ? (
                                    <div className="text-sm text-muted-foreground">
                                      {formatCurrency(priceDiff)} below market average
                                    </div>
                                  ) : priceDiff < 0 ? (
                                    <div className="text-sm text-muted-foreground">
                                      {formatCurrency(Math.abs(priceDiff))} above market average
                                    </div>
                                  ) : (
                                    <div className="text-sm text-muted-foreground">
                                      At market average
                                    </div>
                                  )}
                                </div>
                                {/* Vehicle Type Image */}
                                {typeImage && (
                                  <div className="hidden sm:flex w-20 h-16 relative">
                                    <NextImage 
                                      src={typeImage} 
                                      alt={getNormalizedValue(vehicle, 'type') || 'Vehicle type'}
                                      fill
                                      sizes="80px"
                                      className="object-contain"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {/* Price Comparison Bars */}
                            <div className="space-y-3">
                              {/* This Vehicle */}
                              <div>
                                <div className="flex justify-between items-center mb-1.5">
                                  <span className="text-sm font-medium">This Vehicle</span>
                                  <span className="font-bold text-lg">{formatCurrency(listPrice)}</span>
                                </div>
                                <div className="h-3 bg-muted rounded-full overflow-hidden">
                                  <div 
                                    className={`h-full rounded-full transition-[width] duration-300 ${
                                      dealRating === 'excellent' || dealRating === 'great' 
                                        ? 'bg-gradient-to-r from-teal-500 to-emerald-500' 
                                        : dealRating === 'high'
                                          ? 'bg-gradient-to-r from-orange-400 to-orange-500'
                                          : 'bg-gradient-to-r from-amber-400 to-amber-500'
                                    }`}
                                    style={{ width: `${Math.min(100, (listPrice / (avgPrice * 1.2)) * 100)}%` }}
                                  />
                                </div>
                              </div>
                              
                              {/* Market Average */}
                              <div>
                                <div className="flex justify-between items-center mb-1.5">
                                  <span className="text-sm text-muted-foreground">Market Average</span>
                                  <span className="text-muted-foreground font-medium">{formatCurrency(avgPrice)}</span>
                                </div>
                                <div className="h-3 bg-muted rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-muted-foreground/30 rounded-full"
                                    style={{ width: `${Math.min(100, (avgPrice / (avgPrice * 1.2)) * 100)}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                            
                            {/* Mobile Vehicle Image */}
                            {typeImage && (
                              <div className="flex sm:hidden justify-center pt-2">
                                <div className="w-28 h-20 relative">
                                  <NextImage 
                                    src={typeImage} 
                                    alt={getNormalizedValue(vehicle, 'type') || 'Vehicle type'}
                                    fill
                                    sizes="112px"
                                    className="object-contain"
                                  />
                                </div>
                              </div>
                            )}
                            
                            {/* Insight Text */}
                            <p className="text-sm text-muted-foreground">
                              Based on {data.marketComparison.similarCount.toLocaleString()} similar {vehicle.year} {vehicle.make} listings in the market.
                            </p>
                            
                            {/* Learn More Link */}
                          <button
                            onClick={() => setMarketInsightsOpen(true)}
                            className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
                            data-testid="link-learn-more-pricing"
                          >
                            View Market Insights
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* CTA Buttons */}
                  <Button 
                    className="w-full text-white focus-visible:ring-0 focus-visible:ring-offset-0 border-0" 
                    size="lg" 
                    style={{ backgroundColor: '#F8981D' }} 
                    onClick={() => setBuildMyDealOpen(true)}
                    data-testid="button-build-deal"
                  >
                    <DollarSign className="w-5 h-5 mr-1" />
                    Build My Deal
                  </Button>

                  <Button 
                    className="w-full"
                    size="lg"
                    onClick={() => setRequestInfoDialogOpen(true)}
                    data-testid="button-request-info"
                  >
                    <Mail className="w-5 h-5 mr-1" />
                    Request Info
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Dealer Card */}
            <Card className="bg-[#FCFCFC] dark:bg-card">
              <CardHeader>
                <CardTitle className="text-lg">Dealer Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  {vehicle.dealer.logoUrl ? (
                    <div className="mb-3 h-12 relative">
                      <NextImage 
                        src={vehicle.dealer.logoUrl} 
                        alt={vehicle.dealer.name} 
                        fill
                        sizes="200px"
                        className="object-contain object-left"
                        data-testid="img-dealer-logo"
                      />
                    </div>
                  ) : (
                    <div className="font-semibold mb-1" data-testid="text-dealer-name">{vehicle.dealer.name}</div>
                  )}
                  <div className="flex items-center gap-1 text-sm mb-2">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="font-medium">{vehicle.dealer.rating}/5</span>
                    <span className="text-muted-foreground">({vehicle.dealer.reviewCount} reviews)</span>
                  </div>
                  {vehicle.dealer.avgResponseTimeMinutes && (
                    <DealerResponseTime 
                      avgResponseTimeMinutes={vehicle.dealer.avgResponseTimeMinutes} 
                      className="mt-2"
                    />
                  )}
                </div>

                <Separator />

                <div className="space-y-3 text-sm">
                  {(vehicle.dealer.address || vehicle.dealer.city || vehicle.dealer.state) && (
                    <div>
                      {vehicle.dealer.address ? (
                        <a 
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(vehicle.dealer.address)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start gap-2 text-primary hover:underline"
                          data-testid="link-dealer-address"
                        >
                          <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                          <span>{vehicle.dealer.address}</span>
                        </a>
                      ) : (vehicle.dealer.city || vehicle.dealer.state) ? (
                        <div className="flex items-start gap-2 text-foreground">
                          <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                          <span>
                            {[vehicle.dealer.city, vehicle.dealer.state].filter(Boolean).join(', ')}
                            {vehicle.distance && ` (${Math.round(vehicle.distance)} mi away)`}
                          </span>
                        </div>
                      ) : null}
                      {vehicle.dealer.address && (vehicle.dealer.city || vehicle.dealer.state) && (
                        <div className="flex items-center gap-1 text-muted-foreground ml-6 mt-1">
                          <span className="whitespace-nowrap">
                            {[vehicle.dealer.city, vehicle.dealer.state].filter(Boolean).join(', ')}
                            {vehicle.distance && ` (${Math.round(vehicle.distance)} mi away)`}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  <a href={`tel:${vehicle.dealer.phone}`} className="flex items-center gap-2 text-primary hover:underline">
                    <Phone className="w-4 h-4" />
                    <span>{vehicle.dealer.phone}</span>
                  </a>
                </div>

                <Separator />

                {/* Chat and Text Options */}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" className="w-full" data-testid="button-chat">
                    <MessageCircle className="w-4 h-4 mr-1" />
                    Chat
                  </Button>
                  <Button variant="outline" className="w-full" data-testid="button-text">
                    <MessageSquare className="w-4 h-4 mr-1" />
                    Text
                  </Button>
                </div>

                <Button 
                  variant="outline" 
                  className="w-full" 
                  onClick={() => {
                    const dealerId = data?.vehicle?.dealerId || vehicle.dealer?.id;
                    if (dealerId) {
                      router.push(`/dealers/${dealerId}`);
                    }
                  }}
                  data-testid="button-view-dealer"
                >
                  View all {getVerticalPluralName(vertical)} at this Dealership
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Vehicle Q&A Section */}
        <div className="mt-12 pt-12 border-t" data-testid="vehicle-qa-section">
          <VehicleQA vehicleId={vehicle.id} />
        </div>

        {/* Recommended Accessories Section */}
        <div className="mt-12 pt-12 border-t" data-testid="recommended-accessories-section">
          <RecommendedAccessories vertical={vertical} limit={6} />
        </div>

        {/* Similar Vehicles Section */}
        {similarVehiclesData?.vehicles && similarVehiclesData.vehicles.length > 0 && (
          <div ref={similarVehiclesRef} className="mt-12 pt-12 border-t">
            <h2 className="text-2xl font-bold mb-6">More {getFriendlyTypeName(vehicle.type, vertical)} You Might Like</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {(() => {
                // Determine the effective price for comparison (advertisedPrice takes precedence)
                const mainVehicleEffectivePrice = data?.vehicle?.advertisedPrice && parseFloat(data.vehicle.advertisedPrice) > 0
                  ? parseFloat(data.vehicle.advertisedPrice)
                  : data?.vehicle?.price && parseFloat(data.vehicle.price) > 0
                  ? parseFloat(data.vehicle.price)
                  : 0;
                
                // Sort similar vehicles by savings (biggest savings first)
                const sortedVehicles = [...similarVehiclesData.vehicles].sort((a: SimilarVehicle, b: SimilarVehicle) => {
                  const priceA = typeof a.price === 'number' ? a.price : parseFloat(a.price as any) || 0;
                  const priceB = typeof b.price === 'number' ? b.price : parseFloat(b.price as any) || 0;
                  const savingsA = mainVehicleEffectivePrice > priceA ? mainVehicleEffectivePrice - priceA : 0;
                  const savingsB = mainVehicleEffectivePrice > priceB ? mainVehicleEffectivePrice - priceB : 0;
                  return savingsB - savingsA; // Biggest savings first
                });
                
                return sortedVehicles.slice(0, showAllSimilar ? 24 : 8).map((similarVehicle: SimilarVehicle) => {
                  const vehiclePrice = parseFloat(similarVehicle.price) || 0;
                  
                  // Transform API data to VehicleCard props
                  const cardProps = {
                    id: similarVehicle.id,
                    title: similarVehicle.title || `${similarVehicle.year} ${similarVehicle.make} ${similarVehicle.model}`,
                    year: similarVehicle.year,
                    make: similarVehicle.make,
                    model: similarVehicle.model,
                    advertisedPrice: vehiclePrice, // Use advertisedPrice so VehicleCard displays the price
                    mileage: similarVehicle.mileage,
                    length: similarVehicle.length,
                    type: similarVehicle.type,
                    location: similarVehicle.dealerCity && similarVehicle.dealerState 
                      ? `${similarVehicle.dealerCity}, ${similarVehicle.dealerState}`
                      : 'Location not available',
                    dealer: similarVehicle.dealerName || 'Dealer',
                    imageUrl: similarVehicle.imageUrls?.[0] || fallbackImage,
                    imageUrls: similarVehicle.imageUrls,
                    condition: similarVehicle.condition as "new" | "used",
                    city: similarVehicle.dealerCity,
                    state: similarVehicle.dealerState,
                    comparisonPrice: mainVehicleEffectivePrice,
                    vertical: vertical,
                  };

                  return (
                    <VehicleCard key={similarVehicle.id} {...cardProps} />
                  );
                });
              })()}
            </div>
            
            {/* See More Button */}
            {!showAllSimilar && similarVehiclesData.vehicles.length > 8 && (
              <div className="flex justify-center mt-8">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setShowAllSimilar(true)}
                  data-testid="button-see-more-similar"
                  className="min-w-[200px]"
                >
                  See More ({Math.min(similarVehiclesData.vehicles.length - 8, 16)} More)
                </Button>
              </div>
            )}
          </div>
        )}

        {/* SEO Navigation Sections */}
        <div className="mt-16 pt-12 border-t">
          <Accordion type="single" collapsible className="w-full" data-testid="seo-accordion">
            {/* Popular Searches - Contextual to Vehicle */}
            <AccordionItem value="popular" data-testid="seo-section-popular">
              <AccordionTrigger className="text-left font-semibold text-lg hover:no-underline">
                Popular Searches
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-sm pt-2">
                {(() => {
                  const searches: Array<{ url: string; label: string }> = [];
                  const typeName = getFriendlyTypeName(vehicle.type, vertical);
                  const encodedType = encodeURIComponent(vehicle.type);
                  const encodedMake = encodeURIComponent(vehicle.make);
                  const pluralName = verticalPluralNames[vertical] || 'Vehicles';
                  
                  // 1. Same vehicle type
                  searches.push({
                    url: `/${vertical}/search?type=${encodedType}`,
                    label: typeName
                  });
                  
                  // 2. Same make (all types)
                  searches.push({
                    url: `/${vertical}/search?make=${encodedMake}`,
                    label: `${vehicle.make} ${pluralName}`
                  });
                  
                  // 3. Same make + same type
                  searches.push({
                    url: `/${vertical}/search?type=${encodedType}&make=${encodedMake}`,
                    label: `${vehicle.make} ${typeName}`
                  });
                  
                  // 4. Same condition + same type
                  if (vehicle.condition) {
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&condition=${vehicle.condition}`,
                      label: `${vehicle.condition === 'new' ? 'New' : 'Used'} ${typeName}`
                    });
                  }
                  
                  // 5. Similar price range (round to nearest tier)
                  if (vehicle.price > 0) {
                    const priceTiers = [50000, 100000, 150000, 200000, 250000];
                    const nearestTier = priceTiers.find(tier => vehicle.price <= tier) || priceTiers[priceTiers.length - 1];
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&maxPrice=${nearestTier}`,
                      label: `${typeName} Under $${(nearestTier / 1000).toFixed(0)}k`
                    });
                  }
                  
                  // 6. Similar year range
                  if (vehicle.year) {
                    const minYear = Math.max(2015, vehicle.year - 2);
                    const maxYear = vehicle.year + 2;
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&minYear=${minYear}&maxYear=${maxYear}`,
                      label: `${minYear}-${maxYear} ${typeName}`
                    });
                  }
                  
                  // 7. Similar length (if available) - RV specific
                  if (vertical === 'rv' && vehicle.length) {
                    const lengthTiers = [20, 25, 30, 35, 40];
                    const nearestLength = lengthTiers.find(tier => vehicle.length <= tier) || lengthTiers[lengthTiers.length - 1];
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&maxLength=${nearestLength}`,
                      label: `${typeName} Under ${nearestLength}ft`
                    });
                  }
                  
                  // 8. Same make + same condition
                  if (vehicle.condition) {
                    searches.push({
                      url: `/${vertical}/search?make=${encodedMake}&condition=${vehicle.condition}`,
                      label: `${vehicle.condition === 'new' ? 'New' : 'Used'} ${vehicle.make}`
                    });
                  }
                  
                  // 9. Nearby location (if dealer city/state available)
                  if (vehicle.dealer.city && vehicle.dealer.state) {
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&dealerLocation=${encodeURIComponent(vehicle.dealer.state)}`,
                      label: `${typeName} in ${vehicle.dealer.state}`
                    });
                  }
                  
                  // 10. Similar sleeps capacity (if available) - RV specific
                  if (vertical === 'rv' && vehicle.sleeps && vehicle.sleeps > 0) {
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&minSleeps=${vehicle.sleeps}`,
                      label: `${typeName} Sleeps ${vehicle.sleeps}+`
                    });
                  }
                  
                  // 11. Same make + similar price
                  if (vehicle.price > 0) {
                    const priceTiers = [50000, 100000, 150000, 200000];
                    const nearestTier = priceTiers.find(tier => vehicle.price <= tier) || priceTiers[priceTiers.length - 1];
                    searches.push({
                      url: `/${vertical}/search?make=${encodedMake}&maxPrice=${nearestTier}`,
                      label: `${vehicle.make} Under $${(nearestTier / 1000).toFixed(0)}k`
                    });
                  }
                  
                  // 12. All same type in dealer's state
                  if (vehicle.dealer.state) {
                    searches.push({
                      url: `/${vertical}/search?type=${encodedType}&dealerLocation=${encodeURIComponent(vehicle.dealer.state)}`,
                      label: `All ${typeName} in ${vehicle.dealer.state}`
                    });
                  }
                  
                  return searches.slice(0, 24).map((search, idx) => (
                    <Link 
                      key={idx}
                      href={search.url} 
                      className="inline-block px-4 py-2 rounded-full text-sm font-medium text-primary hover-elevate active-elevate-2 transition-colors"
                      style={{ backgroundColor: '#EBF5FE', border: '1px solid #EBF5FE' }}
                      data-testid={`link-popular-${idx + 1}`}
                    >
                      {search.label}
                    </Link>
                  ));
                })()}
                </div>
            </AccordionContent>
          </AccordionItem>

            {/* Browse by Type - Vertical Specific */}
            <AccordionItem value="types" data-testid="seo-section-types">
              <AccordionTrigger className="text-left font-semibold text-lg hover:no-underline">
                Browse by {verticalDisplayNames[vertical] || 'Vehicle'} Type
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-sm pt-2">
                  {(verticalTypes[vertical] || verticalTypes.rv).map((item, idx) => {
                    const count = filterCountsData?.vehicleTypes?.[item.type] || 0;
                    return (
                      <Link 
                        key={idx}
                        href={`/${vertical}/search?type=${encodeURIComponent(item.type)}`}
                        className="inline-block px-4 py-2 rounded-full text-sm font-medium text-primary hover-elevate active-elevate-2 transition-colors"
                        style={{ backgroundColor: '#EBF5FE', border: '1px solid #EBF5FE' }}
                        data-testid={`link-type-${idx + 1}`}
                      >
                        {item.label} {count > 0 && <span className="text-muted-foreground">({count.toLocaleString()})</span>}
                      </Link>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Browse by Make - Vertical Specific */}
            <AccordionItem value="makes" data-testid="seo-section-makes">
              <AccordionTrigger className="text-left font-semibold text-lg hover:no-underline">
                Browse {verticalPluralNames[vertical] || 'Vehicles'} by Make
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-sm pt-2">
                  {(verticalMakes[vertical] || verticalMakes.rv).map((make, idx) => {
                    const count = filterCountsData?.makes?.[make] || 0;
                    return (
                      <Link 
                        key={idx}
                        href={`/${vertical}/search?make=${encodeURIComponent(make)}`}
                        className="inline-block px-4 py-2 rounded-full text-sm font-medium text-primary hover-elevate active-elevate-2 transition-colors"
                        style={{ backgroundColor: '#EBF5FE', border: '1px solid #EBF5FE' }}
                        data-testid={`link-make-${idx + 1}`}
                      >
                        {make} {count > 0 && <span className="text-muted-foreground">({count.toLocaleString()})</span>}
                      </Link>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Browse by State - Vertical Specific */}
            <AccordionItem value="states" data-testid="seo-section-states">
              <AccordionTrigger className="text-left font-semibold text-lg hover:no-underline">
                Browse {verticalPluralNames[vertical] || 'Vehicles'} by State
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-sm pt-2">
                  {[
                    'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
                    'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
                    'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana',
                    'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
                    'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
                    'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma',
                    'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee',
                    'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'
                  ].map((state, idx) => {
                    const count = filterCountsData?.states?.[state] || 0;
                    return (
                      <Link 
                        key={idx}
                        href={`/${vertical}/search?dealerLocation=${encodeURIComponent(state)}`}
                        className="inline-block px-4 py-2 rounded-full text-sm font-medium text-primary hover-elevate active-elevate-2 transition-colors"
                        style={{ backgroundColor: '#EBF5FE', border: '1px solid #EBF5FE' }}
                        data-testid={`link-state-${idx + 1}`}
                      >
                        {state} {count > 0 && <span className="text-muted-foreground">({count.toLocaleString()})</span>}
                      </Link>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>
        </Accordion>
      </div>
      </main>

      {/* Sticky Compare Bar */}
      {compareList.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg z-50">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <GitCompare className="w-5 h-5 text-primary" />
                <span className="font-semibold">
                  Compare ({compareList.length}/4)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button 
                  onClick={goToComparison}
                  disabled={compareList.length < 2}
                  className="text-white border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                  style={{ backgroundColor: '#F8981D' }}
                  data-testid="button-go-to-comparison"
                >
                  Compare Now
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setCompareList([]);
                    saveCompareList([]);
                    window.dispatchEvent(new Event('storage'));
                  }}
                  data-testid="button-clear-compare"
                >
                  Clear All
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox - Simple full-screen overlay (no Dialog component) */}
      {lightboxOpen && (
        <div 
          className="fixed inset-0 z-[99999] bg-black flex flex-col"
          data-testid="lightbox-dialog"
        >
          {/* Header with title and close button */}
          <div className="bg-gray-900 border-b border-gray-700 px-4 py-3 flex items-center justify-between shrink-0">
            <h2 className="text-white text-sm sm:text-lg font-bold truncate flex-1 mr-4">
              {vehicle.year} {vehicle.make} {vehicle.model}
              {vehicle.floorplan && <span className="ml-2 text-gray-400">{vehicle.floorplan}</span>}
            </h2>
            <button
              onClick={() => {
                setLightboxOpen(false);
                setLightboxFormOpen(false);
              }}
              className="bg-white/20 rounded-full p-2 hover:bg-white/30 transition-colors"
              data-testid="button-close-lightbox"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>

          {/* Main Content Area - Desktop: side by side, Mobile: stacked */}
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* Image Section - Left side on desktop */}
            <div className="flex-1 flex flex-col min-h-0 min-w-0">
              {/* Main Image Area */}
              <div 
                className="flex-1 relative flex items-center justify-center overflow-hidden bg-black"
                style={{ touchAction: 'pan-y pinch-zoom' }}
                onTouchStart={handleLightboxTouchStart}
                onTouchMove={handleLightboxTouchMove}
                onTouchEnd={handleLightboxTouchEnd}
              >
                {(() => {
                  const safeIndex = Math.min(lightboxImageIndex, images.length - 1);
                  const rawImageUrl = images[safeIndex];
                  const optimizedUrl = rawImageUrl ? (getOptimizedImageUrl(rawImageUrl, 'full') || rawImageUrl) : fallbackImage;
                  const displayUrl = optimizedUrl || fallbackImage;
                  return (
                    <img
                      src={displayUrl}
                      alt={`Vehicle image ${safeIndex + 1}`}
                      className="max-w-full max-h-full w-auto h-auto object-contain pointer-events-none select-none"
                      style={{ touchAction: 'none' }}
                      draggable={false}
                      loading="eager"
                      decoding="async"
                      data-testid="lightbox-main-image"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (rawImageUrl && target.src !== rawImageUrl && target.src !== fallbackImage) {
                          target.src = rawImageUrl;
                        } else if (target.src !== fallbackImage) {
                          target.src = fallbackImage;
                        }
                      }}
                    />
                  );
                })()}
                
                {/* Navigation Arrows */}
                <button
                  onClick={prevLightboxImage}
                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-gray-800/90 rounded-full p-3 shadow-lg z-10 hover:bg-white transition-colors"
                  data-testid="button-prev-lightbox"
                >
                  <ChevronLeft className="w-6 h-6 text-black dark:text-white" />
                </button>
                <button
                  onClick={nextLightboxImage}
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-gray-800/90 rounded-full p-3 shadow-lg z-10 hover:bg-white transition-colors"
                  data-testid="button-next-lightbox"
                >
                  <ChevronRight className="w-6 h-6 text-black dark:text-white" />
                </button>

                {/* Image Counter */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-1.5 rounded-full text-sm font-medium">
                  {lightboxImageIndex + 1} / {images.length}
                </div>
              </div>

              {/* Thumbnail Strip - Extra padding at bottom for mobile sticky menu */}
              <div className="bg-black border-t border-white/10 p-2 pb-20 sm:pb-2 lg:pb-2 shrink-0">
                <div 
                  className="flex gap-2 overflow-x-auto pb-1 justify-start lg:justify-center"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}
                >
                  {images.map((img: string, idx: number) => {
                    const thumbUrl = img ? (getOptimizedImageUrl(img, 'thumbnail') || img) : fallbackImage;
                    return (
                      <button
                        key={idx}
                        onClick={() => setLightboxImageIndex(idx)}
                        className={`flex-shrink-0 w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded overflow-hidden border-2 transition-all ${
                          idx === lightboxImageIndex 
                            ? "border-white" 
                            : "border-white/30 opacity-60 hover:opacity-80"
                        }`}
                        data-testid={`lightbox-thumbnail-${idx}`}
                      >
                        <img 
                          src={thumbUrl} 
                          alt={`Thumbnail ${idx + 1}`} 
                          className="w-full h-full object-cover"
                          loading="lazy"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (img && target.src !== img && target.src !== fallbackImage) {
                              target.src = img;
                            } else if (target.src !== fallbackImage) {
                              target.src = fallbackImage;
                            }
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Request Info Form - Desktop Only (right side) - Full contact form */}
            <div className="hidden lg:flex lg:w-[420px] xl:w-[480px] bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-white/10 flex-col shrink-0">
              <div className="p-6 flex-1 overflow-y-auto">
                <h3 className="text-xl font-bold mb-1">Request Information</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Fill out the form below and the dealer will contact you soon.
                </p>
                
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="lightbox-contact-name">Name *</Label>
                    <Input
                      id="lightbox-contact-name"
                      placeholder="Your full name"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      required
                      data-testid="input-lightbox-contact-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lightbox-contact-email">Email *</Label>
                    <Input
                      id="lightbox-contact-email"
                      type="email"
                      placeholder="your.email@example.com"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      required
                      data-testid="input-lightbox-contact-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lightbox-contact-message">Message</Label>
                    <Textarea
                      id="lightbox-contact-message"
                      placeholder="I'm interested in this vehicle..."
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      rows={3}
                      data-testid="input-lightbox-contact-message"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    disabled={contactMutation.isPending}
                    className="w-full"
                    data-testid="button-lightbox-submit-request"
                  >
                    {contactMutation.isPending ? "Sending..." : "Send Request"}
                  </Button>
                </form>

                {/* Dealer Info */}
                {dealer && (
                  <div className="mt-6 pt-6 border-t">
                    <div className="flex items-center gap-3 mb-3">
                      <Building2 className="w-5 h-5 text-muted-foreground" />
                      <span className="font-medium">{dealer.name}</span>
                    </div>
                    {dealer.phone && (
                      <a 
                        href={`tel:${dealer.phone}`}
                        className="flex items-center gap-3 text-primary hover:underline"
                      >
                        <Phone className="w-5 h-5" />
                        <span>{dealer.phone}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Market Insights Modal */}
      <Dialog open={marketInsightsOpen} onOpenChange={setMarketInsightsOpen}>
        <DialogContent className="w-screen h-screen max-w-screen max-h-screen rounded-none p-0 sm:w-auto sm:h-auto sm:max-w-4xl sm:max-h-[90vh] sm:rounded-lg sm:p-6 flex flex-col" data-testid="market-insights-modal">
          <div className="p-4 sm:p-0 flex-shrink-0">
            <DialogHeader>
              <DialogTitle className="text-xl sm:text-2xl font-bold flex items-center gap-2">
                <div className="bg-green-600 dark:bg-green-500 rounded-full p-2">
                  <TrendingDown className="w-5 h-5 text-white" />
                </div>
                Market Insights
              </DialogTitle>
              <DialogDescription className="text-sm">
                See how this vehicle compares to similar listings in the market
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="px-4 sm:px-0 flex-1 overflow-y-auto overflow-x-hidden">
            {marketInsightsLoading ? (
              <div className="py-12 text-center">
                <div className="text-lg mb-2">Loading market insights...</div>
                <div className="text-sm text-muted-foreground">Analyzing comparable vehicles</div>
              </div>
            ) : marketInsightsData?.marketStats ? (
              <div className="space-y-4 sm:space-y-6">
                {/* Key Insight - Hero Section */}
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 rounded-lg p-4 sm:p-6 border-2 border-green-200 dark:border-green-800">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div className="bg-green-600 dark:bg-green-500 rounded-full p-2 sm:p-3 flex-shrink-0">
                      <DollarSign className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg sm:text-xl font-bold text-green-700 dark:text-green-300 mb-1 sm:mb-2">
                        Great Deal - Save {formatCurrency(marketInsightsData.marketStats.savingsAmount || 0)}
                      </h3>
                      <p className="text-sm sm:text-base text-green-600 dark:text-green-400 leading-relaxed">
                        This {marketInsightsData.vehicle?.year} {marketInsightsData.vehicle?.type} is priced{' '}
                        <span className="font-bold">{formatCurrency(marketInsightsData.marketStats.savingsAmount || 0)} below</span>{' '}
                        what most buyers are paying for similar {marketInsightsData.vehicle?.condition} {marketInsightsData.vehicle?.type}s in the same year range. 
                        That's a genuine market advantage!
                      </p>
                    </div>
                  </div>
                </div>

                {/* Market Statistics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardContent className="pt-4 sm:pt-6">
                      <div className="text-center">
                        <div className="text-xl sm:text-2xl font-bold text-primary">
                          {Math.round(marketInsightsData.marketStats.percentBelowMarket || 0)}%
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Below Median</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardContent className="pt-4 sm:pt-6">
                      <div className="text-center">
                        <div className="text-xl sm:text-2xl font-bold">
                          {formatCurrency(marketInsightsData.marketStats.medianPrice || 0)}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Market Median</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardContent className="pt-4 sm:pt-6">
                      <div className="text-center">
                        <div className="text-xl sm:text-2xl font-bold text-green-600 dark:text-green-400">
                          {(marketInsightsData.marketStats.similarCount || 0).toLocaleString()}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Similar Vehicles</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-[#FCFCFC] dark:bg-card">
                    <CardContent className="pt-4 sm:pt-6">
                      <div className="text-center">
                        <div className="text-xs sm:text-sm font-bold">
                          {formatCurrency(marketInsightsData.marketStats.minPrice || 0)} - {formatCurrency(marketInsightsData.marketStats.maxPrice || 0)}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Price Range</div>
                      </div>
                    </CardContent>
                  </Card>
              </div>

                {/* Comparison Table */}
                <div>
                  <h4 className="font-semibold text-base sm:text-lg mb-3">Sample of Similar Vehicles</h4>
                  <div className="border rounded-lg overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/20">
                          <TableHead className="min-w-[200px]">Vehicle</TableHead>
                          <TableHead className="text-right whitespace-nowrap">Year</TableHead>
                          <TableHead className="text-right whitespace-nowrap">Price</TableHead>
                          <TableHead className="text-right whitespace-nowrap">vs. This Vehicle</TableHead>
                        </TableRow>
                      </TableHeader>
                    <TableBody>
                        {marketInsightsData.similarVehicles.map((v, idx) => (
                          <TableRow key={v.id} className={idx % 2 === 0 ? 'bg-muted/20' : ''}>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2 sm:gap-4">
                                {v.imageUrl && (
                                  <div className="w-16 h-12 sm:w-24 sm:h-16 flex-shrink-0 overflow-hidden rounded border border-border bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                                    <img 
                                      src={v.imageUrl} 
                                      alt={v.title}
                                      className="max-w-full max-h-full w-auto h-auto object-contain"
                                      onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        if (target.src !== fallbackImage) {
                                          target.src = fallbackImage;
                                        }
                                      }}
                                    />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-medium text-sm sm:text-base">{v.make} {v.model}{v.floorplan ? ` ${v.floorplan.toUpperCase()}` : ''}</div>
                                  <div className="text-xs text-muted-foreground truncate hidden sm:block">{v.title}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-right text-sm">{v.year}</TableCell>
                            <TableCell className="text-right font-medium text-sm sm:text-base whitespace-nowrap">
                              {formatCurrency(v.price)}
                            </TableCell>
                            <TableCell className="text-right text-sm sm:text-base">
                              {v.priceDiff > 0 ? (
                                <span className="text-red-600 dark:text-red-400 font-medium whitespace-nowrap">
                                  +{formatCurrency(Math.abs(v.priceDiff))}
                                </span>
                              ) : v.priceDiff < 0 ? (
                                <span className="text-green-600 dark:text-green-400 font-medium whitespace-nowrap">
                                  -{formatCurrency(Math.abs(v.priceDiff))}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">Same</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <p className="text-xs text-muted-foreground mt-3 text-center">
                    Showing {marketInsightsData.similarVehicles?.length || 0} of {marketInsightsData.marketStats.similarCount || 0} similar vehicles
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center">
                <div className="text-lg mb-2">No market insights available</div>
                <div className="text-sm text-muted-foreground">Unable to load market comparison data</div>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-0 flex-shrink-0 border-t sm:border-t-0 bg-background">
            <DialogFooter>
              <Button onClick={() => setMarketInsightsOpen(false)} className="w-full sm:w-auto" data-testid="button-close-market-insights">
                Close
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Back to All Results Link */}
      <div className="max-w-7xl mx-auto px-4 py-12 mt-12 border-t">
        <div className="flex justify-center">
          <Link href={`/${routeVertical}/search`}>
            <Button variant="outline" size="lg" data-testid="button-back-to-results">
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back to All Results
            </Button>
          </Link>
        </div>
      </div>

      {/* Mobile Sticky Bottom Bar - Request Info */}
      {!isSignupPromptOpen && !requestInfoDialogOpen && !viewAllFeaturesOpen && !buildMyDealOpen && !learnMoreOpen && !preQualifyOpen && !marketInsightsOpen && !descriptionModalOpen && !viewAllStandardOpen && !viewAllOptionalOpen && !appointmentModalOpen && !shareModalOpen && (
      <div className={`lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-border shadow-lg ${lightboxOpen ? 'z-[100000]' : 'z-[9999]'}`}>
        <div className="max-w-7xl mx-auto px-4 py-3 pb-[env(safe-area-inset-bottom,12px)]">
          <div className="flex gap-2">
            <Button 
              className="flex-1 text-white focus-visible:ring-0 focus-visible:ring-offset-0 border-0"
              size="lg"
              style={{ backgroundColor: '#F8981D' }}
              onClick={() => setBuildMyDealOpen(true)}
              data-testid="button-mobile-sticky-build-deal"
            >
              <DollarSign className="w-5 h-5 mr-1" />
              Build My Deal
            </Button>
            <Button 
              className="flex-1"
              size="lg"
              onClick={() => setRequestInfoDialogOpen(true)}
              data-testid="button-mobile-sticky-request-info"
            >
              <Mail className="w-5 h-5 mr-1" />
              Request Info
            </Button>
          </div>
        </div>
      </div>
      )}

      {/* Spacer for mobile sticky bottom bar */}
      {!isSignupPromptOpen && !requestInfoDialogOpen && !viewAllFeaturesOpen && !buildMyDealOpen && !learnMoreOpen && !preQualifyOpen && !marketInsightsOpen && !descriptionModalOpen && !viewAllStandardOpen && !viewAllOptionalOpen && !appointmentModalOpen && !shareModalOpen && <div className="lg:hidden h-20" />}

      <BackToTop />

      {/* View All Features Modal */}
      <Dialog open={viewAllFeaturesOpen} onOpenChange={setViewAllFeaturesOpen}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[80vh] sm:max-w-4xl sm:rounded-lg overflow-y-auto" data-testid="dialog-view-all-features">
          <DialogHeader>
            <DialogTitle>All Features & Amenities ({vehicle.features.length})</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0 py-4">
            {vehicle.features.map((feature: string, idx: number) => {
              const cleanFeature = cleanupText(feature);
              if (!cleanFeature) return null;
              
              return (
                <div key={idx} className="flex items-start py-0.5 gap-1.5 pl-2">
                  <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                  <span className="text-sm text-muted-foreground">{cleanFeature}</span>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button onClick={() => setViewAllFeaturesOpen(false)} data-testid="button-close-features-modal">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View All Standard Features Modal */}
      <Dialog open={viewAllStandardOpen} onOpenChange={setViewAllStandardOpen}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[80vh] sm:max-w-4xl sm:rounded-lg overflow-y-auto" data-testid="dialog-view-all-standard">
          <DialogHeader>
            <DialogTitle>All Standard Features ({vehicle.standardFeatures.length})</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0 py-4">
            {vehicle.standardFeatures.map((feature: string, idx: number) => {
              const cleanFeature = cleanupText(feature);
              if (!cleanFeature) return null;
              
              return (
                <div key={idx} className="flex items-start py-0.5 gap-1.5 pl-2">
                  <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                  <span className="text-sm text-muted-foreground">{cleanFeature}</span>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button onClick={() => setViewAllStandardOpen(false)} data-testid="button-close-standard-modal">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View All Optional Features Modal */}
      <Dialog open={viewAllOptionalOpen} onOpenChange={setViewAllOptionalOpen}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[80vh] sm:max-w-4xl sm:rounded-lg overflow-y-auto" data-testid="dialog-view-all-optional">
          <DialogHeader>
            <DialogTitle>All Optional Features ({vehicle.optionalFeatures.length})</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0 py-4">
            {vehicle.optionalFeatures.map((feature: string, idx: number) => {
              const cleanFeature = cleanupText(feature);
              if (!cleanFeature) return null;
              
              return (
                <div key={idx} className="flex items-start py-0.5 gap-1.5 pl-2">
                  <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-600 mt-0.5" />
                  <span className="text-sm text-muted-foreground">{cleanFeature}</span>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button onClick={() => setViewAllOptionalOpen(false)} data-testid="button-close-optional-modal">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Info Dialog */}
      <Dialog open={requestInfoDialogOpen} onOpenChange={setRequestInfoDialogOpen}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded-lg overflow-y-auto" data-testid="dialog-request-info" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Request Information</DialogTitle>
            <DialogDescription>
              Fill out the form below and the dealer will contact you soon.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleContactSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="contact-name">Name *</Label>
              <Input
                id="contact-name"
                placeholder="Your full name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
                data-testid="input-contact-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-email">Email *</Label>
              <Input
                id="contact-email"
                type="email"
                placeholder="your.email@example.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                required
                data-testid="input-contact-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-message">Message</Label>
              <Textarea
                id="contact-message"
                placeholder="I'm interested in this vehicle..."
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                rows={4}
                data-testid="input-contact-message"
              />
            </div>
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setRequestInfoDialogOpen(false)}
                data-testid="button-cancel-request"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={contactMutation.isPending}
                data-testid="button-submit-request"
              >
                {contactMutation.isPending ? "Sending..." : "Send Request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Build My Deal Modal */}
      {vehicle && dealer && (
        <BuildMyDeal 
          open={buildMyDealOpen}
          onOpenChange={setBuildMyDealOpen}
          vehicle={vehicle}
          dealer={dealer}
        />
      )}

      {/* Appointment Booking Modal */}
      {vehicle?.dealer?.id && (
        <AppointmentBookingModal
          open={appointmentModalOpen}
          onOpenChange={setAppointmentModalOpen}
          dealerId={vehicle.dealer.id}
          dealerName={vehicle.dealer.name}
          vehicleId={vehicleId}
          vehicleTitle={vehicle.title}
        />
      )}

      {/* Share Vehicle Modal */}
      {vehicle && (
        <ShareVehicleModal
          open={shareModalOpen}
          onOpenChange={setShareModalOpen}
          vehicle={{
            title: vehicle.title,
            year: vehicle.year,
            make: vehicle.make,
            model: vehicle.model,
            price: vehicle.price,
            mileage: vehicle.mileage,
            condition: vehicle.condition,
            dealerName: vehicle.dealer?.name,
            dealerCity: vehicle.dealer?.city,
            dealerState: vehicle.dealer?.state,
            imageUrl: images[0],
            url: typeof window !== 'undefined' ? window.location.href : '',
          }}
        />
      )}

      {/* Chat Widget */}
      {vehicle?.dealer?.id && (
        <ChatWidget
          dealerId={vehicle.dealer.id}
          dealerName={vehicle.dealer.name}
          vehicleId={vehicleId}
          vehicleTitle={vehicle.title}
        />
      )}

      {/* Pre-Qualification Modal */}
      {vehicle && (
        <PreQualificationModal
          open={preQualifyOpen}
          onOpenChange={setPreQualifyOpen}
          vehicleTitle={vehicle.title}
          vehiclePrice={vehicle.price}
        />
      )}

      {/* Learn More About Pre-Qualification Dialog */}
      <Dialog open={learnMoreOpen} onOpenChange={setLearnMoreOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-primary" />
              About Pre-Qualification
            </DialogTitle>
            <DialogDescription>
              Understand how our pre-qualification process works
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-3">
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-bold text-primary">1</span>
                </div>
                <div>
                  <h4 className="font-semibold">No Credit Impact</h4>
                  <p className="text-sm text-muted-foreground">Pre-qualification uses a soft credit check that won't affect your credit score.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-bold text-primary">2</span>
                </div>
                <div>
                  <h4 className="font-semibold">See Personalized Rates</h4>
                  <p className="text-sm text-muted-foreground">Get estimated APR and monthly payment options based on your credit profile.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-bold text-primary">3</span>
                </div>
                <div>
                  <h4 className="font-semibold">Multiple Lender Options</h4>
                  <p className="text-sm text-muted-foreground">Compare offers from our network of trusted lending partners to find the best fit.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-bold text-primary">4</span>
                </div>
                <div>
                  <h4 className="font-semibold">Quick & Easy</h4>
                  <p className="text-sm text-muted-foreground">The process takes just a few minutes and you'll receive results instantly.</p>
                </div>
              </div>
            </div>
            <Separator />
            <p className="text-xs text-muted-foreground">
              Pre-qualification is not a guarantee of financing. Final terms are subject to verification and lender approval. Rates and terms may vary based on creditworthiness, vehicle, and other factors.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLearnMoreOpen(false)}>
              Close
            </Button>
            <Button 
              className="text-white" 
              style={{ backgroundColor: '#0066cc' }}
              onClick={() => {
                setLearnMoreOpen(false);
                setPreQualifyOpen(true);
              }}
            >
              Get Pre-Qualified
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
