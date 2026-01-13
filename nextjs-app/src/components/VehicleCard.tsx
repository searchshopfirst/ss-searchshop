"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MapPin, Ruler, Heart, Star, TrendingUp, TrendingDown, Info, Clock, Phone, Bookmark, GitCompare, ChevronLeft, ChevronRight, Share2, ArrowDown, Mail, Camera, BadgeCheck, Bell, Monitor, Link2, X, MoreVertical } from "lucide-react";
import { SiFacebook, SiX } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@/hooks/use-user";
import { formatCurrency, cleanVehicleTitle } from "@/lib/utils";
import classAImage from '@assets/generated_images/Class_A_RV_listing_5dce9415.png';
import classBImage from '@assets/generated_images/Class_B_camper_van_e4f9e505.png';
import fifthWheelImage from '@assets/generated_images/Fifth_wheel_RV_listing_1fdb1d21.png';
import travelTrailerImage from '@assets/generated_images/Travel_trailer_RV_listing_133b0a1f.png';
import genericRVImage from '@assets/generated_images/RV_hero_banner_image_4cdb1747.png';
import { sortImagesByPriority, filterValidImages } from '@/lib/image-utils';
import { MobileLightbox } from './MobileLightbox';

import { getOptimizedImageUrl, isValidImageUrl, getResponsiveImageSrcSet, getImageSizes, type ImageSize } from '@/lib/imageUtils';
import { useSignupPrompt } from '@/contexts/signup-prompt-context';

// ImageKit CDN failure detection and reporting
const reportedFailuresCache = new Set<string>();

function extractDomain(url: string): string | null {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch {
    return null;
  }
}

function reportImageKitFailure(originalUrl: string, domain: string, errorType: string = 'cdn_proxy_failed') {
  // Deduplicate reports per domain per minute
  const cacheKey = `${domain}-${Date.now() - (Date.now() % 60000)}`;
  if (reportedFailuresCache.has(cacheKey)) return;
  reportedFailuresCache.add(cacheKey);
  
  // Fire and forget - don't block on this
  fetch("/api/admin/imagekit-failures", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      originalUrl,
      domain,
      errorType,
      timestamp: new Date().toISOString(),
    }),
  }).catch(() => {
    // Silently ignore reporting errors
  });
}

// Generate LQIP (Low Quality Image Placeholder) URL for blur-up effect
const getLqipUrl = (url: string): string => {
  if (!isValidImageUrl(url)) return '';
  return getOptimizedImageUrl(url, 'lqip');
};

// Track domains known to fail with ImageKit CDN - use direct URL instead
const cdnFailedDomainsCache = new Set<string>();

// Wrapper for backward compatibility - with CDN bypass for known-failing domains
const getProxiedImageUrl = (url: string, size: 'full' | 'thumb' = 'full'): string => {
  // If this is a local URL, return as-is
  if (!url || url.startsWith('/') || url.startsWith('data:')) {
    return url;
  }
  
  // Check if this domain has failed CDN proxy before - use direct URL
  try {
    const domain = new URL(url).hostname;
    if (cdnFailedDomainsCache.has(domain)) {
      return url; // Return direct URL, skip CDN
    }
  } catch {
    // Invalid URL, let it through
  }
  
  const sizeMap: Record<string, ImageSize> = { full: 'card', thumb: 'thumbnail' };
  return getOptimizedImageUrl(url, sizeMap[size] || 'card');
};

// Mark a domain as CDN-failed so future images use direct URLs
const markDomainCdnFailed = (url: string): void => {
  try {
    const domain = new URL(url).hostname;
    cdnFailedDomainsCache.add(domain);
  } catch {
    // Ignore invalid URLs
  }
};

// Vertical-specific fallback images - use local assets that don't require CDN
const verticalFallbacks: Record<string, string> = {
  rv: typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src,
  boat: typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src,
  cycle: typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src,
  atv: typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src,
  auto: typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src,
  snowmobile: typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src,
};

// Determine appropriate fallback image based on vertical and vehicle type
const getFallbackImage = (
  vertical: string = 'rv',
  title: string, 
  description?: string, 
  floorplan?: string
): string => {
  const searchText = [title, description, floorplan].filter(Boolean).join(' ').toLowerCase();
  
  // RV-specific fallback logic
  if (vertical === 'rv') {
    const classAUrl = typeof classAImage === 'string' ? classAImage : classAImage.src;
    const classBUrl = typeof classBImage === 'string' ? classBImage : classBImage.src;
    const fifthWheelUrl = typeof fifthWheelImage === 'string' ? fifthWheelImage : fifthWheelImage.src;
    const travelTrailerUrl = typeof travelTrailerImage === 'string' ? travelTrailerImage : travelTrailerImage.src;
    const genericRVUrl = typeof genericRVImage === 'string' ? genericRVImage : genericRVImage.src;
    
    if (searchText.includes('class c') || searchText.includes('classc')) {
      return classAUrl; // Use Class A for Class C (similar enough)
    }
    if (searchText.includes('class b') || searchText.includes('classb') || searchText.includes('van')) {
      return classBUrl;
    }
    if (searchText.includes('class a') || searchText.includes('classa')) {
      return classAUrl;
    }
    if (searchText.includes('fifth wheel') || searchText.includes('5th wheel') || searchText.includes('fifthwheel')) {
      return fifthWheelUrl;
    }
    if (searchText.includes('travel trailer') || searchText.includes('trailer')) {
      return travelTrailerUrl;
    }
    if (searchText.includes('toy hauler')) {
      return travelTrailerUrl; // Toy haulers are usually travel trailers
    }
    return genericRVUrl;
  }
  
  // For other verticals, use vertical-specific placeholder images
  return verticalFallbacks[vertical] || verticalFallbacks.rv;
};

// Helper functions for compare list
const getCompareList = (): string[] => {
  const stored = localStorage.getItem('compareVehicles');
  return stored ? JSON.parse(stored) : [];
};

const saveCompareList = (list: string[]) => {
  localStorage.setItem('compareVehicles', JSON.stringify(list));
};

// Helper functions for saved vehicles (localStorage)
const getSavedVehiclesList = (): string[] => {
  const stored = localStorage.getItem('savedVehicles');
  return stored ? JSON.parse(stored) : [];
};

const saveSavedVehiclesList = (list: string[]) => {
  localStorage.setItem('savedVehicles', JSON.stringify(list));
};

// Helper function to determine if a vehicle is motorized (has an engine and mileage)
const isMotorizedVehicle = (vertical: string, type?: string, title?: string): boolean => {
  // For RVs, check if it's a motorized type
  if (vertical === 'rv') {
    const searchText = [type, title].filter(Boolean).join(' ').toLowerCase();
    
    // Non-motorized/towable RVs (these should NOT show mileage)
    const towableTypes = [
      'travel trailer',
      'fifth wheel',
      '5th wheel',
      'toy hauler',
      'pop-up',
      'pop up',
      'popup',
      'teardrop',
      'tent trailer',
      'folding trailer',
      'expandable trailer'
    ];
    
    // Check if it matches any towable type
    const isTowable = towableTypes.some(towableType => searchText.includes(towableType));
    if (isTowable) {
      return false;
    }
    
    // Motorized RVs (these SHOULD show mileage)
    const motorizedTypes = [
      'class a',
      'class b',
      'class c',
      'motorhome',
      'motor home',
      'camper van',
      'van conversion'
    ];
    
    // If it explicitly matches a motorized type, return true
    const isMotorized = motorizedTypes.some(motorizedType => searchText.includes(motorizedType));
    if (isMotorized) {
      return true;
    }
    
    // Default to showing mileage for RVs if type is unclear
    return true;
  }
  
  // For boats, cycles, ATVs, autos, snowmobiles - always show mileage/hours
  return true;
};

import { ShareVehicleModal } from "./ShareVehicleModal";

interface VehicleCardProps {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  advertisedPrice?: number;
  retailPrice?: number;
  monthlyPayment?: number;
  mileage?: number;
  length?: number;
  floorplan?: string;
  description?: string;
  location: string;
  dealer: string;
  dealerId?: string;
  dealerPhone?: string;
  imageUrl: string;
  imageUrls?: string[];
  city?: string;
  state?: string;
  distance?: number;
  vertical?: string;
  type?: string; // Vehicle type (e.g., "Travel Trailer", "Class A", etc.)
  featured?: string;
  condition?: "new" | "used";
  status?: string;
  soldDate?: Date | string | null;
  isNewListing?: boolean;
  rating?: number;
  priceComparison?: {
    percentage: number;
    type: "above" | "below";
  };
  marketComparison?: {
    marketMedian: number;
    similarCount: number;
    savingsAmount: number;
    percentBelowMarket: number;
    isGoodDeal: boolean;
    dealTier?: "exceptional" | "great" | "good" | null;
  };
  daysAvailable?: number;
  buildMyDeal?: boolean;
  createdAt?: string;
  comparisonPrice?: number; // Price of the main vehicle for comparison
  source?: string; // 'dealer' or 'private_seller'
  packageTier?: string; // For private seller listings
  compact?: boolean; // Hide Request Info and Compare buttons
  dealerIsVerified?: boolean; // Verified dealer with confirmed inventory
  priority?: boolean; // Load image with high priority (for above-fold cards)
  preserveImageOrder?: boolean; // Keep original feed image order without sorting
}

export default function VehicleCard({
  id,
  title,
  year,
  make,
  model,
  advertisedPrice,
  retailPrice,
  monthlyPayment,
  mileage,
  length,
  floorplan,
  description,
  location,
  dealer,
  dealerId,
  dealerPhone,
  imageUrl,
  imageUrls,
  city,
  state,
  distance,
  vertical = 'rv',
  type,
  featured,
  condition = "used",
  status,
  soldDate,
  isNewListing = false,
  rating = 4,
  priceComparison,
  marketComparison,
  daysAvailable,
  buildMyDeal = false,
  createdAt,
  comparisonPrice,
  source,
  packageTier,
  compact = false,
  dealerIsVerified = false,
  priority = false,
  preserveImageOrder = false,
}: VehicleCardProps) {
  const [compareList, setCompareList] = useState<string[]>([]);
  const [savedVehiclesList, setSavedVehiclesList] = useState<string[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [failedImageIndices, setFailedImageIndices] = useState<Set<number>>(new Set());
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [isSwiping, setIsSwiping] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [hasWhiteBackground, setHasWhiteBackground] = useState(false);
  const [mobileLightboxOpen, setMobileLightboxOpen] = useState(false);
  const [signupPromptOpen, setSignupPromptOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [priceAlertOpen, setPriceAlertOpen] = useState(false);
  const [alertEmail, setAlertEmail] = useState("");
  const router = useRouter();
  const [prefetched, setPrefetched] = useState(false);
  const { toast} = useToast();
  const { user } = useUser();
  const { openSignupPrompt, dismissedVariants } = useSignupPrompt();
  
  // Detect if image has white/light background by sampling corner pixels
  const detectWhiteBackground = (imgElement: HTMLImageElement) => {
    try {
      // Create a small canvas to sample pixels
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      // Use a small sample size for performance
      const sampleSize = 20;
      canvas.width = sampleSize;
      canvas.height = sampleSize;
      
      // Draw the image scaled down
      ctx.drawImage(imgElement, 0, 0, sampleSize, sampleSize);
      
      // Sample corner pixels (top-left, top-right, bottom-left, bottom-right corners)
      const corners = [
        ctx.getImageData(0, 0, 3, 3), // top-left
        ctx.getImageData(sampleSize - 3, 0, 3, 3), // top-right
        ctx.getImageData(0, sampleSize - 3, 3, 3), // bottom-left
        ctx.getImageData(sampleSize - 3, sampleSize - 3, 3, 3), // bottom-right
      ];
      
      let whitePixelCount = 0;
      let totalPixels = 0;
      
      corners.forEach(imageData => {
        for (let i = 0; i < imageData.data.length; i += 4) {
          const r = imageData.data[i];
          const g = imageData.data[i + 1];
          const b = imageData.data[i + 2];
          const a = imageData.data[i + 3];
          
          // Check if pixel is white/near-white (RGB all > 240, or transparent)
          if (a < 50 || (r > 240 && g > 240 && b > 240)) {
            whitePixelCount++;
          }
          totalPixels++;
        }
      });
      
      // If more than 70% of corner pixels are white/transparent, consider it white background
      const isWhite = (whitePixelCount / totalPixels) > 0.7;
      setHasWhiteBackground(isWhite);
    } catch {
      // Canvas operations may fail due to CORS, default to gray background
      setHasWhiteBackground(false);
    }
  };
  
  const prefetchVehicleDetail = () => {
    if (prefetched) return;
    setPrefetched(true);
    // Prefetch the full consolidated endpoint for faster detail page loading
    const detailUrl = source === 'private_seller' 
      ? `/api/private-listings/${id.replace('private-', '')}`
      : `/api/vehicles/${id}/full`;
    
    // Use queryClient.prefetchQuery for proper cache integration
    queryClient.prefetchQuery({
      queryKey: ["/api/vehicles", id, "full"],
      queryFn: () => fetch(detailUrl, { credentials: 'include' }).then(res => res.json()),
      staleTime: 5 * 60 * 1000,
    }).catch(() => {});
  };
  
  // Determine the appropriate fallback image for this vehicle
  const fallbackImage = getFallbackImage(vertical, title, description, floorplan);
  
  // Validate imageUrl - if it's empty, null, undefined, or invalid, use fallback
  const isValidUrl = (url: string | null | undefined): boolean => {
    if (!url || url.trim() === '') return false;
    // Check for common placeholder values
    if (url === 'undefined' || url === 'null') return false;
    // Check for placeholder image services that get blocked by the proxy
    if (url.includes('via.placeholder.com') || url.includes('placeholder.com')) return false;
    // Check for [object Object] which indicates a serialization error
    if (url.includes('[object Object]')) return false;
    return true;
  };
  
  // Use imageUrls if available, otherwise fall back to single imageUrl
  // Filter out placeholder/invalid images using centralized utility
  const validImageUrl = isValidUrl(imageUrl) ? imageUrl : fallbackImage;
  const filteredImageUrls = filterValidImages(imageUrls);
  
  // Sort images to prioritize front exterior shots for consistent card display
  // unless preserveImageOrder is set to keep original feed order
  const processedImageUrls = preserveImageOrder ? filteredImageUrls : sortImagesByPriority(filteredImageUrls);
  const images = processedImageUrls.length > 0 ? processedImageUrls : [validImageUrl];
  const rawCurrentImage = images[currentImageIndex] || validImageUrl;
  // Use proxy for external images (thumbnails for card view)
  // If all images have failed, use the fallback image
  const allImagesFailed = failedImageIndices.size >= images.length;
  const currentImage = allImagesFailed ? fallbackImage : getProxiedImageUrl(rawCurrentImage, 'thumb');
  
  // Calculate if this is a new listing (less than 10 days old)
  const isActuallyNewListing = createdAt 
    ? (() => {
        const createdDate = new Date(createdAt);
        const now = new Date();
        const daysDiff = (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
        return daysDiff < 10;
      })()
    : isNewListing;
  
  // Check if this vehicle is saved in database (for logged-in users)
  const { data: savedVehicles = [] } = useQuery<any[]>({
    queryKey: ["/api/account/saved-vehicles"],
    enabled: !!user,
  });
  
  // Check if saved in either localStorage or database
  const isSaved = user 
    ? savedVehicles.some((sv) => sv.vehicleId === id)
    : savedVehiclesList.includes(id);

  // Detect if vehicle is a bunkhouse
  const isBunkhouse = (() => {
    const searchText = [title, floorplan, description].filter(Boolean).join(' ').toLowerCase();
    return searchText.includes('bunkhouse') || searchText.includes('bunk house');
  })();
  
  // Clean up title by removing "Unknown" and stock numbers using shared utility
  const displayTitle = cleanVehicleTitle(title);
  
  // Request Info modal state
  const [requestInfoOpen, setRequestInfoOpen] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  
  // Build vehicle description, filtering out empty values and "Unknown"
  const vehicleDescription = [year, make, model]
    .filter(v => v && String(v).trim() && String(v).trim() !== 'Unknown')
    .join(' ');
  const [contactMessage, setContactMessage] = useState(`I'm interested in this ${vehicleDescription || displayTitle || 'vehicle'}. Please contact me with more details.`);
  
  // Submit contact form mutation
  const contactMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; phone: string; message: string }) => {
      return await apiRequest("POST", "/api/leads", {
        ...data,
        vehicleId: id,
        vehicleTitle: title,
        dealer: dealer,
      });
    },
    onSuccess: () => {
      toast({
        title: "Request Sent!",
        description: "The dealer will contact you soon.",
      });
      setRequestInfoOpen(false);
      // Reset form
      setContactName("");
      setContactEmail("");
      setContactPhone("");
      setContactMessage(`I'm interested in this ${vehicleDescription || displayTitle || 'vehicle'}. Please contact me with more details.`);
      // Prompt anonymous users to sign up after contacting dealer
      if (!user) {
        setTimeout(() => {
          openSignupPrompt('dealer_contact');
        }, 1000);
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send request. Please try again.",
        variant: "destructive",
      });
    },
  });
  
  // Save vehicle mutation with optimistic UI updates
  const saveMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/account/saved-vehicles", {
        vehicleId: id,
      });
    },
    onMutate: async () => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/account/saved-vehicles"] });
      
      // Snapshot previous value
      const previousSaved = queryClient.getQueryData(["/api/account/saved-vehicles"]);
      
      // Optimistically update - show as saved immediately
      queryClient.setQueryData(["/api/account/saved-vehicles"], (old: any[] = []) => [
        ...old,
        { id: `temp-${id}`, vehicleId: id }
      ]);
      
      // Show success toast immediately for instant feedback
      toast({
        title: "Vehicle Saved!",
        description: "This vehicle has been added to your saved list.",
      });
      
      return { previousSaved };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(["/api/account/saved-vehicles"], context?.previousSaved);
      toast({
        title: "Error",
        description: "Failed to save vehicle. Please try again.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Refetch to get the real server state
      queryClient.invalidateQueries({ queryKey: ["/api/account/saved-vehicles"] });
    },
  });
  
  // Unsave vehicle mutation with optimistic UI updates
  const unsaveMutation = useMutation({
    mutationFn: async () => {
      const savedVehicle = savedVehicles.find((sv) => sv.vehicleId === id);
      if (savedVehicle) {
        return await apiRequest("DELETE", `/api/account/saved-vehicles/${savedVehicle.id}`, {});
      }
    },
    onMutate: async () => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["/api/account/saved-vehicles"] });
      
      // Snapshot previous value
      const previousSaved = queryClient.getQueryData(["/api/account/saved-vehicles"]);
      
      // Optimistically update - remove from list immediately
      queryClient.setQueryData(["/api/account/saved-vehicles"], (old: any[] = []) => 
        old.filter(sv => sv.vehicleId !== id)
      );
      
      // Show success toast immediately for instant feedback
      toast({
        title: "Vehicle Removed",
        description: "This vehicle has been removed from your saved list.",
      });
      
      return { previousSaved };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(["/api/account/saved-vehicles"], context?.previousSaved);
      toast({
        title: "Error",
        description: "Failed to remove vehicle. Please try again.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      // Refetch to get the real server state
      queryClient.invalidateQueries({ queryKey: ["/api/account/saved-vehicles"] });
    },
  });
  
  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    contactMutation.mutate({
      name: contactName,
      email: contactEmail,
      phone: contactPhone,
      message: contactMessage,
    });
  };
  
  // Calculate estimated monthly payment
  const calculateEstimatedPayment = (vehiclePrice: number): number => {
    const downPaymentPercent = 0.20; // 20% down payment
    const annualInterestRate = 0.065; // 6.5% APR
    const loanTermMonths = 180; // 15 years (180 months)
    
    const downPayment = vehiclePrice * downPaymentPercent;
    const loanAmount = vehiclePrice - downPayment;
    const monthlyInterestRate = annualInterestRate / 12;
    
    // Monthly payment formula: P * [r(1+r)^n] / [(1+r)^n - 1]
    const monthlyPayment = loanAmount * 
      (monthlyInterestRate * Math.pow(1 + monthlyInterestRate, loanTermMonths)) / 
      (Math.pow(1 + monthlyInterestRate, loanTermMonths) - 1);
    
    return Math.round(monthlyPayment);
  };
  
  // Calculate savings if both prices exist and are greater than zero
  const savings = retailPrice && retailPrice > 0 && advertisedPrice && advertisedPrice > 0 && retailPrice > advertisedPrice 
    ? retailPrice - advertisedPrice 
    : 0;
  
  // Use COALESCE logic: advertisedPrice first, then retailPrice
  const effectivePrice = advertisedPrice && advertisedPrice > 0 
    ? advertisedPrice 
    : retailPrice && retailPrice > 0 
      ? retailPrice 
      : 0;
  
  // Use provided monthly payment or calculate one
  const estimatedPayment = monthlyPayment || (effectivePrice > 0 ? calculateEstimatedPayment(effectivePrice) : 0);
  
  // Calculate time on market
  const getTimeOnMarket = (createdDate?: string): string | null => {
    if (!createdDate) return null;
    
    const created = new Date(createdDate);
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "1 day";
    if (diffDays < 7) return `${diffDays} days`;
    if (diffDays < 14) return "1 week";
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks`;
    if (diffDays < 60) return "1 month";
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months`;
    if (diffDays < 730) return "1 year";
    return `${Math.floor(diffDays / 365)} years`;
  };
  
  const timeOnMarket = getTimeOnMarket(createdAt);

  // Calculate price savings if comparison price is provided
  const priceSavings = comparisonPrice && effectivePrice > 0 && effectivePrice < comparisonPrice
    ? comparisonPrice - effectivePrice
    : null;

  // Load compare list and saved vehicles on mount
  useEffect(() => {
    setCompareList(getCompareList());
    setSavedVehiclesList(getSavedVehiclesList());
  }, []);

  // Listen for storage changes
  useEffect(() => {
    const handleStorageChange = () => {
      setCompareList(getCompareList());
      setSavedVehiclesList(getSavedVehiclesList());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Auto-cycle through images on hover (desktop only)
  useEffect(() => {
    if (!isHovering || images.length <= 1) return;
    
    const cycleInterval = setInterval(() => {
      setImageLoaded(false);
      setCurrentImageIndex((prev) => (prev + 1) % images.length);
    }, 1500); // Cycle every 1.5 seconds
    
    return () => clearInterval(cycleInterval);
  }, [isHovering, images.length]);
  
  // Reset image index when hover ends
  useEffect(() => {
    if (!isHovering) {
      setCurrentImageIndex(0);
    }
  }, [isHovering]);

  const isInCompare = compareList.includes(id);

  const handleCardClick = () => {
    // Don't navigate if user was swiping images
    if (!isSwiping) {
      if (source === 'private_seller') {
        // Extract the real ID by removing the 'private_' prefix
        const realId = id.startsWith('private_') ? id.substring(8) : id;
        router.push(`/rv/private/${realId}`);
      } else {
        router.push(`/${vertical}/vehicle/${id}`);
      }
    }
  };

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImageLoaded(false);
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setImageLoaded(false);
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  // Touch event handlers for mobile swipe
  const minSwipeDistance = 50; // Minimum distance for a swipe

  const handleTouchStart = (e: React.TouchEvent) => {
    if (images.length <= 1) return;
    setTouchEnd(null); // Reset touch end
    setTouchStart(e.targetTouches[0].clientX);
    setIsSwiping(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (images.length <= 1) return;
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (images.length <= 1) return;
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe || isRightSwipe) {
      e.stopPropagation();
      setIsSwiping(true);
      setImageLoaded(false);
      
      // Swipe left = next image, swipe right = previous image
      if (isLeftSwipe) {
        setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
      } else {
        setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
      }

      // Reset swiping state after a short delay
      setTimeout(() => setIsSwiping(false), 100);
    }
    
    // Reset touch positions
    setTouchStart(null);
    setTouchEnd(null);
  };

  const handleSaveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // If user is logged in, use database
    if (user) {
      if (isSaved) {
        unsaveMutation.mutate();
      } else {
        saveMutation.mutate();
      }
    } else {
      // For anonymous users, use localStorage
      let newList: string[];
      if (isSaved) {
        // Remove from saved list
        newList = savedVehiclesList.filter(vehicleId => vehicleId !== id);
        toast({
          title: "Vehicle Removed",
          description: "This vehicle has been removed from your saved list.",
        });
      } else {
        // Add to saved list
        newList = [...savedVehiclesList, id];
        toast({
          title: "Vehicle Saved!",
          description: "This vehicle has been added to your saved list.",
        });
        // Show signup prompt after saving first vehicle (only for anonymous users)
        if (savedVehiclesList.length === 0) {
          setTimeout(() => {
            openSignupPrompt('save_vehicle');
          }, 500);
        }
      }
      setSavedVehiclesList(newList);
      saveSavedVehiclesList(newList);
      window.dispatchEvent(new Event('storage'));
    }
  };

  const handleCompareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    let newList: string[];
    if (isInCompare) {
      newList = compareList.filter(vehicleId => vehicleId !== id);
    } else {
      if (compareList.length >= 4) {
        alert('You can compare up to 4 vehicles at a time');
        return;
      }
      newList = [...compareList, id];
    }
    setCompareList(newList);
    saveCompareList(newList);
    window.dispatchEvent(new Event('storage'));
  };

  const handleShareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShareModalOpen(true);
  };
  
  const vehicleUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/${vertical || 'rv'}/vehicle/${id}`;
  const vehicleDesc = [year, make, model].filter(v => v && String(v).trim()).join(' ') || 'vehicle';
  const shareText = `Check out this ${vehicleDesc} for ${effectivePrice > 0 ? formatCurrency(effectivePrice) : 'Call for Price'}`;
  
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(vehicleUrl);
      toast({
        title: "Link Copied",
        description: "Vehicle link copied to clipboard!",
      });
      setShareModalOpen(false);
    } catch {
      toast({
        title: "Copy Failed",
        description: "Could not copy link to clipboard.",
        variant: "destructive",
      });
    }
  };
  
  const handleEmailShare = () => {
    const subject = encodeURIComponent(title || `${year} ${make} ${model}`);
    const body = encodeURIComponent(`${shareText}\n\n${vehicleUrl}`);
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
    setShareModalOpen(false);
  };
  
  const handleFacebookShare = () => {
    const url = encodeURIComponent(vehicleUrl);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank', 'width=600,height=400');
    setShareModalOpen(false);
  };
  
  const handleTwitterShare = () => {
    const text = encodeURIComponent(shareText);
    const url = encodeURIComponent(vehicleUrl);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank', 'width=600,height=400');
    setShareModalOpen(false);
  };
  
  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: title,
          text: shareText,
          url: vehicleUrl,
        });
        toast({
          title: "Shared Successfully",
          description: "Vehicle listing shared!",
        });
        setShareModalOpen(false);
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') {
          toast({
            title: "Share Failed",
            description: "Could not share this vehicle.",
            variant: "destructive",
          });
        }
      }
    }
  };


  return (
    <Card 
      className="hover-elevate cursor-pointer flex flex-col h-full relative bg-white dark:bg-gray-900 overflow-visible" 
      onClick={handleCardClick}
      onMouseEnter={prefetchVehicleDetail}
      data-testid={`card-vehicle-${id}`}
    >
      <div 
        className="relative aspect-[5/3] overflow-hidden bg-muted rounded-t-lg"
        style={{ isolation: 'isolate' }}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* LQIP blur-up placeholder - shows blurred tiny image while full image loads */}
        {!imageLoaded && getLqipUrl(currentImage) && (
          <img
            src={getLqipUrl(currentImage)}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover"
            style={{ filter: 'blur(15px)', transform: 'scale(1.1)' }}
          />
        )}
        {/* Fallback shimmer if no LQIP available */}
        {!imageLoaded && !getLqipUrl(currentImage) && (
          <div className="absolute inset-0 bg-gray-200 dark:bg-gray-700 overflow-hidden">
            <div 
              className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite]"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)',
              }}
            />
          </div>
        )}
        <div className={`absolute inset-0 overflow-hidden flex items-center justify-center ${hasWhiteBackground ? 'bg-white dark:bg-white' : 'bg-gray-100 dark:bg-gray-800'}`}>
          {fallbackFailed ? (
            <div className="flex flex-col items-center justify-center text-muted-foreground p-4">
              <svg 
                className="w-16 h-16 mb-2 opacity-40" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="1.5"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
              <span className="text-xs opacity-60">Image unavailable</span>
            </div>
          ) : currentImage ? (
            <img
              src={currentImage}
              srcSet={allImagesFailed ? undefined : (getResponsiveImageSrcSet(rawCurrentImage) || undefined)}
              sizes={getImageSizes()}
              alt={title}
              className={`max-w-full max-h-full w-auto h-auto object-contain transition-opacity duration-300 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
              loading={priority ? "eager" : "lazy"}
              decoding={priority ? "sync" : "async"}
              fetchPriority={priority ? "high" : "auto"}
              onLoad={(e) => {
                setImageLoaded(true);
                detectWhiteBackground(e.currentTarget);
              }}
              onError={() => {
                // Report ImageKit CDN failure for whitelisting detection
                const failedUrl = rawCurrentImage;
                if (failedUrl && !failedUrl.startsWith('/') && !failedUrl.startsWith('data:')) {
                  const domain = extractDomain(failedUrl);
                  if (domain && !failedUrl.includes('ik.imagekit.io')) {
                    // Only report external dealer images that failed through CDN proxy
                    reportImageKitFailure(failedUrl, domain, 'cdn_proxy_failed');
                    // Mark this domain as CDN-failed so future loads use direct URLs
                    markDomainCdnFailed(failedUrl);
                  }
                }
                
                // If we're already showing the fallback and it fails, mark fallback as failed
                if (allImagesFailed) {
                  setFallbackFailed(true);
                  setImageLoaded(true);
                  return;
                }
                
                // Mark current image as failed
                const newFailedIndices = new Set(failedImageIndices);
                newFailedIndices.add(currentImageIndex);
                setFailedImageIndices(newFailedIndices);
                
                // Try to find the next working image
                let nextIndex = currentImageIndex;
                for (let i = 1; i < images.length; i++) {
                  const candidateIndex = (currentImageIndex + i) % images.length;
                  if (!newFailedIndices.has(candidateIndex)) {
                    nextIndex = candidateIndex;
                    break;
                  }
                }
                
                // If all images failed, we'll try the fallback next render cycle
                // Otherwise try next image
                if (newFailedIndices.size >= images.length) {
                  setImageLoaded(false); // Reset to try loading fallback
                } else if (nextIndex !== currentImageIndex) {
                  setImageLoaded(false);
                  setCurrentImageIndex(nextIndex);
                } else {
                  setImageLoaded(false); // Reset to try fallback
                }
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-muted-foreground p-4">
              <svg 
                className="w-16 h-16 mb-2 opacity-40" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="1.5"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
              <span className="text-xs opacity-60">No image</span>
            </div>
          )}
        </div>
        
        {/* Desktop navigation buttons - show on hover */}
        {images.length > 1 && isHovering && (
          <>
            <button
              onClick={handlePrevImage}
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-white rounded-full p-2 transition-all hidden md:block"
              aria-label="Previous image"
              data-testid={`button-prev-image-${id}`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNextImage}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-white rounded-full p-2 transition-all hidden md:block"
              aria-label="Next image"
              data-testid={`button-next-image-${id}`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
        
        
        {/* Image counter with camera icon - always visible */}
        {images.length > 1 && (
          <>
            {/* Progress dots - show on hover */}
            <div 
              className={`absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 transition-opacity ${
                isHovering ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {images.slice(0, Math.min(images.length, 8)).map((_, idx) => (
                <div
                  key={idx}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    idx === currentImageIndex 
                      ? 'bg-white scale-110' 
                      : 'bg-white/50'
                  }`}
                />
              ))}
              {images.length > 8 && (
                <span className="text-white text-xs ml-1">+{images.length - 8}</span>
              )}
            </div>
            
            {/* Photo count badge - bottom right, always visible, clickable to open lightbox */}
            <button 
              className="absolute bottom-2 right-2 bg-black/80 hover:bg-black/90 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors"
              data-testid={`badge-photo-count-${id}`}
              onClick={(e) => {
                e.stopPropagation();
                setMobileLightboxOpen(true);
              }}
              aria-label={`View all ${images.length} photos`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{images.length}</span>
            </button>
          </>
        )}
        
        <div className="absolute top-3 left-3 flex flex-col gap-2">
          {featured && (
            <Badge className="bg-primary text-primary-foreground">
              {featured}
            </Badge>
          )}
          {condition && (
            <Badge 
              variant="secondary" 
              className={
                condition === "new" 
                  ? "bg-green-600 text-white dark:bg-green-600 dark:text-white" 
                  : "bg-background"
              }
            >
              {condition === "new" ? "New" : "Used"}
            </Badge>
          )}
          {isBunkhouse && (
            <Badge className="bg-blue-600 text-white dark:bg-blue-600 dark:text-white">
              Bunkhouse
            </Badge>
          )}
          {isActuallyNewListing && (
            <Badge className="bg-orange-500 text-white dark:bg-orange-500 dark:text-white">
              New Listing
            </Badge>
          )}
          {status === "Sold" && (
            <div className="flex flex-col gap-1">
              <Badge className="bg-red-600 text-white dark:bg-red-600 dark:text-white">
                Sold
              </Badge>
              {soldDate && (
                <Badge variant="secondary" className="bg-background text-xs">
                  {new Date(soldDate).toLocaleDateString()}
                </Badge>
              )}
            </div>
          )}
          {priceSavings && priceSavings > 0 && (
            <Badge className="bg-yellow-500 text-black dark:bg-yellow-500 dark:text-black">
              {formatCurrency(priceSavings)} Less
            </Badge>
          )}
        </div>
        <div className="absolute top-3 right-3 flex gap-2">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                className="bg-white dark:bg-gray-800 rounded-full p-2 hover-elevate active-elevate-2 shadow-md"
                onClick={(e) => e.stopPropagation()}
                aria-label="More options"
                data-testid={`button-more-options-${id}`}
              >
                <MoreVertical className="w-5 h-5 text-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48" onCloseAutoFocus={(e) => e.preventDefault()}>
              <DropdownMenuItem 
                onSelect={(e) => { e.preventDefault(); setShareModalOpen(true); }}
                data-testid={`menuitem-share-${id}`}
              >
                <Share2 className="w-4 h-4 mr-2" />
                Share
              </DropdownMenuItem>
              <DropdownMenuItem 
                onSelect={(e) => { e.preventDefault(); handleCompareClick(e as any); }}
                data-testid={`menuitem-compare-${id}`}
              >
                <GitCompare className="w-4 h-4 mr-2" />
                {isInCompare ? "Remove from Compare" : "Add to Compare"}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onSelect={(e) => { e.preventDefault(); setPriceAlertOpen(true); }}
                data-testid={`menuitem-price-alert-${id}`}
              >
                <Bell className="w-4 h-4 mr-2" />
                Set Price Alert
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            className="bg-white dark:bg-gray-800 rounded-full p-2 hover-elevate active-elevate-2 shadow-md"
            onClick={handleSaveClick}
            aria-label={isSaved ? "Remove from saved" : "Save vehicle"}
            data-testid={`button-save-vehicle-${id}`}
          >
            <Heart
              className={`w-5 h-5 ${isSaved ? "fill-red-500 text-red-500" : "text-foreground"}`}
            />
          </button>
        </div>
      </div>

      <CardContent className="p-3 flex-1 flex flex-col">
        <h3 className="font-semibold text-base mb-1.5 line-clamp-1" data-testid={`text-title-${id}`}>
          {displayTitle}{floorplan && ` ${floorplan.toUpperCase()}`}
        </h3>
        
        {/* Deal Tier Badges - Circular icons with arrows */}
        {marketComparison && marketComparison.dealTier && (
          <div className="mb-2 flex items-center gap-2">
            <div className={`flex items-center gap-1.5 ${
              marketComparison.dealTier === 'exceptional' 
                ? 'text-green-600 dark:text-green-400' 
                : marketComparison.dealTier === 'great'
                ? 'text-green-600 dark:text-green-400'
                : 'text-teal-600 dark:text-teal-400'
            }`}>
              <div className={`rounded-full p-1.5 ${
                marketComparison.dealTier === 'exceptional'
                  ? 'bg-green-100 dark:bg-green-900/30'
                  : marketComparison.dealTier === 'great'
                  ? 'bg-green-100 dark:bg-green-900/30'
                  : 'bg-teal-100 dark:bg-teal-900/30'
              }`}>
                <ArrowDown className="w-3.5 h-3.5" />
              </div>
              <span className="text-sm font-semibold">
                {marketComparison.dealTier === 'exceptional' 
                  ? 'Exceptional Deal' 
                  : marketComparison.dealTier === 'great'
                  ? 'Great Deal'
                  : 'Good Deal'}
              </span>
              <span className="text-xs text-muted-foreground">
                {marketComparison.percentBelowMarket}% below market
              </span>
            </div>
          </div>
        )}
        
        <div className="mb-2">
          {retailPrice && retailPrice > 0 && advertisedPrice && advertisedPrice > 0 && savings > 0 && (
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-xs text-muted-foreground line-through" data-testid={`text-retail-price-${id}`}>
                {formatCurrency(retailPrice)}
              </span>
              <Badge variant="secondary" className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">
                Save {formatCurrency(savings)}
              </Badge>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="text-xl font-bold text-primary whitespace-nowrap" data-testid={`text-price-${id}`}>
              {effectivePrice > 0 
                ? formatCurrency(effectivePrice)
                : 'Call for Price'
              }
            </div>
            {estimatedPayment > 0 && (
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-sm text-blue-600 dark:text-blue-400 whitespace-nowrap" data-testid={`text-monthly-payment-${id}`}>
                  Est. {formatCurrency(estimatedPayment)}/mo*
                </span>
                <Popover open={tooltipOpen} onOpenChange={setTooltipOpen}>
                  <PopoverTrigger asChild>
                    <button 
                      className="inline-flex flex-shrink-0" 
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                      }} 
                      data-testid={`button-payment-info-${id}`}
                    >
                      <Info className="w-3 h-3 text-muted-foreground" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="max-w-sm z-[100] p-3" side="top">
                    <p className="text-xs text-muted-foreground">
                      *Estimated payments are for informational purposes only and may or may not account for financing pre-qualifications, acquisition fees, destination charges, tax, title, and other fees and incentives or represent a financing offer or guarantee of credit from the seller.
                    </p>
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </div>
        </div>

        {/* Price Comparison - removed rating */}
        {priceComparison && (
          <div className="mb-2">
            <div className={`flex items-center gap-1 text-xs ${
              priceComparison.type === "below" ? "text-green-600 dark:text-green-400" : "text-orange-600 dark:text-orange-400"
            }`}>
              {priceComparison.type === "below" ? (
                <TrendingDown className="w-3 h-3" />
              ) : (
                <TrendingUp className="w-3 h-3" />
              )}
              <span className="font-medium">
                {priceComparison.percentage}% {priceComparison.type} similar
              </span>
            </div>
          </div>
        )}

        {/* Specs section - show mileage for motorized vehicles only, length for all */}
        {((mileage !== null && mileage !== undefined && mileage > 0 && isMotorizedVehicle(vertical, type, title)) || (length !== null && length !== undefined && length > 0)) && (
          <div className="grid grid-cols-2 gap-1.5 text-sm mb-2">
            {mileage !== null && mileage !== undefined && mileage > 0 && isMotorizedVehicle(vertical, type, title) && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <span className="font-semibold text-foreground">{mileage.toLocaleString()}</span> mi
              </div>
            )}
            {length !== null && length !== undefined && length > 0 && (
              <div className="flex items-center gap-1 text-muted-foreground">
                <Ruler className="w-4 h-4" />
                <span className="font-semibold text-foreground">{length}</span> ft
              </div>
            )}
          </div>
        )}

        {/* Location with city, state and distance */}
        {((city && state) || location || distance !== undefined) && (
          <div className="flex items-center gap-1 text-sm mb-1 text-muted-foreground">
            <MapPin className="w-4 h-4 flex-shrink-0" />
            <span className="truncate" data-testid={`text-location-${id}`}>
              {city && state ? `${city}, ${state}` : (location || '')}
              {distance !== undefined && <> • {Math.round(distance)} miles away</>}
            </span>
          </div>
        )}

        <div className="flex flex-col gap-1 mb-1">
          <div className="flex items-center gap-2">
            <a 
              href={dealerId ? `/rv/dealers/${dealerId}` : '#'} 
              className="text-xs text-muted-foreground hover:text-foreground hover:underline truncate flex items-center gap-1" 
              data-testid={`link-dealer-${id}`}
              onClick={(e) => {
                e.stopPropagation();
                if (dealerId) {
                  router.push(`/rv/dealers/${dealerId}`);
                }
              }}
            >
              {dealer}
              {dealerIsVerified && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <BadgeCheck className="w-3.5 h-3.5 text-green-600 dark:text-green-500 flex-shrink-0" data-testid={`icon-verified-${id}`} />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    <p>Verified Dealer</p>
                  </TooltipContent>
                </Tooltip>
              )}
            </a>
            {source === 'private_seller' && (
              <Badge variant="secondary" className="text-xs" data-testid={`badge-private-seller-${id}`}>
                Private Seller
              </Badge>
            )}
          </div>
          
          {timeOnMarket && (
            <div className="flex items-center gap-1 text-xs">
              <Clock className="w-3 h-3 text-orange-500 dark:text-orange-400" />
              <span className="text-orange-600 dark:text-orange-400" data-testid={`text-time-on-market-${id}`}>On market: <span className="font-medium">{timeOnMarket}</span></span>
            </div>
          )}
        </div>

        {/* Spacer to push footer to bottom */}
        <div className="flex-1" />
      </CardContent>

      {!compact && (
        <CardFooter className="px-3 pb-3 pt-2 flex flex-col gap-2">
          {buildMyDeal && (
            <Badge className="w-full justify-center py-2 text-sm text-white dark:text-white cursor-pointer no-default-hover-elevate no-default-active-elevate" style={{ backgroundColor: '#F8981D' }} data-testid={`badge-build-deal-${id}`}>
              Build My Deal
            </Badge>
          )}
          <Dialog open={requestInfoOpen} onOpenChange={setRequestInfoOpen}>
          <DialogTrigger asChild>
            <Button 
              className="w-full"
              data-testid={`button-request-info-${id}`}
              onClick={(e) => e.stopPropagation()}
            >
              <Mail className="w-4 h-4 mr-1" />
              Request Info
            </Button>
          </DialogTrigger>
          <DialogContent 
            className="w-full h-full max-w-none max-h-none m-0 rounded-none sm:w-auto sm:h-auto sm:max-w-[425px] sm:max-h-screen sm:m-auto sm:rounded-lg" 
            data-testid={`dialog-request-info-${id}`}
            onClick={(e) => e.stopPropagation()}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>Request Information</DialogTitle>
              <DialogDescription>
                Interested in this {title}? Fill out the form below and the dealer will contact you soon.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleContactSubmit}>
              <div className="grid gap-4 pt-2 pb-4">
                <div className="grid gap-2">
                  <Label htmlFor={`name-${id}`}>Name *</Label>
                  <Input
                    id={`name-${id}`}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Your name"
                    required
                    data-testid={`input-name-${id}`}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`email-${id}`}>Email *</Label>
                  <Input
                    id={`email-${id}`}
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="your@email.com"
                    required
                    data-testid={`input-email-${id}`}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`phone-${id}`}>Phone *</Label>
                  <Input
                    id={`phone-${id}`}
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    required
                    data-testid={`input-phone-${id}`}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`message-${id}`}>Message</Label>
                  <Textarea
                    id={`message-${id}`}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    rows={4}
                    data-testid={`textarea-message-${id}`}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setRequestInfoOpen(false)}
                  data-testid={`button-cancel-${id}`}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={contactMutation.isPending}
                  data-testid={`button-submit-request-${id}`}
                >
                  {contactMutation.isPending ? "Sending..." : "Send Request"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        <ShareVehicleModal
          open={shareModalOpen}
          onOpenChange={setShareModalOpen}
          vehicle={{
            title: title,
            year: year,
            make: make,
            model: model,
            price: advertisedPrice || retailPrice || 0,
            mileage: mileage,
            condition: condition,
            dealerName: dealer,
            dealerCity: city,
            dealerState: state,
            imageUrl: images[0],
            url: typeof window !== 'undefined' ? `${window.location.origin}/${vertical}/vehicle/${id}` : '',
          }}
        />
      </CardFooter>
      )}
      
      {/* Lightbox for viewing photos */}
      <MobileLightbox
        images={images}
        isOpen={mobileLightboxOpen}
        onClose={() => setMobileLightboxOpen(false)}
        initialIndex={currentImageIndex}
        title={displayTitle}
      />

      {/* Signup Prompt Modal */}
      <Dialog open={signupPromptOpen} onOpenChange={setSignupPromptOpen}>
        <DialogContent className="w-[95vw] max-w-[95vw] sm:max-w-md rounded-lg" data-testid="signup-prompt-modal">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-center">Create Your Free Account</DialogTitle>
            <DialogDescription className="text-center pt-2">
              Join thousands of buyers finding their perfect vehicle
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Heart className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Save Your Favorites</p>
                <p className="text-xs text-muted-foreground">Bookmark vehicles you love and access them anytime</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Bell className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Get Price Drop Alerts</p>
                <p className="text-xs text-muted-foreground">Be notified instantly when prices drop on vehicles you're watching</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Monitor className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="font-medium text-sm">Sync Across Devices</p>
                <p className="text-xs text-muted-foreground">Access your saved vehicles from any device, anywhere</p>
              </div>
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button 
              className="w-full" 
              onClick={() => {
                setSignupPromptOpen(false);
                router.push('/login?signup=true');
              }}
              data-testid="button-signup-prompt-create"
            >
              Create Free Account
            </Button>
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => {
                setSignupPromptOpen(false);
                router.push('/login');
              }}
              data-testid="button-signup-prompt-login"
            >
              Already have an account? Sign In
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share Modal */}
      <Dialog open={shareModalOpen} onOpenChange={setShareModalOpen}>
        <DialogContent className="w-[95vw] max-w-[95vw] sm:max-w-sm rounded-lg" data-testid={`share-modal-${id}`}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Share this Vehicle</DialogTitle>
            <DialogDescription>
              {title || `${year} ${make} ${model}`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-3 py-4">
            <button
              onClick={handleFacebookShare}
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover-elevate active-elevate-2 transition-colors"
              data-testid={`button-share-facebook-${id}`}
            >
              <div className="w-12 h-12 rounded-full bg-[#1877F2] flex items-center justify-center">
                <SiFacebook className="w-6 h-6 text-white" />
              </div>
              <span className="text-xs text-muted-foreground">Facebook</span>
            </button>
            <button
              onClick={handleTwitterShare}
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover-elevate active-elevate-2 transition-colors"
              data-testid={`button-share-twitter-${id}`}
            >
              <div className="w-12 h-12 rounded-full bg-black flex items-center justify-center">
                <SiX className="w-5 h-5 text-white" />
              </div>
              <span className="text-xs text-muted-foreground">X</span>
            </button>
            <button
              onClick={handleEmailShare}
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover-elevate active-elevate-2 transition-colors"
              data-testid={`button-share-email-${id}`}
            >
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                <Mail className="w-6 h-6 text-white" />
              </div>
              <span className="text-xs text-muted-foreground">Email</span>
            </button>
            <button
              onClick={handleCopyLink}
              className="flex flex-col items-center gap-2 p-3 rounded-lg hover-elevate active-elevate-2 transition-colors"
              data-testid={`button-share-copy-${id}`}
            >
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <Link2 className="w-6 h-6 text-foreground" />
              </div>
              <span className="text-xs text-muted-foreground">Copy Link</span>
            </button>
          </div>
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <Button
              variant="outline"
              className="w-full"
              onClick={handleNativeShare}
              data-testid={`button-share-native-${id}`}
            >
              <Share2 className="w-4 h-4 mr-2" />
              More Options
            </Button>
          )}
        </DialogContent>
      </Dialog>

      {/* Price Alert Dialog */}
      <Dialog open={priceAlertOpen} onOpenChange={(open) => { setPriceAlertOpen(open); if (!open) setAlertEmail(""); }}>
        <DialogContent className="w-[95vw] max-w-[95vw] sm:max-w-md rounded-lg" data-testid={`price-alert-modal-${id}`}>
          <DialogHeader>
            <DialogTitle>Set Price Alert</DialogTitle>
            <DialogDescription>
              Get notified when this vehicle's price drops or when similar vehicles become available.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-sm font-medium line-clamp-1">{title || `${year} ${make} ${model}`}</p>
              <p className="text-lg font-bold text-primary">{effectivePrice > 0 ? formatCurrency(effectivePrice) : 'Call for Price'}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`alert-email-${id}`}>Email Address</Label>
              <Input 
                id={`alert-email-${id}`} 
                type="email" 
                placeholder="your@email.com" 
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                data-testid={`input-alert-email-${id}`}
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => { setPriceAlertOpen(false); setAlertEmail(""); }}
              data-testid={`button-cancel-alert-${id}`}
            >
              Cancel
            </Button>
            <Button 
              disabled={!alertEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(alertEmail)}
              onClick={() => {
                toast({
                  title: "Price Alert Set",
                  description: "You'll be notified when the price drops on this vehicle.",
                });
                setPriceAlertOpen(false);
                setAlertEmail("");
              }}
              data-testid={`button-set-alert-${id}`}
            >
              <Bell className="w-4 h-4 mr-2" />
              Set Alert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// Skeleton loader for vehicle card
export function VehicleCardSkeleton() {
  return (
    <Card className="overflow-hidden flex flex-col h-full" data-testid="vehicle-card-skeleton">
      {/* Large image placeholder */}
      <div className="relative aspect-[5/3] overflow-hidden">
        <Skeleton className="w-full h-full rounded-none" />
      </div>
      
      {/* Content lines */}
      <CardContent className="p-4 space-y-3">
        {/* Title line */}
        <Skeleton className="h-5 w-4/5" />
        
        {/* Price line */}
        <Skeleton className="h-6 w-2/5" />
        
        {/* Description lines */}
        <div className="space-y-2 pt-1">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </CardContent>
    </Card>
  );
}
