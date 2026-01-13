"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { throttle } from "@/lib/throttle";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { useVertical } from "@/hooks/useVertical";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { DealerShowcase } from "@/components/DealerShowcase";
import { SignInPromptBanner } from "@/components/SignInPromptBanner";
import { VerticalPageStructuredData } from "@/components/VehicleStructuredData";
import { VERTICAL_LIST, VerticalPill } from "@/components/VerticalIcons";
import { AutocompleteSearchInput } from "@/components/AutocompleteSearchInput";
import { HomeSearchInput } from "@/components/HomeSearchInput";
import { CollectionBoxDisplay } from "@/components/CollectionBox";
import { VerticalFeaturedProducts } from "@/components/VerticalFeaturedProducts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Article, RvType, Dealer } from "@/lib/db/schema";

interface PopularSearch {
  id: number;
  zone: string;
  label: string;
  url: string;
  vertical: string | null;
  displayOrder: number;
  isActive: boolean;
}
import { 
  Search, 
  MapPin,
  Shield, 
  ThumbsUp, 
  TrendingUp,
  Home as HomeIcon,
  Truck,
  Tent,
  Caravan,
  ChevronRight,
  ChevronLeft,
  TrendingDown,
  Star,
  DollarSign,
  MessageSquare,
  Award,
  Building2,
  BookOpen,
  Clock,
  Factory,
  Sparkles
} from "lucide-react";

// All local image imports - must come before constants that use them
import dirtBikeLocalImgSrc from '@assets/dirt-bike-flipped.png';
const rvHeroVideo = "/rv-hero-video.mp4";
const boatHeroVideo = "/boat-hero-video.mp4";
const atvHeroVideo = "/atv-hero-video.mp4";
const autoHeroVideo = "/auto-hero-video.mp4";
const snowmobileHeroVideo = "/snowmobile-hero-video.mp4";
const cycleHeroVideo = "/cycle-hero-video.mp4";
import nakedBikeLocalImgSrc from '@assets/naked-bike-flipped.jpg';
import cruiserLocalImgSrc from '@assets/cruiser-flipped.jpg';
import chopperLocalImgSrc from '@assets/5700F54F-4567-4BB8-905B-9FFC9BA570D9_1764269569278.png';
import sportBikeLocalImgSrc from '@assets/unnamed_1766415344300.jpg';
import touringBikeLocalImgSrc from '@assets/touring-bike-flipped.png';
import touringLocalImgSrc from '@assets/touring-flipped.jpg';
import motocrossLocalImgSrc from '@assets/motocross-flipped.jpg';
import enduroLocalImgSrc from '@assets/enduro-flipped.png';
import standardBikeLocalImgSrc from '@assets/standard-bike-flipped.png';
import standardLocalImgSrc from '@assets/standard-flipped.jpg';
import cafeRacerLocalImgSrc from '@assets/cafe-racer-flipped.jpg';
import trailLocalImgSrc from '@assets/trail-flipped.jpg';
import trailBikeLocalImgSrc from '@assets/E949EF1E-2113-4CD9-9098-0CEE86A228F3_1764273258463.png';
import dualSportFlippedImgSrc from '@assets/dual-sport-flipped.jpg';
import dualSportLocalImgSrc from '@assets/8FB09665-C773-4B64-ABE3-3ECA2F8991A8_1764274168242.png';
import adventureFlippedImgSrc from '@assets/adventure-flipped.jpg';
import electricFlippedImgSrc from '@assets/electric-flipped.jpg';
import scooterImgSrc from '@assets/scooter.jpg';
import adventureLocalImgSrc from '@assets/adventure-motorcycle.png';
import sportAtvLocalImgSrc from '@assets/unnamed_1766415524101.jpg';
import utilityAtvLocalImgSrc from '@assets/utility_atv_flipped.png';
import sideBySideAtvLocalImgSrc from '@assets/side_by_side_atv.png';
import racingAtvLocalImgSrc from '@assets/racing_atv_flipped.png';
import youthAtvLocalImgSrc from '@assets/unnamed_1766415199426.jpg';
import utvAtvLocalImgSrc from '@assets/utv_atv.png';
import mudTrailAtvLocalImgSrc from '@assets/mud_trail_atv.png';
import truckLocalImgSrc from '@assets/unnamed_1766347073326.jpg';
import wagonLocalImgSrc from '@assets/image_1766352268081.jpeg';
import minivanLocalImgSrc from '@assets/unnamed_1766411650697.jpg';
import convertibleLocalImgSrc from '@assets/image_1766353545154.jpeg';
import vanLocalImgSrc from '@assets/image_1766353755383.jpeg';
import sportsCarLocalImgSrc from '@assets/image_1766411900279.png';
import hatchbackLocalImgSrc from '@assets/image_1766353875737.jpeg';
import coupeLocalImgSrc from '@assets/unnamed_1766412369416.jpg';
import suvLocalImgSrc from '@assets/unnamed_1766412324694.jpg';
import luxuryLocalImgSrc from '@assets/image_1766354289768.jpeg';
import sedanLocalImgSrc from '@assets/image_1766354407230.jpeg';
import electricLocalImgSrc from '@assets/image_1766354593788.jpeg';

// Boat type local image imports
import bassBoatLocalImgSrc from '@assets/unnamed_1766413620037.jpg';
import bayBoatLocalImgSrc from '@assets/unnamed_1766414096990.jpg';
import bowriderLocalImgSrc from '@assets/unnamed_1766413567988.jpg';
import cabinCruiserLocalImgSrc from '@assets/boat-cabin-cruiser.png';
import centerConsoleLocalImgSrc from '@assets/unnamed_1766414136897.jpg';
import cruiserLocalBoatImgSrc from '@assets/unnamed_1766413272485.jpg';
import pontoonLocalImgSrc from '@assets/unnamed_1766413674548.jpg';
import pwcLocalImgSrc from '@assets/unnamed_1766413731093.jpg';
import skiWakeboardLocalImgSrc from '@assets/unnamed_1766413968135.jpg';
import walkaroundLocalImgSrc from '@assets/walkaround-flipped.jpg';
import sportfishingLocalImgSrc from '@assets/unnamed_1766414238250.jpg';

// RV type images - local side-profile assets
import rvClassALocalImgSrc from '@assets/rv-class-a-new.png';
import rvClassBLocalImgSrc from '@assets/rv-class-b-new.png';
import rvClassBPlusLocalImgSrc from '@assets/rv-class-b-plus-new.png';
import rvClassCLocalImgSrc from '@assets/rv-class-c-new.png';
import rvFifthWheelLocalImgSrc from '@assets/rv-fifth-wheel-new.png';
import rvTravelTrailerLocalImgSrc from '@assets/rv-travel-trailer-new.png';
import rvPopUpCamperLocalImgSrc from '@assets/rv-pop-up-camper-white.png';
import rvDestinationTrailerLocalImgSrc from '@assets/rv-destination-trailer-new.png';
import rvTeardropTrailerLocalImgSrc from '@assets/rv-teardrop-trailer-new.png';
import rvTruckCamperLocalImgSrc from '@assets/rv-truck-camper-new.png';
import rvToyHaulerLocalImgSrc from '@assets/rv-toy-hauler-new.png';
import rvExpandableTrailerLocalImgSrc from '@assets/rv-expandable-trailer-new.png';

const classAImgSrc = typeof rvClassALocalImgSrc === 'string' ? rvClassALocalImgSrc : rvClassALocalImgSrc.src;
const classBImgSrc = typeof rvClassBLocalImgSrc === 'string' ? rvClassBLocalImgSrc : rvClassBLocalImgSrc.src;
const classBPlusImgSrc = typeof rvClassBPlusLocalImgSrc === 'string' ? rvClassBPlusLocalImgSrc : rvClassBPlusLocalImgSrc.src;
const classCImgSrc = typeof rvClassCLocalImgSrc === 'string' ? rvClassCLocalImgSrc : rvClassCLocalImgSrc.src;
const fifthWheelImgSrc = typeof rvFifthWheelLocalImgSrc === 'string' ? rvFifthWheelLocalImgSrc : rvFifthWheelLocalImgSrc.src;
const travelTrailerImgSrc = typeof rvTravelTrailerLocalImgSrc === 'string' ? rvTravelTrailerLocalImgSrc : rvTravelTrailerLocalImgSrc.src;
const popUpCamperImgSrc = typeof rvPopUpCamperLocalImgSrc === 'string' ? rvPopUpCamperLocalImgSrc : rvPopUpCamperLocalImgSrc.src;
const destinationTrailerImgSrc = typeof rvDestinationTrailerLocalImgSrc === 'string' ? rvDestinationTrailerLocalImgSrc : rvDestinationTrailerLocalImgSrc.src;
const teardropTrailerImgSrc = typeof rvTeardropTrailerLocalImgSrc === 'string' ? rvTeardropTrailerLocalImgSrc : rvTeardropTrailerLocalImgSrc.src;
const truckCamperImgSrc = typeof rvTruckCamperLocalImgSrc === 'string' ? rvTruckCamperLocalImgSrc : rvTruckCamperLocalImgSrc.src;
const toyHaulerImgSrc = typeof rvToyHaulerLocalImgSrc === 'string' ? rvToyHaulerLocalImgSrc : rvToyHaulerLocalImgSrc.src;
const expandableTrailerImgSrc = typeof rvExpandableTrailerLocalImgSrc === 'string' ? rvExpandableTrailerLocalImgSrc : rvExpandableTrailerLocalImgSrc.src;

// Boat type images - using local assets
const cabinCruiserImgSrc = typeof cabinCruiserLocalImgSrc === 'string' ? cabinCruiserLocalImgSrc : cabinCruiserLocalImgSrc.src;
const pwcImgSrc = typeof pwcLocalImgSrc === 'string' ? pwcLocalImgSrc : pwcLocalImgSrc.src;
const skiWakeboardImgSrc = typeof skiWakeboardLocalImgSrc === 'string' ? skiWakeboardLocalImgSrc : skiWakeboardLocalImgSrc.src;
import deckBoatLocalImgSrc from '@assets/unnamed_1766414050030.jpg';
const deckBoatImgSrc = typeof deckBoatLocalImgSrc === 'string' ? deckBoatLocalImgSrc : deckBoatLocalImgSrc.src;
const pontoonImgSrc = typeof pontoonLocalImgSrc === 'string' ? pontoonLocalImgSrc : pontoonLocalImgSrc.src;
import cuddyCabinLocalImgSrc from '@assets/cuddy-cabin-flipped.jpeg';
const cuddyCabinImgSrc = typeof cuddyCabinLocalImgSrc === 'string' ? cuddyCabinLocalImgSrc : cuddyCabinLocalImgSrc.src;
const cabinCruiserBoatImgSrc = typeof cruiserLocalBoatImgSrc === 'string' ? cruiserLocalBoatImgSrc : cruiserLocalBoatImgSrc.src;
const sportfishingImgSrc = typeof sportfishingLocalImgSrc === 'string' ? sportfishingLocalImgSrc : sportfishingLocalImgSrc.src;
const walkaroundImgSrc = typeof walkaroundLocalImgSrc === 'string' ? walkaroundLocalImgSrc : walkaroundLocalImgSrc.src;
const bowriderImgSrc = typeof bowriderLocalImgSrc === 'string' ? bowriderLocalImgSrc : bowriderLocalImgSrc.src;
const bayBoatImgSrc = typeof bayBoatLocalImgSrc === 'string' ? bayBoatLocalImgSrc : bayBoatLocalImgSrc.src;
const bassBoatImgSrc = typeof bassBoatLocalImgSrc === 'string' ? bassBoatLocalImgSrc : bassBoatLocalImgSrc.src;
const centerConsoleImgSrc = typeof centerConsoleLocalImgSrc === 'string' ? centerConsoleLocalImgSrc : centerConsoleLocalImgSrc.src;

// Auto type images - all using local assets
const sedanImgSrc = typeof sedanLocalImgSrc === 'string' ? sedanLocalImgSrc : sedanLocalImgSrc.src;
const minivanImgSrc = typeof minivanLocalImgSrc === 'string' ? minivanLocalImgSrc : minivanLocalImgSrc.src;
const coupeImgSrc = typeof coupeLocalImgSrc === 'string' ? coupeLocalImgSrc : coupeLocalImgSrc.src;
const vanImgSrc = typeof vanLocalImgSrc === 'string' ? vanLocalImgSrc : vanLocalImgSrc.src;
const convertibleImgSrc = typeof convertibleLocalImgSrc === 'string' ? convertibleLocalImgSrc : convertibleLocalImgSrc.src;
const truckImgSrc = truckLocalImgSrc.src;
const suvImgSrc = typeof suvLocalImgSrc === 'string' ? suvLocalImgSrc : suvLocalImgSrc.src;
const wagonImgSrc = wagonLocalImgSrc.src;
const sportsCarImgSrc = typeof sportsCarLocalImgSrc === 'string' ? sportsCarLocalImgSrc : sportsCarLocalImgSrc.src;
const electricImgSrc = typeof electricLocalImgSrc === 'string' ? electricLocalImgSrc : electricLocalImgSrc.src;
const luxuryImgSrc = typeof luxuryLocalImgSrc === 'string' ? luxuryLocalImgSrc : luxuryLocalImgSrc.src;
const hatchbackImgSrc = typeof hatchbackLocalImgSrc === 'string' ? hatchbackLocalImgSrc : hatchbackLocalImgSrc.src;

// ATV type images - using local assets
import atvSportLocalImgSrc from '@assets/unnamed_1766414283670.jpg';
import atvUtilityLocalImgSrc from '@assets/download_1766415023201.jpg';
import atvYouthLocalImgSrc from '@assets/unnamed_1766415199426.jpg';
import atvSideBySideLocalImgSrc from '@assets/unnamed_1766414445831.jpg';
import atvMudLocalImgSrc from '@assets/unnamed_1766414484608.jpg';
const atvMudImgSrc = typeof atvMudLocalImgSrc === 'string' ? atvMudLocalImgSrc : atvMudLocalImgSrc.src;
import atvRacingLocalImgSrc from '@assets/unnamed_1766415167750.jpg';
const atvRacingImgSrc = typeof atvRacingLocalImgSrc === 'string' ? atvRacingLocalImgSrc : atvRacingLocalImgSrc.src;
const atvRecreationalImgSrc = "/atv-images/sport.jpg";
const atvSideBySideImgSrc = typeof atvSideBySideLocalImgSrc === 'string' ? atvSideBySideLocalImgSrc : atvSideBySideLocalImgSrc.src;
const atvSportImgSrc = typeof atvSportLocalImgSrc === 'string' ? atvSportLocalImgSrc : atvSportLocalImgSrc.src;
const atvSportUtilityImgSrc = "/atv-images/utility.jpg";
const atvUtilityImgSrc = typeof atvUtilityLocalImgSrc === 'string' ? atvUtilityLocalImgSrc : atvUtilityLocalImgSrc.src;
const atvUtvImgSrc = typeof atvSideBySideLocalImgSrc === 'string' ? atvSideBySideLocalImgSrc : atvSideBySideLocalImgSrc.src;
const atvYouthImgSrc = typeof atvYouthLocalImgSrc === 'string' ? atvYouthLocalImgSrc : atvYouthLocalImgSrc.src;

// Cycle type image variables
const sportBikeImgSrc = typeof sportBikeLocalImgSrc === 'string' ? sportBikeLocalImgSrc : sportBikeLocalImgSrc.src;
const cruiserImgSrc = typeof cruiserLocalImgSrc === 'string' ? cruiserLocalImgSrc : cruiserLocalImgSrc.src;

// Snowmobile type images - optimized for small thumbnails
import snowmobileCrossoverLocalImgSrc from '@assets/snowmobile-crossover-flipped.jpg';
const snowmobileCrossoverImgSrc = typeof snowmobileCrossoverLocalImgSrc === 'string' ? snowmobileCrossoverLocalImgSrc : snowmobileCrossoverLocalImgSrc.src;
import snowmobileMountainLocalImgSrc from '@assets/snowmobile-mountain-flipped.jpg';
const snowmobileMountainImgSrc = typeof snowmobileMountainLocalImgSrc === 'string' ? snowmobileMountainLocalImgSrc : snowmobileMountainLocalImgSrc.src;
import snowmobilePerformanceLocalImgSrc from '@assets/snowmobile-performance.jpg';
const snowmobilePerformanceImgSrc = typeof snowmobilePerformanceLocalImgSrc === 'string' ? snowmobilePerformanceLocalImgSrc : snowmobilePerformanceLocalImgSrc.src;
const snowmobileSportImgSrc = "/snowmobile-images/performance.jpg";
import snowmobileTouringLocalImgSrc from '@assets/snowmobile-touring.jpg';
const snowmobileTouringImgSrc = typeof snowmobileTouringLocalImgSrc === 'string' ? snowmobileTouringLocalImgSrc : snowmobileTouringLocalImgSrc.src;
import snowmobileTrailLocalImgSrc from '@assets/snowmobile-trail.jpg';
const snowmobileTrailImgSrc = typeof snowmobileTrailLocalImgSrc === 'string' ? snowmobileTrailLocalImgSrc : snowmobileTrailLocalImgSrc.src;
const snowmobileUtilityImgSrc = "/snowmobile-images/touring.jpg";
import snowmobileYouthLocalImgSrc from '@assets/snowmobile-youth.jpg';
const snowmobileYouthImgSrc = typeof snowmobileYouthLocalImgSrc === 'string' ? snowmobileYouthLocalImgSrc : snowmobileYouthLocalImgSrc.src;

const sellYourRvImg = "https://ik.imagekit.io/searchshop/rv-types/tr:w-1200,q-90,f-auto/sell-your-rv.jpg";
const heroImage = "https://ik.imagekit.io/searchshop/rv-types/tr:w-2400,q-85,f-auto/skyway-camping-hero.jpg";

export default function Home() {
  const router = useRouter();
  const { vertical, verticalConfig } = useVertical();
  
  // Budget calculator state
  const [downPayment, setDownPayment] = useState("20000");
  const [loanTerm, setLoanTerm] = useState("15");
  const [monthlyPayment, setMonthlyPayment] = useState("800");
  const [includeTradeIn, setIncludeTradeIn] = useState(false);
  const [tradeInValue, setTradeInValue] = useState("5000");

  // Hero search state
  const [heroSearchQuery, setHeroSearchQuery] = useState("");
  
  // Manufacturers scroll state
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Fetch articles from API - filtered by current vertical, 8 most recent
  const { data: articlesData } = useQuery<{ articles: Article[] }>({
    queryKey: ["/api/articles", vertical],
    queryFn: async () => {
      const res = await fetch(`/api/articles?vertical=${vertical}&limit=8&sort=createdAt`);
      if (!res.ok) throw new Error('Failed to fetch articles');
      return res.json();
    },
  });

  // Fetch vehicle types with counts for current vertical
  // v2: Updated to show all types regardless of inventory count (LEFT JOIN)
  const { data: rvTypesData } = useQuery<{ types: (RvType & { vehicleCount: number })[] }>({
    queryKey: ['/api/types', vertical, 'v2'],
    queryFn: async () => {
      const res = await fetch(`/api/${vertical}-types?includeCounts=true`);
      if (!res.ok) throw new Error('Failed to fetch vehicle types');
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });

  // Vertical-specific placeholder images from Unsplash
  const verticalPlaceholders: Record<string, string> = {
    rv: "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=600&h=400&fit=crop",
    boat: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=600&h=400&fit=crop",
    auto: "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=600&h=400&fit=crop",
    cycle: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=400&fit=crop",
    atv: "https://images.unsplash.com/photo-1558981285-6f0c94958bb6?w=600&h=400&fit=crop",
    snowmobile: "https://images.unsplash.com/photo-1551524559-8af4e6624178?w=600&h=400&fit=crop",
  };
  const defaultPlaceholder = verticalPlaceholders[vertical] || verticalPlaceholders.rv;

  const verticalArticles = (articlesData?.articles || [])
    .filter((article) => article.status === "published")
    .slice(0, 8)
    .map((article) => {
      return {
        id: article.id,
        slug: article.slug,
        title: article.title,
        description: article.description,
        category: article.category || "Article",
        readTime: article.readTime || "5 min read",
        image: article.imageUrl || defaultPlaceholder,
        imageAlt: (article as any).imageAlt || article.title,
        date: article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "Draft",
      };
    });

  // Calculate estimated purchase price
  const calculatePurchasePrice = () => {
    const down = parseFloat(downPayment) || 0;
    const months = parseInt(loanTerm) * 12;
    const monthly = parseFloat(monthlyPayment) || 0;
    const tradeIn = includeTradeIn ? (parseFloat(tradeInValue) || 0) : 0;
    return down + (monthly * months) - tradeIn;
  };

  const estimatedPurchasePrice = calculatePurchasePrice();

  // Map RV type images
  const typeImageMap: Record<string, string> = {
    "class-a-motorhome": classAImgSrc,
    "class-c-motorhome": classCImgSrc,
    "class-b-motorhome": classBImgSrc,
    "class-b-plus-motorhome": classBPlusImgSrc,
    "fifth-wheel": fifthWheelImgSrc,
    "travel-trailer": travelTrailerImgSrc,
    "pop-up-camper": popUpCamperImgSrc,
    "park-model": destinationTrailerImgSrc,
    "teardrop-trailer": teardropTrailerImgSrc,
    "truck-camper": truckCamperImgSrc,
    "toy-hauler": toyHaulerImgSrc,
    "expandable-trailer": expandableTrailerImgSrc,
    // Auto types - using smart cropped images
    "sedan": sedanImgSrc,
    "minivan": minivanImgSrc,
    "coupe": coupeImgSrc,
    "van": vanImgSrc,
    "convertible": convertibleImgSrc,
    "truck": truckImgSrc,
    "suv": suvImgSrc,
    "wagon": wagonImgSrc,
    "sports-car": sportsCarImgSrc,
    "electric": electricImgSrc,
    "luxury": luxuryImgSrc,
    "hatchback": hatchbackImgSrc,
        // Boat types - using high-quality ImageKit URLs (w-1200, q-95, bg-EDEDED, f-webp)
    "bowrider": bowriderImgSrc,
    "bay-boat": bayBoatImgSrc,
    "bass-boat": bassBoatImgSrc,
    "cruiser": cabinCruiserImgSrc,
    "personal-watercraft": pwcImgSrc,
    "ski-wakeboard": skiWakeboardImgSrc,
    "center-console": centerConsoleImgSrc,
    "deck-boat": deckBoatImgSrc,
    "pontoon": pontoonImgSrc,
    "cuddy-cabin": cuddyCabinImgSrc,
    "sportfishing": sportfishingImgSrc,
    "walkaround": walkaroundImgSrc,
    // Cycle types (prefixed to avoid conflicts) - using smart cropped images
    "cycle:adventure": typeof adventureFlippedImgSrc === 'string' ? adventureFlippedImgSrc : adventureFlippedImgSrc.src,
    "cycle:cafe-racer": typeof cafeRacerLocalImgSrc === 'string' ? cafeRacerLocalImgSrc : cafeRacerLocalImgSrc.src,
    "cycle:chopper": "/cycle-type-images/cruiser.jpg",
    "cycle:cruiser": cruiserImgSrc,
    "cycle:dual-sport": typeof dualSportFlippedImgSrc === 'string' ? dualSportFlippedImgSrc : dualSportFlippedImgSrc.src,
    "cycle:electric": typeof electricFlippedImgSrc === 'string' ? electricFlippedImgSrc : electricFlippedImgSrc.src,
    "cycle:motocross": typeof motocrossLocalImgSrc === 'string' ? motocrossLocalImgSrc : motocrossLocalImgSrc.src,
    "cycle:naked-bike": typeof nakedBikeLocalImgSrc === 'string' ? nakedBikeLocalImgSrc : nakedBikeLocalImgSrc.src,
    "cycle:scooter": typeof scooterImgSrc === 'string' ? scooterImgSrc : scooterImgSrc.src,
    "cycle:sport-bike": sportBikeImgSrc,
    "cycle:standard": typeof standardLocalImgSrc === 'string' ? standardLocalImgSrc : standardLocalImgSrc.src,
    "cycle:touring": typeof touringLocalImgSrc === 'string' ? touringLocalImgSrc : touringLocalImgSrc.src,
    "cycle:trail": typeof trailLocalImgSrc === 'string' ? trailLocalImgSrc : trailLocalImgSrc.src,
    // ATV types (prefixed to avoid conflicts) - using smart cropped images
    "atv:mud": atvMudImgSrc,
    "atv:trail": atvMudImgSrc,
    "atv:racing": atvRacingImgSrc,
    "atv:recreational": atvRecreationalImgSrc,
    "atv:side-by-side": atvSideBySideImgSrc,
    "atv:sport": atvSportImgSrc,
    "atv:sport-utility": atvSportUtilityImgSrc,
    "atv:utility": atvUtilityImgSrc,
    "atv:utv": atvUtvImgSrc,
    "atv:youth": youthAtvLocalImgSrc,
    // Snowmobile types (prefixed to avoid conflicts) - using smart cropped images
    "snowmobile:crossover": snowmobileCrossoverImgSrc,
    "snowmobile:mountain": snowmobileMountainImgSrc,
    "snowmobile:performance": snowmobilePerformanceImgSrc,
    "snowmobile:sport": snowmobileSportImgSrc,
    "snowmobile:touring": snowmobileTouringImgSrc,
    "snowmobile:trail": snowmobileTrailImgSrc,
    "snowmobile:utility": snowmobileUtilityImgSrc,
    "snowmobile:youth": snowmobileYouthImgSrc,
  };

  // Transform categories for display - use API data with vehicle counts for all verticals
  // Use vertical-prefixed keys for cycle/atv/snowmobile to avoid slug conflicts
  // Default placeholder image for types without mapped images
  const defaultTypeImage = "https://ik.imagekit.io/searchshop/rv-types/tr:w-400,h-400,fo-auto,cm-pad_resize,bg-EDEDED,q-95,f-webp/travel-trailer-v2.png";
  
  // Hardcoded fallback for RV types - matches database display names and uses correct images
  const fallbackRvTypes = [
    { id: '1', searchSlug: 'class-a-motorhome', displayName: 'Class A', vehicleCount: 469 },
    { id: '2', searchSlug: 'class-b-motorhome', displayName: 'Class B', vehicleCount: 80 },
    { id: '3', searchSlug: 'class-b-plus-motorhome', displayName: 'Class B+', vehicleCount: 45 },
    { id: '4', searchSlug: 'class-c-motorhome', displayName: 'Class C', vehicleCount: 338 },
    { id: '5', searchSlug: 'travel-trailer', displayName: 'Travel Trailer', vehicleCount: 7739 },
    { id: '6', searchSlug: 'fifth-wheel', displayName: 'Fifth Wheel', vehicleCount: 1031 },
    { id: '7', searchSlug: 'toy-hauler', displayName: 'Toy Hauler', vehicleCount: 36 },
    { id: '8', searchSlug: 'pop-up-camper', displayName: 'Pop-Up Camper', vehicleCount: 120 },
    { id: '9', searchSlug: 'truck-camper', displayName: 'Truck Camper', vehicleCount: 85 },
    { id: '10', searchSlug: 'park-model', displayName: 'Destination Trailer', vehicleCount: 50 },
    { id: '11', searchSlug: 'teardrop-trailer', displayName: 'Teardrop Trailer', vehicleCount: 75 },
    { id: '12', searchSlug: 'expandable-trailer', displayName: 'Expandable Trailer', vehicleCount: 40 },
  ];
  
  const typesData = rvTypesData?.types?.length ? rvTypesData.types : (vertical === 'rv' ? fallbackRvTypes : []);
  
  // Image positioning adjustments for specific vehicle types
  const imageAdjustments: Record<string, string> = {
    'convertible': '-40px',
    'hatchback': '-40px',
    'suv': '-30px',
    'crossover': '-25px',
    'coupe': '8px',
    'electric': '18px',
  };
  
  const rvCategories = typesData
    .filter(type => type && type.searchSlug)
    .slice(0, 12) // Limit to top 12 types
    .map(type => {
      const needsPrefix = ['cycle', 'atv', 'snowmobile'].includes(vertical);
      const imageKey = needsPrefix ? `${vertical}:${type.searchSlug}` : type.searchSlug;
      const imageUrl = typeImageMap[imageKey] || defaultTypeImage;
      return {
        id: type.id,
        name: type.displayName || type.name,
        searchSlug: type.searchSlug,
        count: (type.vehicleCount ?? type.count ?? 0).toLocaleString(),
        image: imageUrl,
        marginTop: imageAdjustments[type.searchSlug] || '0px',
      };
    });

  // Fetch popular searches from API based on vertical zone
  const { data: popularSearchesData } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ['/api/popular-searches', `${vertical}_home`],
    queryFn: async () => {
      const res = await fetch(`/api/popular-searches/${vertical}_home`);
      if (!res.ok) throw new Error('Failed to fetch popular searches');
      const data = await res.json();
      return { searches: data.searches || data };
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
  
  const popularSearches = popularSearchesData?.searches || [];

  const priceDrops = [
    {
      id: "2b594448-59d6-405c-a54c-81e37589283f",
      title: "2025 Gulf Stream RV 24RBS",
      oldPrice: 29900,
      newPrice: 26777,
      savings: 3123,
      location: "Jacksonville, FL",
      image: "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=500&h=300&fit=crop",
      dealer: "Sunshine RV Center"
    },
    {
      id: "622771cb-601d-41a2-a3d6-c6b57608cc79",
      title: "2026 KZ 160QB",
      oldPrice: 17900,
      newPrice: 14993,
      savings: 2907,
      location: "Tampa, FL",
      image: "https://images.unsplash.com/photo-1464219789935-c2d9d9aba644?w=500&h=300&fit=crop",
      dealer: "Tampa RV World"
    },
    {
      id: "18e97498-bd84-4ec0-bf0f-42d36a8c8ca3",
      title: "2025 Gulf Stream RV 19CSK",
      oldPrice: 27900,
      newPrice: 23995,
      savings: 3905,
      location: "Miami, FL",
      image: "https://images.unsplash.com/photo-1527786356703-4b100091cd2c?w=500&h=300&fit=crop",
      dealer: "Luxury RV Miami"
    }
  ];

  // Fetch featured dealers from API - filtered by vertical
  const { data: featuredDealersData } = useQuery<{ dealers: Dealer[] }>({
    queryKey: ["/api/dealers/featured", vertical],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/featured?limit=4&vertical=${vertical}`);
      if (!res.ok) throw new Error("Failed to fetch featured dealers");
      return res.json();
    },
  });

  const featuredDealers = featuredDealersData?.dealers || [];

  // Fetch featured manufacturers from API - filtered by vertical
  // Note: v2 added to queryKey to bust cache after adding logoUrl support
  const { data: featuredManufacturersData } = useQuery<{ manufacturers: any[] }>({
    queryKey: ["/api/manufacturers/featured", vertical, "v2"],
    queryFn: async () => {
      const res = await fetch(`/api/manufacturers/featured?vertical=${vertical}`);
      if (!res.ok) throw new Error("Failed to fetch featured manufacturers");
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const featuredManufacturers = featuredManufacturersData?.manufacturers || [];

  // Throttled scroll handler for manufacturers scroll buttons
  const throttledUpdateScrollButtons = useMemo(
    () => throttle(() => {
      const container = document.getElementById('manufacturers-scroll');
      if (!container) return;

      const { scrollLeft, scrollWidth, clientWidth } = container;
      
      // Can scroll left if not at the start
      setCanScrollLeft(scrollLeft > 0);
      
      // Can scroll right if not at the end (with 1px tolerance for rounding)
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
    }, 100),
    []
  );

  useEffect(() => {
    const container = document.getElementById('manufacturers-scroll');
    if (container) {
      // Initial check
      throttledUpdateScrollButtons();
      
      // Listen for scroll events
      container.addEventListener('scroll', throttledUpdateScrollButtons, { passive: true });
      
      // Listen for window resize (affects clientWidth)
      window.addEventListener('resize', throttledUpdateScrollButtons, { passive: true });
      
      return () => {
        container.removeEventListener('scroll', throttledUpdateScrollButtons);
        window.removeEventListener('resize', throttledUpdateScrollButtons);
      };
    }
  }, [featuredManufacturers.length, throttledUpdateScrollButtons]); // Re-run when manufacturers data changes

  return (
    <div className="min-h-screen  flex flex-col">
      <VerticalPageStructuredData
        vertical={vertical || 'rv'}
        title={verticalConfig?.seo?.home?.title || `${verticalConfig?.plural || 'RVs'} for Sale`}
        description={verticalConfig?.seo?.home?.description || `Find your perfect ${verticalConfig?.name || 'RV'} from thousands of listings nationwide.`}
        url={`/${vertical}/`}
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: verticalConfig?.plural || 'RVs', url: `/${vertical}/` }
        ]}
      />
      
      {/* Hero Section - reduced height with search card overlapping bottom */}
      <section className="relative h-[400px] md:h-[450px] overflow-visible z-10 bg-primary pt-16 md:pt-[69px]">
        {/* Gradient overlays for visual depth */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/20"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"></div>
        
        {/* Decorative circles */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-white/5 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl"></div>
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-black/10 rounded-full translate-x-1/3 translate-y-1/3 blur-2xl"></div>
        <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-white/5 rounded-full blur-2xl"></div>
        
        {/* Subtle wave pattern overlay */}
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 320'%3E%3Cpath fill='%23ffffff' d='M0,160L48,170.7C96,181,192,203,288,197.3C384,192,480,160,576,154.7C672,149,768,171,864,181.3C960,192,1056,192,1152,176C1248,160,1344,128,1392,112L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'%3E%3C/path%3E%3C/svg%3E")`,
          backgroundSize: 'cover',
          backgroundPosition: 'bottom',
        }}></div>
        <div className="relative h-full mx-auto px-4 md:px-[10%] max-w-[1800px] flex flex-col justify-start">
          <div className="max-w-3xl mx-auto text-center pt-8 md:pt-12">
                <h1 className="hidden md:block text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="hero-title">
                  {verticalConfig?.hero.headline || "Find Your Dream RV"}
                </h1>
                <p className="hidden md:block text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-4">
                  {verticalConfig?.hero.subheadline || "Search thousands of RVs from trusted dealers nationwide."}
                </p>
                
                {/* Hero Search - positioned to overlap hero bottom */}
                <div className="mt-[-30px] translate-y-[15%] md:mt-0 md:translate-y-[35%]">
                  <Card className="shadow-lg relative z-50">
                    <CardContent className="p-6 pb-8 overflow-visible">
                      {/* Quick filter links */}
                      <div className="flex flex-wrap justify-center gap-2 mb-4">
                        <button 
                          onClick={() => router.push(`/${vertical}/search?greatDealsOnly=true`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-great-deals"
                        >
                          <TrendingDown className="w-4 h-4" />
                          Great Deals
                        </button>
                        <button 
                          onClick={() => router.push(`/${vertical}/search?sortBy=newest`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-new-arrivals"
                        >
                          <Sparkles className="w-4 h-4" />
                          New Arrivals
                        </button>
                        <button 
                          onClick={() => router.push(`/${vertical}/search?maxPrice=50000`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-under-50k"
                        >
                          <DollarSign className="w-4 h-4" />
                          Under $50k
                        </button>
                        <button 
                          onClick={() => router.push(`/${vertical}/search?maxPrice=25000`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-under-25k"
                        >
                          <DollarSign className="w-4 h-4" />
                          Under $25k
                        </button>
                      </div>
                      <HomeSearchInput
                        value={heroSearchQuery}
                        onChange={setHeroSearchQuery}
                        onSearch={(query, filters) => {
                          const params = new URLSearchParams();
                          if (query) params.set("q", query);
                          if (filters?.make) params.set("make", filters.make);
                          if (filters?.type) params.set(`${vertical}Type`, filters.type);
                          router.push(`/${vertical}/search?${params.toString()}`);
                        }}
                        placeholder="Search make, model, or type..."
                        data-testid="input-hero-search"
                        vertical={vertical}
                        autoFocus={false}
                      />
                      {/* Quick action buttons */}
                      <div className="flex flex-wrap justify-center gap-3 mt-5">
                        <Button 
                          variant="outline" 
                          className="min-w-[100px]"
                          onClick={() => router.push(`/${vertical}/search?condition=New`)}
                          data-testid="button-shop-new"
                        >
                          Shop New
                        </Button>
                        <Button 
                          variant="outline" 
                          className="min-w-[100px]"
                          onClick={() => router.push(`/${vertical}/search?condition=Used`)}
                          data-testid="button-shop-used"
                        >
                          Shop Used
                        </Button>
                        <Button 
                          variant="outline" 
                          className="min-w-[100px]"
                          onClick={() => router.push('/sell')}
                          data-testid="button-sell"
                        >
                          Sell
                        </Button>
                      </div>
                      
                      {/* Other verticals links */}
                      <div className="flex flex-wrap justify-center items-center gap-2 mt-5">
                        {VERTICAL_LIST
                          .filter(v => v.slug !== vertical)
                          .map((v) => (
                            <VerticalPill
                              key={v.slug}
                              vertical={v.slug}
                              onClick={() => router.push(`/${v.slug}`)}
                            />
                          ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
          </div>
        </div>
      </section>

      {/* Browse by Category - Full width gray background with padding for overlapping card */}
      <section className="relative z-0 pt-[75px] md:pt-28 pb-6 w-full bg-section">
        <div className="mx-auto px-4 md:px-[10%] max-w-[1800px]">
        <div className="text-center mb-4">
          <h2 className="text-2xl md:text-3xl font-bold mb-2" data-testid="category-title">
            Browse by {verticalConfig?.name || 'RV'} Type
          </h2>
          <div className="w-12 h-1 mx-auto mb-2 rounded-full bg-primary" />
          <p className="text-lg text-muted-foreground">
            Explore {verticalConfig?.plural || 'RVs'} from top dealers organized by type
          </p>
        </div>
        {/* Mobile/Tablet: horizontal scroll, Desktop: grid */}
        <div className="md:hidden -mx-4 px-4">
          <div className="flex gap-3 overflow-x-auto pb-4 snap-x snap-mandatory" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}>
            {rvCategories.map((category) => {
              const cardBgColor = '#FFFFFF';
              return (
                <Card
                  key={category.id}
                  style={{ backgroundColor: cardBgColor, borderColor: '#E8ECF0' }}
                  className="hover-elevate active-elevate-2 cursor-pointer hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)] transition-colors flex-shrink-0 snap-start"
                  onClick={() => router.push(`/${vertical}/search?${vertical}Type=${category.searchSlug}`)}
                  data-testid={`category-${category.searchSlug}`}
                >
                  <CardContent className="p-0 flex flex-col w-28 overflow-hidden rounded-lg">
                    <div
                      className="relative overflow-hidden aspect-square p-[10%] rounded-t-lg"
                      style={{ backgroundColor: cardBgColor, marginTop: category.marginTop || '0px' }}
                    >
                      <Image
                        src={category.image}
                        alt={category.name}
                        fill
                        sizes="112px"
                        className="object-contain p-[10%]"
                      />
                      {/* Bottom shadow overlay */}
                      <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-black/8 to-transparent pointer-events-none" />
                    </div>
                    <div className="text-center py-2 bg-white dark:bg-card rounded-b-lg">
                      <h3 className="text-xs font-bold">{category.name}</h3>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
        {/* Desktop/Tablet: grid layout */}
        <div className="hidden md:grid md:grid-cols-4 lg:grid-cols-6 gap-4">
          {rvCategories.map((category) => {
            const cardBgColor = '#FFFFFF';
            return (
              <Card
                key={category.id}
                style={{ backgroundColor: cardBgColor, borderColor: '#E8ECF0' }}
                className="hover-elevate active-elevate-2 cursor-pointer hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)] transition-colors"
                onClick={() => router.push(`/${vertical}/search?${vertical}Type=${category.searchSlug}`)}
                data-testid={`category-${category.searchSlug}-desktop`}
              >
                <CardContent className="p-0 flex flex-col overflow-hidden rounded-lg">
                  <div
                    className="relative overflow-hidden aspect-square p-[10%] rounded-t-lg"
                    style={{ backgroundColor: cardBgColor, marginTop: category.marginTop || '0px' }}
                  >
                    <Image
                      src={category.image}
                      alt={category.name}
                      fill
                      sizes="16vw"
                      className="object-contain p-[10%]"
                    />
                    {/* Bottom shadow overlay */}
                    <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-black/8 to-transparent pointer-events-none" />
                  </div>
                  <div className="text-center py-3 bg-white dark:bg-card rounded-b-lg">
                    <h3 className="text-sm font-bold">{category.name}</h3>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
        </div>
      </section>

      {/* Sign In, Popular Searches & Banner Ad - Full width light background section */}
      <section className="py-6 w-full bg-section" data-testid="popular-searches-section">
        <div className="mx-auto px-4 md:px-[10%] max-w-[1800px]">
          <div className="flex flex-col gap-6">
            
            {/* Sign In Prompt Banner */}
            <SignInPromptBanner />

            {/* Popular Searches */}
            <div className="w-full">
              <h2 className="text-2xl font-bold mb-4" data-testid="popular-searches-title">
                Popular Searches
              </h2>
              <div className="flex flex-wrap gap-2" data-testid="popular-searches-container">
                {popularSearches.length === 0 && (
                  <span className="text-muted-foreground text-sm">Loading...</span>
                )}
                {popularSearches.map((search) => (
                  <button
                    key={search.id}
                    onClick={() => router.push(search.url)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold hover-elevate active-elevate-2 transition-all border border-primary/30 bg-white dark:bg-muted text-primary dark:text-primary"
                    data-testid={`popular-search-${search.id}`}
                  >
                    {search.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Featured Partner Showcase */}
            <DealerShowcase zoneKey="home-hero-banner" variant="compact" />

          </div>
        </div>
      </section>

      {/* Curated Collection Boxes - Full width light gray background */}
      <section className="py-6 w-full bg-section">
        <div className="mx-auto px-4 md:px-[10%] max-w-[1800px]">
          <h2 className="text-2xl font-bold mb-4" data-testid="heading-featured-categories">Featured Categories</h2>
          <CollectionBoxDisplay zone={`${vertical}_home`} />
        </div>
      </section>

      {/* Featured Products/Accessories */}
      <section className="py-6 w-full bg-section">
        <div className="mx-auto px-4 md:px-[10%] max-w-[1800px]">
          <VerticalFeaturedProducts vertical={vertical} />
        </div>
      </section>

      {/* Featured Dealers */}
      {featuredDealers.length > 0 && (
        <section className="w-full bg-section">
          <div className="mx-auto px-4 md:px-[10%] pb-6 max-w-[1800px]">
            <div className="text-center mb-4">
              <h2 className="text-2xl md:text-3xl font-bold mb-2" data-testid="featured-dealers-title">
                Featured {verticalConfig?.name || 'RV'} Dealers
              </h2>
              <div className="w-12 h-1 mx-auto mb-2 rounded-full bg-primary" />
              <p className="text-base text-muted-foreground">
                Trusted dealers with exceptional service and selection
              </p>
            </div>
            
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 px-4 md:px-0">
              {featuredDealers.map((dealer) => (
                <Card 
                  key={dealer.id}
                  className="hover-elevate active-elevate-2 cursor-pointer text-center hover:border-primary/50 transition-colors relative overflow-visible"
                  onClick={() => router.push(`/dealers/${dealer.id}`)}
                  data-testid={`featured-dealer-${dealer.id}`}
                >
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10">
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] md:text-xs font-semibold text-white bg-primary">
                      <Star className="w-2.5 h-2.5 md:w-3 md:h-3 fill-white" />
                      Featured
                    </span>
                  </div>
                  <CardContent className="p-3 md:p-4 pt-4 md:pt-5">
                    {dealer.logoUrl ? (
                      <div className="relative h-12 md:h-16 w-full overflow-hidden mx-auto mb-2 md:mb-3 bg-muted rounded-md p-1.5 md:p-2">
                        <Image
                          src={dealer.logoUrl}
                          alt={dealer.name}
                          fill
                          sizes="(max-width: 768px) 50vw, 25vw"
                          className="object-contain"
                        />
                      </div>
                    ) : (
                      <div className="h-12 md:h-16 w-full mx-auto mb-2 md:mb-3 bg-primary/15 flex items-center justify-center rounded-md">
                        <Building2 className="w-8 h-8 md:w-10 md:h-10 text-primary" />
                      </div>
                    )}
                    <h3 className="font-bold text-xs md:text-base mb-1 md:mb-1.5 line-clamp-1">{dealer.name}</h3>
                    {(dealer.rating || dealer.reviewCount) ? (
                      <div className="flex items-center justify-center gap-0.5 md:gap-1 mb-1 md:mb-1.5">
                        <Star className="w-3 h-3 md:w-3.5 md:h-3.5 fill-primary text-primary" />
                        <span className="font-semibold text-xs md:text-sm">{dealer.rating?.toFixed(1) || "N/A"}</span>
                        <span className="text-[10px] md:text-xs text-muted-foreground">
                          ({dealer.reviewCount || 0})
                        </span>
                      </div>
                    ) : null}
                    <div className="text-[10px] md:text-xs text-muted-foreground mb-1 line-clamp-1">
                      <MapPin className="w-2.5 h-2.5 md:w-3 md:h-3 inline mr-0.5 md:mr-1" />
                      {dealer.city}, {dealer.state}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-1.5 md:mt-2 h-7 md:h-8 text-xs md:text-sm px-2 md:px-3"
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/dealers/${dealer.id}`);
                      }}
                    >
                      View Dealer
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured Manufacturers */}
      {featuredManufacturers.length > 0 && (
        <section className="w-full bg-section">
          <div className="mx-auto px-4 md:px-[10%] pb-6 max-w-[1800px]">
            <div className="text-center mb-4">
              <h2 className="text-2xl md:text-3xl font-bold mb-2" data-testid="featured-manufacturers-title">
                Featured {verticalConfig?.name || 'RV'} Manufacturers
              </h2>
              <div className="w-16 h-1 mx-auto mb-3 rounded-full bg-primary" />
              <p className="text-lg text-muted-foreground">
                Explore {verticalConfig?.plural || 'RVs'} from the most trusted brands in the industry
              </p>
            </div>
            
            <div className="relative px-[3%]">
              {canScrollLeft && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 z-10">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 rounded-full bg-background shadow-lg"
                    onClick={() => {
                      const container = document.getElementById('manufacturers-scroll');
                      if (container) {
                        container.scrollBy({ left: -400, behavior: 'smooth' });
                      }
                    }}
                    data-testid="scroll-left-manufacturers"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </Button>
                </div>
              )}
              
              <div
                id="manufacturers-scroll"
                className="flex gap-6 overflow-x-auto scrollbar-hide"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {featuredManufacturers.map((manufacturer, idx) => (
                  <Card 
                    key={`${manufacturer.id}-${idx}`}
                    className="hover-elevate active-elevate-2 cursor-pointer text-center flex-shrink-0"
                    style={{ width: 'calc((100% - 5 * 24px) / 6)', minWidth: '150px' }}
                    onClick={() => router.push(`/manufacturers/${manufacturer.slug}`)}
                    data-testid={`featured-manufacturer-${manufacturer.id}`}
                  >
                    <CardContent className="p-4">
                      <div 
                        className="relative mx-auto mb-3 overflow-hidden rounded-md bg-muted h-40 w-full"
                      >
                        {manufacturer.logoUrl ? (
                          <Image
                            src={manufacturer.logoUrl}
                            alt={manufacturer.name}
                            fill
                            sizes="150px"
                            className="object-contain"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <Factory className="w-24 h-24" />
                          </div>
                        )}
                      </div>
                      <h3 className="font-bold text-sm mb-2">{manufacturer.name}</h3>
                      <div className="text-xs text-muted-foreground">
                        {manufacturer.vehicleCount || 0} {verticalConfig?.plural || 'RVs'}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {canScrollRight && (
                <div className="absolute right-0 top-1/2 -translate-y-1/2 z-10">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-12 w-12 rounded-full bg-background shadow-lg"
                    onClick={() => {
                      const container = document.getElementById('manufacturers-scroll');
                      if (container) {
                        container.scrollBy({ left: 400, behavior: 'smooth' });
                      }
                    }}
                    data-testid="scroll-right-manufacturers"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Financing & Budget Estimator */}
      <section className="w-full bg-section">
        <div className="mx-auto px-4 md:px-[10%] pb-6 max-w-[1800px]">
          <Card className="overflow-hidden">
            <CardContent className="p-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Get Pre-Qualified with Estimated Price */}
                <div className="text-center lg:text-left">
                  <h3 className="text-2xl md:text-3xl font-bold mb-3" data-testid="banner-ad-title">
                    Get Pre-Qualified
                  </h3>
                  <p className="text-lg text-muted-foreground mb-6">
                    Check your financing options with no impact to your credit score. 
                    See personalized rates from our trusted lending partners.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start mb-8">
                    <Button data-testid="button-get-prequalified">
                      Get Pre-Qualified
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                    <Button variant="outline" data-testid="button-learn-financing">
                      Learn More
                    </Button>
                  </div>

                  {/* Estimated Price Display */}
                  <div className="pt-6 border-t">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Estimated Purchase Price:</span>
                    </div>
                    <div className="text-3xl font-bold text-primary mb-2" data-testid="estimated-price">
                      ${estimatedPurchasePrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Based on {loanTerm} year term at estimated monthly payment{includeTradeIn ? ' minus trade-in allowance' : ''}. 
                      Actual rates may vary.
                    </p>
                  </div>
                </div>

                {/* Budget Estimator */}
                <div className="border-l-0 lg:border-l pl-0 lg:pl-8">
                  <h3 className="text-2xl font-bold mb-4" data-testid="budget-estimator-title">
                    Estimate Your Budget
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6">
                    Calculate what you can afford based on your down payment and monthly budget
                  </p>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="down-payment">Down Payment</Label>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="down-payment"
                          type="number"
                          placeholder="20000"
                          value={downPayment}
                          onChange={(e) => setDownPayment(e.target.value)}
                          className="pl-9"
                          data-testid="input-down-payment"
                        />
                      </div>
                    </div>

                    <div className="space-y-2" suppressHydrationWarning>
                      <Label htmlFor="loan-term">Loan Term</Label>
                      <Select value={loanTerm} onValueChange={setLoanTerm}>
                        <SelectTrigger id="loan-term" data-testid="select-loan-term">
                          <SelectValue placeholder="Select term" />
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
                      <Label htmlFor="monthly-payment">Estimated Monthly Payment</Label>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="monthly-payment"
                          type="number"
                          placeholder="800"
                          value={monthlyPayment}
                          onChange={(e) => setMonthlyPayment(e.target.value)}
                          className="pl-9"
                          data-testid="input-monthly-payment"
                        />
                      </div>
                    </div>

                    {/* Trade-In Toggle */}
                    <div className="flex items-center justify-between py-2">
                      <Label htmlFor="include-trade-in" className="cursor-pointer">
                        Include Trade-In
                      </Label>
                      <Switch
                        id="include-trade-in"
                        checked={includeTradeIn}
                        onCheckedChange={setIncludeTradeIn}
                        data-testid="toggle-trade-in"
                      />
                    </div>

                    {/* Trade-In Value Field (conditional) */}
                    {includeTradeIn && (
                      <div className="space-y-2">
                        <Label htmlFor="trade-in-value">Estimated Trade Allowance</Label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="trade-in-value"
                            type="number"
                            placeholder="5000"
                            value={tradeInValue}
                            onChange={(e) => setTradeInValue(e.target.value)}
                            className="pl-9"
                            data-testid="input-trade-in-value"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Review & Sell Sections - 3 Column Layout */}
      <section className="w-full bg-section">
        <div className="mx-auto px-4 md:px-[10%] pb-6 max-w-[1800px]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Leave Dealer Review */}
            <Card className="hover-elevate">
              <CardContent className="p-6 text-center flex flex-col h-full">
                <Building2 className="w-10 h-10 mx-auto mb-3 text-primary" />
                <h3 className="text-xl font-bold mb-2" data-testid="dealer-review-title">
                  Rate Your Dealer
                </h3>
                <p className="text-sm text-muted-foreground mb-4 flex-1">
                  Share your experience to help others find trustworthy dealers. 
                  Your honest feedback makes a difference.
                </p>
                <Button 
                  onClick={() => router.push('/rv/search')}
                  data-testid="button-leave-dealer-review"
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Write a Dealer Review
                </Button>
              </CardContent>
            </Card>

            {/* Leave Review */}
            <Card className="hover-elevate">
              <CardContent className="p-6 text-center flex flex-col h-full">
                <Caravan className="w-10 h-10 mx-auto mb-3 text-primary" />
                <h3 className="text-xl font-bold mb-2" data-testid="rv-review-title">
                  Review Your {verticalConfig?.name || 'Vehicle'}
                </h3>
                <p className="text-sm text-muted-foreground mb-4 flex-1">
                  Own a {verticalConfig?.name?.toLowerCase() || 'vehicle'}? Share your insights on performance, features, and overall satisfaction with the community.
                </p>
                <Button 
                  onClick={() => router.push(`/${vertical}/search`)}
                  data-testid="button-leave-rv-review"
                >
                  <Star className="w-4 h-4 mr-2" />
                  Write a {verticalConfig?.name || 'Vehicle'} Review
                </Button>
              </CardContent>
            </Card>

            {/* Sell Your Vehicle */}
            <Card className="hover-elevate overflow-hidden">
              <div className="relative h-28">
                <Image
                  src={sellYourRvImg}
                  alt={`Sell your ${verticalConfig?.name?.toLowerCase() || 'vehicle'} on Searchshop`}
                  fill
                  sizes="400px"
                  className="object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 to-transparent"></div>
              </div>
              <CardContent className="p-4">
                <h3 className="text-base font-bold mb-1" data-testid="sell-rv-title">
                  Sell Your {verticalConfig?.name || 'Vehicle'} on Searchshop
                </h3>
                <p className="text-xs text-muted-foreground mb-2">
                  Reach thousands of qualified buyers nationwide.
                </p>
                <ul className="space-y-1 mb-3 text-xs">
                  <li className="flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-primary flex-shrink-0" />
                    <span>Free listing for private sellers</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <ThumbsUp className="w-3 h-3 text-primary flex-shrink-0" />
                    <span>Professional photos and descriptions</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <TrendingUp className="w-3 h-3 text-primary flex-shrink-0" />
                    <span>Price guidance based on market data</span>
                  </li>
                </ul>
                <div className="flex flex-col gap-2">
                  <Button 
                    size="sm"
                    onClick={() => router.push(`/${vertical}/sell`)}
                    data-testid="button-list-rv"
                  >
                    List Your {verticalConfig?.name || 'Vehicle'} Now
                  </Button>
                  <Button 
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/${vertical}/value`)}
                    data-testid="button-get-value"
                  >
                    Get Your {verticalConfig?.name || 'Vehicle'}'s Value
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Tips & Advice Section */}
      <section className="w-full bg-section">
        <div className="mx-auto px-4 md:px-[10%] pb-6 max-w-[1800px]">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold mb-2" data-testid="articles-title">
                {verticalConfig?.name || 'Vehicle'} Tips & Advice
              </h2>
              <p className="text-muted-foreground">
                Expert guides, tips, and insights for your {verticalConfig?.name?.toLowerCase() || 'vehicle'} journey
              </p>
            </div>
            <Button 
              variant="outline"
              onClick={() => router.push(`/${vertical}/articles`)}
              data-testid="button-view-all-articles"
            >
              View All Articles
            </Button>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {verticalArticles.map((article) => (
              <Card 
                key={article.id}
                className="hover-elevate active-elevate-2 cursor-pointer overflow-visible group"
                onClick={() => router.push(`/${vertical}/articles/${article.slug}`)}
                data-testid={`article-${article.id}`}
              >
                <div className="relative h-32 overflow-hidden bg-muted rounded-t-lg">
                  {article.image ? (
                    <Image
                      src={article.image}
                      alt={article.imageAlt || article.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <BookOpen className="w-10 h-10" />
                    </div>
                  )}
                  <Badge className="absolute top-2 left-2 text-xs" data-testid={`category-${article.id}`}>
                    {article.category}
                  </Badge>
                </div>
                <CardContent className="p-3">
                  <h3 className="font-bold text-sm mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                    {article.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                    {article.description}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {article.readTime}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>


      {/* CTA Section */}
      <section className="py-20 md:py-32 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-6 md:px-[10%] text-center">
          <h2 className="text-2xl md:text-4xl font-bold mb-4" data-testid="cta-title">
            Ready to Start Your Adventure?
          </h2>
          <p className="text-base md:text-lg mb-8 opacity-90">
            Join thousands of happy customers who found their perfect {verticalConfig?.name || 'vehicle'} on Searchshop
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center px-4 sm:px-0">
            <Button 
              size="lg" 
              variant="secondary"
              className="rounded-full px-8 font-semibold"
              onClick={() => router.push(`/${vertical}/search`)}
              data-testid="button-cta-browse"
            >
              Browse All {verticalConfig?.plural || 'Vehicles'}
            </Button>
            <Button 
              size="lg" 
              variant="default"
              style={{ backgroundColor: '#F8981D', borderColor: '#F8981D', color: 'white' }}
              className="rounded-full px-8 font-semibold hover:opacity-90"
              data-testid="button-cta-sell"
              onClick={() => router.push(`/sell?vertical=${vertical}`)}
            >
              Sell Your {verticalConfig?.name || 'Vehicle'}
            </Button>
          </div>
        </div>
      </section>

      <Footer />
      <BackToTop />
    </div>
  );
}
