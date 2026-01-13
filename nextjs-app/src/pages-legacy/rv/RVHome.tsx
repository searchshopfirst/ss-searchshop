import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useVertical } from "@/hooks/useVertical";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import SEOHead from "@/components/SEOHead";
import { AdZone } from "@/components/AdZone";
import { SignInPromptBanner } from "@/components/SignInPromptBanner";
import { VerticalPageStructuredData } from "@/components/VehicleStructuredData";
import { VERTICAL_LIST, VerticalPill } from "@/components/VerticalIcons";
import { AutocompleteSearchInput } from "@/components/AutocompleteSearchInput";
import { HomeSearchInput } from "@/components/HomeSearchInput";
import { CollectionBoxDisplay } from "@/components/CollectionBox";
import { VerticalFeaturedProducts } from "@/components/VerticalFeaturedProducts";
import TopDealsCarousel from "@/components/TopDealsCarousel";
import DealsUnderPriceCarousel from "@/components/DealsUnderPriceCarousel";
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
// RV type images - processed with pure white (#FFFFFF) backgrounds
import classALocalImgSrc from '@assets/b7741136-1e4d-4266-b0d2-663e18cf25d4_1765926733392_white.png';
const classAImgSrc = typeof classALocalImgSrc === 'string' ? classALocalImgSrc : classALocalImgSrc.src;
import classBLocalImgSrc from '@assets/Gemini_Generated_Image_ped2z7ped2z7ped2_1765925889326_white.png';
const classBImgSrc = typeof classBLocalImgSrc === 'string' ? classBLocalImgSrc : classBLocalImgSrc.src;
import classBPlusLocalImgSrc from '@assets/class-b-plus-motorhome-white.png';
const classBPlusImgSrc = typeof classBPlusLocalImgSrc === 'string' ? classBPlusLocalImgSrc : classBPlusLocalImgSrc.src;
import fifthWheelLocalImgSrc from '@assets/Gemini_Generated_Image_h1kwpah1kwpah1kw_1765925859612_white.png';
const fifthWheelImgSrc = typeof fifthWheelLocalImgSrc === 'string' ? fifthWheelLocalImgSrc : fifthWheelLocalImgSrc.src;
import classCLocalImgSrc from '@assets/Gemini_Generated_Image_xyz7kuxyz7kuxyz7_1765925898914_white.png';
const classCImgSrc = typeof classCLocalImgSrc === 'string' ? classCLocalImgSrc : classCLocalImgSrc.src;
import travelTrailerLocalImgSrc from '@assets/Gemini_Generated_Image_35is4p35is4p35is_1765925868513_white.png';
const travelTrailerImgSrc = typeof travelTrailerLocalImgSrc === 'string' ? travelTrailerLocalImgSrc : travelTrailerLocalImgSrc.src;
import popUpCamperLocalImgSrc from '@assets/Gemini_Generated_Image_30yink30yink30yi_1765925847788_white.png';
const popUpCamperImgSrc = typeof popUpCamperLocalImgSrc === 'string' ? popUpCamperLocalImgSrc : popUpCamperLocalImgSrc.src;
import destinationTrailerLocalImgSrc from '@assets/destination-trailer-white.png';
const destinationTrailerImgSrc = typeof destinationTrailerLocalImgSrc === 'string' ? destinationTrailerLocalImgSrc : destinationTrailerLocalImgSrc.src;
import teardropTrailerLocalImgSrc from '@assets/teardrop-trailer-white.png';
const teardropTrailerImgSrc = typeof teardropTrailerLocalImgSrc === 'string' ? teardropTrailerLocalImgSrc : teardropTrailerLocalImgSrc.src;
import truckCamperLocalImgSrc from '@assets/Gemini_Generated_Image_39hgz539hgz539hg_1765925811564_white.png';
const truckCamperImgSrc = typeof truckCamperLocalImgSrc === 'string' ? truckCamperLocalImgSrc : truckCamperLocalImgSrc.src;
import toyHaulerLocalImgSrc from '@assets/Gemini_Generated_Image_fvj3bnfvj3bnfvj3_1765925836420_white.png';
const toyHaulerImgSrc = typeof toyHaulerLocalImgSrc === 'string' ? toyHaulerLocalImgSrc : toyHaulerLocalImgSrc.src;
import expandableTrailerLocalImgSrc from '@assets/expandable-trailer-white.png';
const expandableTrailerImgSrc = typeof expandableTrailerLocalImgSrc === 'string' ? expandableTrailerLocalImgSrc : expandableTrailerLocalImgSrc.src;

// Boat type images - served from ImageKit CDN with smart cropping for consistent sizing
import cruiserLocalBoatImgSrc from '@assets/unnamed_1766413272485.jpg';
const cabinCruiserImgSrc = typeof cruiserLocalBoatImgSrc === 'string' ? cruiserLocalBoatImgSrc : cruiserLocalBoatImgSrc.src;
import pwcLocalImgSrc from '@assets/unnamed_1766413731093.jpg';
const pwcImgSrc = typeof pwcLocalImgSrc === 'string' ? pwcLocalImgSrc : pwcLocalImgSrc.src;
const skiWakeboardImgSrc = typeof skiWakeboardLocalImgSrc === 'string' ? skiWakeboardLocalImgSrc : skiWakeboardLocalImgSrc.src;
import deckBoatLocalImgSrc from '@assets/unnamed_1766414050030.jpg';
const deckBoatImgSrc = typeof deckBoatLocalImgSrc === 'string' ? deckBoatLocalImgSrc : deckBoatLocalImgSrc.src;
import pontoonLocalImgSrc from '@assets/unnamed_1766413674548.jpg';
const pontoonImgSrc = typeof pontoonLocalImgSrc === 'string' ? pontoonLocalImgSrc : pontoonLocalImgSrc.src;
import cuddyCabinLocalImgSrc from '@assets/cuddy-cabin-flipped.jpeg';
const cuddyCabinImgSrc = typeof cuddyCabinLocalImgSrc === 'string' ? cuddyCabinLocalImgSrc : cuddyCabinLocalImgSrc.src;
const cabinCruiserBoatImgSrc = typeof cruiserLocalBoatImgSrc === 'string' ? cruiserLocalBoatImgSrc : cruiserLocalBoatImgSrc.src;
import sportfishingLocalImgSrc from '@assets/unnamed_1766414238250.jpg';
const sportfishingImgSrc = typeof sportfishingLocalImgSrc === 'string' ? sportfishingLocalImgSrc : sportfishingLocalImgSrc.src;
import walkaroundLocalImgSrc from '@assets/walkaround-flipped.jpg';
const walkaroundImgSrc = typeof walkaroundLocalImgSrc === 'string' ? walkaroundLocalImgSrc : walkaroundLocalImgSrc.src;
import bowriderLocalImgSrc from '@assets/unnamed_1766413567988.jpg';
const bowriderImgSrc = typeof bowriderLocalImgSrc === 'string' ? bowriderLocalImgSrc : bowriderLocalImgSrc.src;
import bayBoatLocalImgSrc from '@assets/unnamed_1766414096990.jpg';
const bayBoatImgSrc = typeof bayBoatLocalImgSrc === 'string' ? bayBoatLocalImgSrc : bayBoatLocalImgSrc.src;
const bassBoatImgSrc = typeof bassBoatLocalImgSrc === 'string' ? bassBoatLocalImgSrc : bassBoatLocalImgSrc.src;
// Local cycle type images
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
import bassBoatLocalImgSrc from '@assets/unnamed_1766413620037.jpg';
import skiWakeboardLocalImgSrc from '@assets/unnamed_1766413968135.jpg';

// Cycle type image variables
const sportBikeImgSrc = typeof sportBikeLocalImgSrc === 'string' ? sportBikeLocalImgSrc : sportBikeLocalImgSrc.src;
const cruiserImgSrc = typeof cruiserLocalImgSrc === 'string' ? cruiserLocalImgSrc : cruiserLocalImgSrc.src;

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
import centerConsoleLocalImgSrc from '@assets/unnamed_1766414136897.jpg';
const centerConsoleImgSrc = typeof centerConsoleLocalImgSrc === 'string' ? centerConsoleLocalImgSrc : centerConsoleLocalImgSrc.src;

// ATV type images - using local assets
import atvSportLocalImgSrc from '@assets/unnamed_1766414283670.jpg';
import atvUtilityLocalImgSrc from '@assets/download_1766415023201.jpg';
import atvYouthLocalImgSrc from '@assets/unnamed_1766415199426.jpg';
import atvSideBySideLocalImgSrc from '@assets/unnamed_1766414445831.jpg';
import atvMudLocalImgSrc from '@assets/unnamed_1766414484608.jpg';
const atvMudImgSrc = typeof atvMudLocalImgSrc === 'string' ? atvMudLocalImgSrc : atvMudLocalImgSrc.src;
import atvRacingLocalImgSrc from '@assets/unnamed_1766415167750.jpg';
const atvRacingImgSrc = typeof atvRacingLocalImgSrc === 'string' ? atvRacingLocalImgSrc : atvRacingLocalImgSrc.src;
const atvRecreationalImgSrc = "https://ik.imagekit.io/searchshop/atv-types/tr:w-400,h-400,fo-auto,cm-pad_resize,bg-EDEDED,q-95,f-webp/atv-recreational-white.png";
const atvSideBySideImgSrc = typeof atvSideBySideLocalImgSrc === 'string' ? atvSideBySideLocalImgSrc : atvSideBySideLocalImgSrc.src;
const atvSportImgSrc = typeof atvSportLocalImgSrc === 'string' ? atvSportLocalImgSrc : atvSportLocalImgSrc.src;
const atvSportUtilityImgSrc = "https://ik.imagekit.io/searchshop/atv-types/tr:w-400,h-400,fo-auto,cm-pad_resize,bg-EDEDED,q-95,f-webp/atv-sport-utility-white.png";
const atvUtilityImgSrc = typeof atvUtilityLocalImgSrc === 'string' ? atvUtilityLocalImgSrc : atvUtilityLocalImgSrc.src;
const atvUtvImgSrc = typeof atvSideBySideLocalImgSrc === 'string' ? atvSideBySideLocalImgSrc : atvSideBySideLocalImgSrc.src;
const atvYouthImgSrc = typeof atvYouthLocalImgSrc === 'string' ? atvYouthLocalImgSrc : atvYouthLocalImgSrc.src;

// Snowmobile type images - served from ImageKit CDN with smart cropping for consistent sizing
import snowmobileCrossoverLocalImgSrc from '@assets/snowmobile-crossover-flipped.jpg';
const snowmobileCrossoverImgSrc = typeof snowmobileCrossoverLocalImgSrc === 'string' ? snowmobileCrossoverLocalImgSrc : snowmobileCrossoverLocalImgSrc.src;
import snowmobileMountainLocalImgSrc from '@assets/snowmobile-mountain-flipped.jpg';
const snowmobileMountainImgSrc = typeof snowmobileMountainLocalImgSrc === 'string' ? snowmobileMountainLocalImgSrc : snowmobileMountainLocalImgSrc.src;
import snowmobilePerformanceLocalImgSrc from '@assets/snowmobile-performance.jpg';
const snowmobilePerformanceImgSrc = typeof snowmobilePerformanceLocalImgSrc === 'string' ? snowmobilePerformanceLocalImgSrc : snowmobilePerformanceLocalImgSrc.src;
const snowmobileSportImgSrc = "https://ik.imagekit.io/searchshop/snowmobile-types/tr:w-400,h-400,fo-auto,cm-pad_resize,bg-EDEDED,q-95,f-webp/snowmobile-sport-v2.png";
import snowmobileTouringLocalImgSrc from '@assets/snowmobile-touring.jpg';
const snowmobileTouringImgSrc = typeof snowmobileTouringLocalImgSrc === 'string' ? snowmobileTouringLocalImgSrc : snowmobileTouringLocalImgSrc.src;
import snowmobileTrailLocalImgSrc from '@assets/snowmobile-trail.jpg';
const snowmobileTrailImgSrc = typeof snowmobileTrailLocalImgSrc === 'string' ? snowmobileTrailLocalImgSrc : snowmobileTrailLocalImgSrc.src;
const snowmobileUtilityImgSrc = "https://ik.imagekit.io/searchshop/snowmobile-types/tr:w-400,h-400,fo-auto,cm-pad_resize,bg-EDEDED,q-95,f-webp/snowmobile-utility-v2.png";
import snowmobileYouthLocalImgSrc from '@assets/snowmobile-youth.jpg';
const snowmobileYouthImgSrc = typeof snowmobileYouthLocalImgSrc === 'string' ? snowmobileYouthLocalImgSrc : snowmobileYouthLocalImgSrc.src;

const sellYourRvImg = "https://ik.imagekit.io/searchshop/rv-types/tr:w-1200,q-90,f-auto/sell-your-rv.jpg";
const heroImage = "https://ik.imagekit.io/searchshop/rv-types/tr:w-2400,q-85,f-auto/skyway-camping-hero.jpg";

export default function Home() {
  const [, setLocation] = useLocation();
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

  // Set white background (no frame)
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch articles from API - filtered by current vertical
  const { data: articlesData } = useQuery<{ articles: Article[] }>({
    queryKey: ["/api/articles", vertical],
    queryFn: async () => {
      const res = await fetch(`/api/articles?vertical=${vertical}&limit=8&sort=createdAt`);
      if (!res.ok) throw new Error('Failed to fetch articles');
      return res.json();
    },
    staleTime: 1000 * 60 * 15, // Cache for 15 minutes
    gcTime: 1000 * 60 * 60, // Keep in cache for 1 hour
  });

  // Fetch vehicle types with counts for current vertical - with staleTime
  // v2: Updated to show all types regardless of inventory count (LEFT JOIN)
  const { data: rvTypesData } = useQuery<{ types: (RvType & { vehicleCount: number })[] }>({
    queryKey: [`/api/${vertical}-types?includeCounts=true`, 'v2'],
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    gcTime: 1000 * 60 * 15, // Keep in cache for 15 minutes
  });


  const rvArticles = (articlesData?.articles || [])
    .filter((article) => article.status === "published")
    .slice(0, 6)
    .map((article) => ({
      id: article.id,
      slug: article.slug,
      title: article.title,
      description: article.description,
      category: article.category,
      readTime: article.readTime,
      image: article.imageUrl,
      date: article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "Draft",
    }));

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
    "cycle:chopper": "https://ik.imagekit.io/searchshop/cycle-types/tr:w-400,h-400,fo-auto,cm-pad_resize,bg-EDEDED,q-95,f-webp/cycle-chopper-v2.png",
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
    "atv:youth": typeof youthAtvLocalImgSrc === 'string' ? youthAtvLocalImgSrc : youthAtvLocalImgSrc.src,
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

  // Image positioning adjustments for specific vehicle types
  const imageAdjustments: Record<string, string> = {
    'convertible': '15px',
    'hatchback': '15px',
    'suv': '-30px',
    'crossover': '-25px',
    'coupe': '8px',
    'electric': '18px',
  };

  // Transform categories for display - use API data with vehicle counts for all verticals
  // Use vertical-prefixed keys for cycle/atv/snowmobile to avoid slug conflicts
  // Use type.standardName which contains the canonical name from rv_types table
  let rvCategories = (rvTypesData?.types || [])
    .map(type => {
      const needsPrefix = ['cycle', 'atv', 'snowmobile'].includes(vertical);
      const imageKey = needsPrefix ? `${vertical}:${type.searchSlug}` : type.searchSlug;
      return {
        id: type.id,
        name: type.standardName || type.displayName, // Prefer standardName, fallback to displayName
        searchSlug: type.searchSlug,
        count: type.vehicleCount.toLocaleString(),
        image: typeImageMap[imageKey] || null, // Allow null for placeholder display
        marginTop: imageAdjustments[type.searchSlug] || '0px',
      };
    });
  
  // Ensure Class B+ Motorhome is always shown for RV vertical even with 0 inventory
  if (vertical === 'rv' && !rvCategories.some(c => c.searchSlug === 'class-b-plus-motorhome')) {
    // Find the position after Class B Motorhome to insert Class B+
    const classBIndex = rvCategories.findIndex(c => c.searchSlug === 'class-b-motorhome');
    const classBPlusEntry = {
      id: 'class-b-plus-static',
      name: 'Class B+ Motorhome',
      searchSlug: 'class-b-plus-motorhome',
      count: '0',
      image: typeImageMap['class-b-plus-motorhome'] || null,
      marginTop: imageAdjustments['class-b-plus-motorhome'] || '0px',
    };
    if (classBIndex >= 0) {
      rvCategories.splice(classBIndex + 1, 0, classBPlusEntry);
    } else {
      rvCategories.push(classBPlusEntry);
    }
  }

  // Fetch popular searches from API based on vertical zone
  const { data: popularSearchesData } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ['/api/popular-searches', `${vertical}_home`],
    queryFn: async () => {
      const res = await fetch(`/api/popular-searches/${vertical}_home`);
      if (!res.ok) throw new Error('Failed to fetch popular searches');
      return res.json();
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

  // Fetch featured dealers from API - filtered by vertical (with staleTime)
  const { data: featuredDealersData } = useQuery<{ dealers: Dealer[] }>({
    queryKey: ["/api/dealers/featured", vertical],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/featured?limit=4&vertical=${vertical}`);
      if (!res.ok) throw new Error("Failed to fetch featured dealers");
      return res.json();
    },
    staleTime: 1000 * 60 * 10, // Cache for 10 minutes
    gcTime: 1000 * 60 * 30, // Keep in cache for 30 minutes
  });

  const featuredDealers = featuredDealersData?.dealers || [];

  // Fetch featured manufacturers from API - filtered by vertical (with staleTime)
  // Note: v2 added to queryKey to bust cache after adding logoUrl support
  const { data: featuredManufacturersData } = useQuery<{ manufacturers: any[] }>({
    queryKey: ["/api/manufacturers/featured", vertical, "v2"],
    queryFn: async () => {
      const res = await fetch(`/api/manufacturers/featured?vertical=${vertical}`);
      if (!res.ok) throw new Error("Failed to fetch featured manufacturers");
      return res.json();
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    gcTime: 1000 * 60 * 30, // Keep in cache for 30 minutes
  });

  const featuredManufacturers = featuredManufacturersData?.manufacturers || [];

  // Update scroll arrow visibility based on scroll position
  useEffect(() => {
    const updateScrollButtons = () => {
      const container = document.getElementById('manufacturers-scroll');
      if (!container) return;

      const { scrollLeft, scrollWidth, clientWidth } = container;
      
      // Can scroll left if not at the start
      setCanScrollLeft(scrollLeft > 0);
      
      // Can scroll right if not at the end (with 1px tolerance for rounding)
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
    };

    const container = document.getElementById('manufacturers-scroll');
    if (container) {
      // Initial check
      updateScrollButtons();
      
      // Listen for scroll events
      container.addEventListener('scroll', updateScrollButtons);
      
      // Listen for window resize (affects clientWidth)
      window.addEventListener('resize', updateScrollButtons);
      
      return () => {
        container.removeEventListener('scroll', updateScrollButtons);
        window.removeEventListener('resize', updateScrollButtons);
      };
    }
  }, [featuredManufacturers]); // Re-run when manufacturers data changes

  return (
    <div className="min-h-screen  flex flex-col">
      <SEOHead
        title={verticalConfig?.seo?.home?.title || `${verticalConfig?.plural || 'Vehicles'} for Sale`}
        description={verticalConfig?.seo?.home?.description || `Find your perfect ${verticalConfig?.name || 'vehicle'} from thousands of listings nationwide.`}
        keywords={verticalConfig?.seo?.home?.keywords || []}
        ogType="website"
        canonical={window.location.origin + `/${vertical}/`}
        vertical={verticalConfig || undefined}
      />
      <VerticalPageStructuredData
        vertical={vertical || 'rv'}
        title={verticalConfig?.seo?.home?.title || `${verticalConfig?.plural || 'RVs'} for Sale`}
        description={verticalConfig?.seo?.home?.description || `Find your perfect ${verticalConfig?.name || 'RV'} from thousands of listings nationwide.`}
        url={`${window.location.origin}/${vertical}/`}
        breadcrumbs={[
          { name: 'Home', url: window.location.origin },
          { name: verticalConfig?.plural || 'RVs', url: `${window.location.origin}/${vertical}/` }
        ]}
      />
      
      {/* Hero Section - reduced height with search card overlapping bottom */}
      <section className="relative pt-16 md:pt-[69px] pb-0 overflow-visible z-10" style={{ background: 'hsl(206, 80%, 39%)' }}>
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
        <div className="relative mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
          <div className="max-w-3xl mx-auto text-center pt-2 md:mt-0 md:pt-10">
                <h1 className="hidden md:block text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="hero-title">
                  {verticalConfig?.hero.headline || "Find Your Dream RV"}
                </h1>
                <p className="hidden md:block text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-4">
                  {verticalConfig?.hero.subheadline || "Search thousands of RVs from trusted dealers nationwide."}
                </p>
                
                {/* Hero Search - positioned to overlap hero bottom */}
                <div className="translate-y-[25%] md:translate-y-[35%]">
                  <Card className="shadow-lg relative z-50">
                    <CardContent className="p-6 pb-8 overflow-visible">
                      {/* Quick filter links */}
                      <div className="flex flex-wrap justify-center gap-2 mb-4">
                        <button 
                          onClick={() => setLocation(`/${vertical}/search?greatDealsOnly=true`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-great-deals"
                        >
                          <TrendingDown className="w-4 h-4" />
                          Great Deals
                        </button>
                        <button 
                          onClick={() => setLocation(`/${vertical}/search?sortBy=newest`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-new-arrivals"
                        >
                          <Sparkles className="w-4 h-4" />
                          New Arrivals
                        </button>
                        <button 
                          onClick={() => setLocation(`/${vertical}/search?maxPrice=50000`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-foreground bg-muted hover:bg-muted/80 rounded-full transition-colors"
                          data-testid="link-under-50k"
                        >
                          <DollarSign className="w-4 h-4" />
                          Under $50k
                        </button>
                        <button 
                          onClick={() => setLocation(`/${vertical}/search?maxPrice=25000`)}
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
                          setLocation(`/${vertical}/search?${params.toString()}`);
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
                          onClick={() => setLocation(`/${vertical}/search?condition=New`)}
                          data-testid="button-shop-new"
                        >
                          Shop New
                        </Button>
                        <Button 
                          variant="outline" 
                          className="min-w-[100px]"
                          onClick={() => setLocation(`/${vertical}/search?condition=Used`)}
                          data-testid="button-shop-used"
                        >
                          Shop Used
                        </Button>
                        <Button 
                          variant="outline" 
                          className="min-w-[100px]"
                          onClick={() => setLocation('/sell')}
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
                              onClick={() => setLocation(`/${v.slug}`)}
                            />
                          ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
          </div>
        </div>
      </section>

      {/* Gray background section - from below hero to below popular searches */}
      <div className="relative z-0 pt-[50px] md:pt-20" style={{ background: '#F4F8FA' }}>
        <div className="mx-auto" style={{ maxWidth: '1800px' }}>

      {/* Browse by Category */}
      <section className="pt-8 pb-2">
        <div className="px-4 md:px-[10%]">
          <div className="text-center mb-4">
            <h2 className="text-2xl font-bold mb-3" data-testid="category-title">
              Browse by {verticalConfig?.name || 'RV'} Type
            </h2>
            <div className="w-16 h-1 mx-auto rounded-full" style={{ background: 'hsl(206, 80%, 39%)' }} />
          </div>
          
          {/* Mobile: horizontal scroll */}
          <div className="md:hidden -mx-4 px-4">
            <div className="flex gap-3 overflow-x-auto pb-4 snap-x snap-mandatory" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}>
              {rvCategories.map((category) => (
                <Card 
                  key={category.id}
                  style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}
                  className="hover-elevate active-elevate-2 cursor-pointer hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)] transition-all flex-shrink-0 snap-start"
                  onClick={() => setLocation(`/${vertical}/search?${vertical}Type=${category.searchSlug}`)}
                  data-testid={`category-${category.searchSlug}`}
                >
                  <CardContent className="py-0 px-0 flex flex-col w-24">
                    <div
                      className="flex items-center justify-center overflow-hidden rounded-t-lg aspect-square"
                      style={{ backgroundColor: '#FFFFFF' }}
                    >
                      {category.image ? (
                        <img
                          src={category.image}
                          alt={category.name}
                          className="w-full h-full object-contain"
                          style={{
                            ...(category.marginTop && category.marginTop !== '0px' ? { marginTop: category.marginTop } : {}),
                            ...(['class-b-motorhome', 'expandable-trailer', 'park-model', 'bass-boat', 'bay-boat', 'bowrider', 'center-console', 'cruiser', 'cuddy-cabin', 'ski-wakeboard', 'sportfishing', 'walkaround'].includes(category.searchSlug) ? { transform: 'scaleX(-1)' } : {})
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="text-center py-2 bg-white rounded-b-lg">
                      <h3 className="text-xs font-bold">{category.name.replace(' Motorhome', '')}</h3>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
          
          {/* Tablet/Desktop: grid layout */}
          <div className="hidden md:grid md:grid-cols-4 lg:grid-cols-6 gap-4">
            {rvCategories.map((category) => (
              <Card 
                key={category.id}
                style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}
                className="hover-elevate active-elevate-2 cursor-pointer hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)] transition-all aspect-square p-0"
                onClick={() => setLocation(`/${vertical}/search?${vertical}Type=${category.searchSlug}`)}
                data-testid={`category-${category.searchSlug}-desktop`}
              >
                <CardContent className="py-0 px-0 h-full flex flex-col">
                  <div
                    className="flex items-center justify-center overflow-hidden flex-1 rounded-t-lg"
                    style={{ backgroundColor: '#FFFFFF' }}
                  >
                    {category.image ? (
                      <img
                        src={category.image}
                        alt={category.name}
                        className="w-full h-full object-contain"
                        style={{
                          ...(category.marginTop && category.marginTop !== '0px' ? { marginTop: category.marginTop } : {}),
                          ...(['class-b-motorhome', 'expandable-trailer', 'park-model', 'bass-boat', 'bay-boat', 'bowrider', 'center-console', 'cruiser', 'cuddy-cabin', 'ski-wakeboard', 'sportfishing', 'walkaround'].includes(category.searchSlug) ? { transform: 'scaleX(-1)' } : {})
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="text-center py-2 bg-white rounded-b-lg">
                    <h3 className="text-sm font-bold">{category.name.replace(' Motorhome', '')}</h3>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Biggest Discounts Carousel */}
      <TopDealsCarousel vertical={vertical} limit={20} />

      {/* Deals Under $X Carousel */}
      <DealsUnderPriceCarousel vertical={vertical} limit={20} />

      {/* Sign In Prompt Banner */}
      <SignInPromptBanner />

      {/* Popular Searches & Banner Ad Section - Single Column Layout */}
      <section className="py-6" style={{ backgroundColor: '#F4F8FA' }} data-testid="popular-searches-section">
        <div className="px-4 md:px-[10%]">
          <div className="px-4">
            <h2 className="text-2xl font-bold mb-6" data-testid="popular-searches-title">
              Popular Searches
            </h2>
            <div className="flex flex-wrap gap-2" data-testid="popular-searches-container">
              {popularSearches.length > 0 ? (
                popularSearches.slice(0, 10).map((search) => (
                  <button
                    key={search.id}
                    onClick={() => setLocation(search.url)}
                    data-testid={`popular-search-${search.id}`}
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover-elevate h-8 px-3 bg-[#EBF5FE] border border-[#3F6EAF] text-[#3F6EAF]"
                  >
                    {search.label}
                  </button>
                ))
              ) : null}
            </div>
          </div>
          {/* Centered Banner Ad - 50% scale with white background */}
          <div className="py-4 lg:py-6 flex justify-center">
            <AdZone zoneKey="home-hero-banner" className="flex justify-center" scale={1.125} />
          </div>
        </div>
      </section>

      {/* Curated Collection Boxes */}
      <section className="py-8 w-full" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
          <h2 className="text-2xl font-bold mb-6" data-testid="heading-featured-categories">Featured Categories</h2>
          <CollectionBoxDisplay zone={`${vertical}_home`} />
        </div>
      </section>

      {/* Featured Products/Accessories */}
      <section className="py-8 w-full" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
          <VerticalFeaturedProducts vertical={vertical} />
        </div>
      </section>

      {/* Featured Dealers */}
      {featuredDealers.length > 0 && (
        <section className="w-full" style={{ backgroundColor: '#F4F8FA' }}>
          <div className="mx-auto px-4 md:px-[10%] pt-0 pb-8" style={{ maxWidth: '1800px' }}>
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold mb-2" data-testid="featured-dealers-title">
                Featured {verticalConfig?.name || 'RV'} Dealers
              </h2>
              <div className="w-12 h-1 mx-auto mb-2 rounded-full" style={{ background: 'hsl(206, 80%, 39%)' }} />
              <p className="text-base text-muted-foreground">
                Trusted dealers with exceptional service and selection
              </p>
            </div>
            
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 px-4 md:px-0">
              {featuredDealers.map((dealer) => (
                <Card 
                  key={dealer.id}
                  className="hover-elevate active-elevate-2 cursor-pointer text-center hover:border-primary/50 transition-all relative overflow-visible"
                  onClick={() => setLocation(`/dealers/${dealer.id}`)}
                  data-testid={`featured-dealer-${dealer.id}`}
                >
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10">
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] md:text-xs font-semibold text-white" style={{ background: 'hsl(206, 80%, 39%)' }}>
                      <Star className="w-2.5 h-2.5 md:w-3 md:h-3 fill-white" />
                      Featured
                    </span>
                  </div>
                  <CardContent className="p-3 md:p-4 pt-4 md:pt-5">
                    {dealer.logoUrl ? (
                      <div className="h-12 md:h-16 w-full overflow-hidden mx-auto mb-2 md:mb-3 bg-muted rounded-md flex items-center justify-center p-1.5 md:p-2">
                        <img
                          src={dealer.logoUrl}
                          alt={dealer.name}
                          className="max-h-full max-w-full object-contain"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                    ) : (
                      <div className="h-12 md:h-16 w-full mx-auto mb-2 md:mb-3 bg-primary/15 flex items-center justify-center rounded-md">
                        <Building2 className="w-8 h-8 md:w-10 md:h-10 text-primary" />
                      </div>
                    )}
                    <h3 className="font-bold text-xs md:text-base mb-1 md:mb-1.5 line-clamp-1">{dealer.name}</h3>
                    <div className="flex items-center justify-center gap-0.5 md:gap-1 mb-1 md:mb-1.5">
                      <Star className="w-3 h-3 md:w-3.5 md:h-3.5 fill-primary text-primary" />
                      <span className="font-semibold text-xs md:text-sm">{dealer.rating || "4.5"}</span>
                      <span className="text-[10px] md:text-xs text-muted-foreground">
                        ({dealer.reviewCount || 0})
                      </span>
                    </div>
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
                        setLocation(`/dealers/${dealer.id}`);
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
        <section className="w-full" style={{ backgroundColor: '#F4F8FA' }}>
          <div className="mx-auto px-4 md:px-[10%] pt-0 pb-8" style={{ maxWidth: '1800px' }}>
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold mb-2" data-testid="featured-manufacturers-title">
                Featured {verticalConfig?.name || 'RV'} Manufacturers
              </h2>
              <div className="w-16 h-1 mx-auto mb-3 rounded-full" style={{ background: 'hsl(206, 80%, 39%)' }} />
              <p className="text-lg text-muted-foreground">
                Explore {verticalConfig?.plural || 'RVs'} from the most trusted brands in the industry
              </p>
            </div>
            
            <div className="relative px-4" style={{ paddingLeft: '3%', paddingRight: '3%' }}>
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
                    onClick={() => setLocation(`/manufacturers/${manufacturer.slug}`)}
                    data-testid={`featured-manufacturer-${manufacturer.id}`}
                  >
                    <CardContent className="p-4">
                      <div 
                        className="mx-auto mb-3 overflow-hidden rounded-md flex items-center justify-center bg-muted"
                        style={{ height: '160px', width: '100%' }}
                      >
                        {manufacturer.logoUrl ? (
                          <img
                            src={manufacturer.logoUrl}
                            alt={manufacturer.name}
                            loading="lazy"
                            decoding="async"
                            style={{ 
                              maxWidth: '100%',
                              maxHeight: '100%',
                              objectFit: 'contain',
                              imageRendering: 'auto',
                            }}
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
      <section className="w-full" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%] pt-0 pb-8" style={{ maxWidth: '1800px' }}>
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

                    <div className="space-y-2">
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

      {/* Review Sections */}
      <section className="w-full" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%] pt-0 pb-8" style={{ maxWidth: '1800px' }}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Leave Dealer Review */}
            <Card className="hover-elevate">
              <CardContent className="p-8 text-center">
                <Building2 className="w-12 h-12 mx-auto mb-4 text-primary" />
                <h3 className="text-2xl font-bold mb-3" data-testid="dealer-review-title">
                  Rate Your Dealer
                </h3>
                <p className="text-muted-foreground mb-6">
                  Share your experience to help others find trustworthy dealers. 
                  Your honest feedback makes a difference.
                </p>
                <Button 
                  size="lg"
                  onClick={() => setLocation('/rv/search')}
                  data-testid="button-leave-dealer-review"
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Write a Dealer Review
                </Button>
              </CardContent>
            </Card>

            {/* Leave RV Review */}
            <Card className="hover-elevate">
              <CardContent className="p-8 text-center">
                <Caravan className="w-12 h-12 mx-auto mb-4 text-primary" />
                <h3 className="text-2xl font-bold mb-3" data-testid="rv-review-title">
                  Review Your RV
                </h3>
                <p className="text-muted-foreground mb-6">
                  Own an RV? Share your insights on performance, features, and overall satisfaction with the community.
                </p>
                <Button 
                  size="lg"
                  onClick={() => setLocation('/rv/search')}
                  data-testid="button-leave-rv-review"
                >
                  <Star className="w-4 h-4 mr-2" />
                  Write an RV Review
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Sell Your RV Section */}
      <section className="w-full" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%] pt-0 pb-8" style={{ maxWidth: '1800px' }}>
          <Card className="overflow-hidden">
            <div className="grid md:grid-cols-2 gap-0">
              <div className="relative h-64 md:h-auto">
                <img
                  src={sellYourRvImg}
                  alt="Mobile phone displaying Your Offer of $57,729 for selling an RV on Searchshop platform"
                  className="w-full h-full md:min-h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent"></div>
              </div>
              <CardContent className="p-5 md:p-6 flex flex-col justify-center">
                <h3 className="text-xl md:text-2xl font-bold mb-2" data-testid="sell-rv-title">
                  Sell Your RV on Searchshop
                </h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Reach thousands of qualified buyers nationwide. Our platform makes it easy to list your RV and get top dollar.
                </p>
                <ul className="space-y-1.5 mb-4 text-sm">
                  <li className="flex items-start gap-2">
                    <Shield className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Free listing for private sellers</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <ThumbsUp className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Professional photos and descriptions</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <TrendingUp className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Price guidance based on market data</span>
                  </li>
                </ul>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button 
                    onClick={() => setLocation('/rv/search')}
                    data-testid="button-list-rv"
                  >
                    List Your RV Now
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => setLocation('/rv/search')}
                    data-testid="button-get-value"
                  >
                    Get Your RV's Value
                  </Button>
                </div>
              </CardContent>
            </div>
          </Card>
        </div>
      </section>

      {/* RV Tips & Advice Section */}
      <section className="w-full" style={{ backgroundColor: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%] pt-0 pb-8" style={{ maxWidth: '1800px' }}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold mb-2" data-testid="articles-title">
                RV Tips & Advice
              </h2>
              <p className="text-muted-foreground">
                Expert guides, tips, and insights to enhance your RV lifestyle
              </p>
            </div>
            <Button 
              variant="outline"
              onClick={() => setLocation(`/${vertical}/articles`)}
              data-testid="button-view-all-articles"
            >
              View All Articles
            </Button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rvArticles.map((article) => (
              <Card 
                key={article.id}
                className="hover-elevate active-elevate-2 cursor-pointer overflow-hidden group"
                onClick={() => setLocation(`/rv/articles/${article.slug}`)}
                data-testid={`article-${article.id}`}
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={article.image}
                    alt={article.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                  <Badge className="absolute top-3 left-3" data-testid={`category-${article.id}`}>
                    {article.category}
                  </Badge>
                </div>
                <CardContent className="p-5">
                  <h3 className="font-bold text-lg mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                    {article.title}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                    {article.description}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {article.readTime}
                    </div>
                    <div>{article.date}</div>
                  </div>
                  <div className="mt-4 pt-4 border-t">
                    <div className="flex items-center text-sm font-medium text-primary group-hover:gap-2 transition-all">
                      <BookOpen className="w-4 h-4 mr-1" />
                      Read Article
                      <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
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
          <h2 className="text-2xl font-bold mb-4" data-testid="cta-title">
            Ready to Start Your Adventure?
          </h2>
          <p className="text-base md:text-lg mb-8 opacity-90">
            Join thousands of happy customers who found their perfect RV on Searchshop
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center px-4 sm:px-0">
            <Button 
              size="lg" 
              variant="secondary"
              className="rounded-full px-8 font-semibold"
              onClick={() => setLocation('/rv/search')}
              data-testid="button-cta-browse"
            >
              Browse All RVs
            </Button>
            <Button 
              size="lg" 
              variant="default"
              style={{ backgroundColor: '#F8981D', borderColor: '#F8981D', color: 'white' }}
              className="rounded-full px-8 font-semibold hover:opacity-90"
              data-testid="button-cta-sell"
              onClick={() => setLocation('/sell')}
            >
              Sell Your RV
            </Button>
          </div>
        </div>
      </section>

      <Footer />
      <BackToTop />
    </div>
  </div>
</div>
  );
}
