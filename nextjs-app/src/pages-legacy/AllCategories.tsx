import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { Truck, Ship, Bike, Car, Snowflake, TreePine } from "lucide-react";
import trailLocalImgSrc from "@assets/trail-flipped.jpg";
import dualSportFlippedImgSrc from "@assets/dual-sport-flipped.jpg";
import adventureFlippedImgSrc from "@assets/adventure-flipped.jpg";
import electricFlippedImgSrc from "@assets/electric-flipped.jpg";
import scooterLocalImgSrc from "@assets/scooter.jpg";
import cruiserFlippedImgSrc from "@assets/cruiser-flipped.jpg";
import cafeRacerFlippedImgSrc from "@assets/cafe-racer-flipped.jpg";
import motocrossFlippedImgSrc from "@assets/motocross-flipped.jpg";
import nakedBikeFlippedImgSrc from "@assets/naked-bike-flipped.jpg";
import standardFlippedImgSrc from "@assets/standard-flipped.jpg";
import touringFlippedImgSrc from "@assets/touring-flipped.jpg";
import sportBikeFlippedImgSrc from "@assets/unnamed_1766415344300.jpg";
import rvClassAWhiteImgSrc from "@assets/rv-class-a-new.png";
import rvClassBWhiteImgSrc from "@assets/rv-class-b-new.png";
import rvClassBPlusWhiteImgSrc from "@assets/rv-class-b-plus-new.png";
import rvClassCWhiteImgSrc from "@assets/rv-class-c-new.png";
import rvFifthWheelWhiteImgSrc from "@assets/rv-fifth-wheel-new.png";
import rvTravelTrailerWhiteImgSrc from "@assets/rv-travel-trailer-new.png";
import rvPopUpCamperWhiteImgSrc from "@assets/rv-pop-up-camper-white.png";
import rvTeardropTrailerWhiteImgSrc from "@assets/rv-teardrop-trailer-new.png";
import rvTruckCamperWhiteImgSrc from "@assets/rv-truck-camper-new.png";
import rvToyHaulerWhiteImgSrc from "@assets/rv-toy-hauler-new.png";
import rvExpandableTrailerWhiteImgSrc from "@assets/rv-expandable-trailer-new.png";
import rvDestinationTrailerWhiteImgSrc from "@assets/rv-destination-trailer-new.png";
import rvPopUpCamperNewImgSrc from "@assets/Gemini_Generated_Image_fvj3bnfvj3bnfvj3_1765925836420_white.png";
import autoSedanWhiteImgSrc from "@assets/image_1766354407230.jpeg";
import autoMinivanWhiteImgSrc from "@assets/unnamed_1766411650697.jpg";
import autoCoupeWhiteImgSrc from "@assets/unnamed_1766412369416.jpg";
import autoVanWhiteImgSrc from "@assets/image_1766353755383.jpeg";
import autoConvertibleWhiteImgSrc from "@assets/image_1766353545154.jpeg";
import autoTruckWhiteImgSrc from "@assets/unnamed_1766347073326.jpg";
import autoSuvWhiteImgSrc from "@assets/unnamed_1766412324694.jpg";
import autoWagonWhiteImgSrc from "@assets/image_1766352268081.jpeg";
import autoSportscarWhiteImgSrc from "@assets/image_1766411900279.png";
import autoElectricWhiteImgSrc from "@assets/image_1766354593788.jpeg";
import autoLuxuryWhiteImgSrc from "@assets/image_1766354289768.jpeg";
import autoHatchbackWhiteImgSrc from "@assets/image_1766353875737.jpeg";
import autoCrossoverWhiteImgSrc from "@assets/auto-crossover-white.png";
import boatCenterConsoleWhiteImgSrc from "@assets/unnamed_1766414136897.jpg";
import boatCruiserWhiteImgSrc from "@assets/unnamed_1766413272485.jpg";
import boatCuddyCabinWhiteImgSrc from "@assets/cuddy-cabin-flipped.jpeg";
import boatDeckBoatWhiteImgSrc from "@assets/unnamed_1766414050030.jpg";
import boatPontoonWhiteImgSrc from "@assets/unnamed_1766413674548.jpg";
import boatPwcImgSrc from "@assets/unnamed_1766413731093.jpg";
import boatSkiWakeboardWhiteImgSrc from "@assets/unnamed_1766413968135.jpg";
import boatSportfishingWhiteImgSrc from "@assets/unnamed_1766414238250.jpg";
import boatWalkaroundWhiteImgSrc from "@assets/walkaround-flipped.jpg";
import boatBassBoatImgSrc from "@assets/unnamed_1766413620037.jpg";
import bayBoatFlippedImgSrc from "@assets/unnamed_1766414096990.jpg";
import boatBowriderImgSrc from "@assets/unnamed_1766413567988.jpg";
import atvMudTrailImgSrc from "@assets/unnamed_1766414484608.jpg";
import atvRacingImgSrc from "@assets/unnamed_1766415167750.jpg";
import atvSideBySideImgSrc from "@assets/unnamed_1766414445831.jpg";
import atvSportImgSrc from "@assets/unnamed_1766414283670.jpg";
import atvUtilityImgSrc from "@assets/download_1766415023201.jpg";
import atvYouthImgSrc from "@assets/unnamed_1766415199426.jpg";

const chopperImgSrc =
  "https://ik.imagekit.io/searchshop/cycle-types/tr:w-1200,q-100,bg-FFFFFF/cycle-chopper.png";
const trailImgSrc =
  typeof trailLocalImgSrc === "string"
    ? trailLocalImgSrc
    : trailLocalImgSrc.src;
const dualSportImgSrc =
  typeof dualSportFlippedImgSrc === "string"
    ? dualSportFlippedImgSrc
    : dualSportFlippedImgSrc.src;
const adventureImgSrc =
  typeof adventureFlippedImgSrc === "string"
    ? adventureFlippedImgSrc
    : adventureFlippedImgSrc.src;
const electricImgSrc =
  typeof electricFlippedImgSrc === "string"
    ? electricFlippedImgSrc
    : electricFlippedImgSrc.src;
const scooterImgSrc =
  typeof scooterLocalImgSrc === "string"
    ? scooterLocalImgSrc
    : scooterLocalImgSrc.src;
const cruiserImgSrc =
  typeof cruiserFlippedImgSrc === "string"
    ? cruiserFlippedImgSrc
    : cruiserFlippedImgSrc.src;
const cafeRacerImgSrc =
  typeof cafeRacerFlippedImgSrc === "string"
    ? cafeRacerFlippedImgSrc
    : cafeRacerFlippedImgSrc.src;
const motocrossImgSrc =
  typeof motocrossFlippedImgSrc === "string"
    ? motocrossFlippedImgSrc
    : motocrossFlippedImgSrc.src;
const nakedBikeImgSrc =
  typeof nakedBikeFlippedImgSrc === "string"
    ? nakedBikeFlippedImgSrc
    : nakedBikeFlippedImgSrc.src;
const standardImgSrc =
  typeof standardFlippedImgSrc === "string"
    ? standardFlippedImgSrc
    : standardFlippedImgSrc.src;
const touringImgSrc =
  typeof touringFlippedImgSrc === "string"
    ? touringFlippedImgSrc
    : touringFlippedImgSrc.src;
const sportBikeImgSrc =
  typeof sportBikeFlippedImgSrc === "string"
    ? sportBikeFlippedImgSrc
    : sportBikeFlippedImgSrc.src;
const classAImgSrc =
  typeof rvClassAWhiteImgSrc === "string"
    ? rvClassAWhiteImgSrc
    : rvClassAWhiteImgSrc.src;
const classBImgSrc =
  typeof rvClassBWhiteImgSrc === "string"
    ? rvClassBWhiteImgSrc
    : rvClassBWhiteImgSrc.src;
const classBPlusImgSrc =
  typeof rvClassBPlusWhiteImgSrc === "string"
    ? rvClassBPlusWhiteImgSrc
    : rvClassBPlusWhiteImgSrc.src;
const classCImgSrc =
  typeof rvClassCWhiteImgSrc === "string"
    ? rvClassCWhiteImgSrc
    : rvClassCWhiteImgSrc.src;
const fifthWheelImgSrc =
  typeof rvFifthWheelWhiteImgSrc === "string"
    ? rvFifthWheelWhiteImgSrc
    : rvFifthWheelWhiteImgSrc.src;
const travelTrailerImgSrc =
  typeof rvTravelTrailerWhiteImgSrc === "string"
    ? rvTravelTrailerWhiteImgSrc
    : rvTravelTrailerWhiteImgSrc.src;
const popUpCamperImgSrc =
  typeof rvPopUpCamperNewImgSrc === "string"
    ? rvPopUpCamperNewImgSrc
    : rvPopUpCamperNewImgSrc.src;
const teardropTrailerImgSrc =
  typeof rvTeardropTrailerWhiteImgSrc === "string"
    ? rvTeardropTrailerWhiteImgSrc
    : rvTeardropTrailerWhiteImgSrc.src;
const truckCamperImgSrc =
  typeof rvTruckCamperWhiteImgSrc === "string"
    ? rvTruckCamperWhiteImgSrc
    : rvTruckCamperWhiteImgSrc.src;
const toyHaulerImgSrc =
  typeof rvToyHaulerWhiteImgSrc === "string"
    ? rvToyHaulerWhiteImgSrc
    : rvToyHaulerWhiteImgSrc.src;
const expandableTrailerImgSrc =
  typeof rvExpandableTrailerWhiteImgSrc === "string"
    ? rvExpandableTrailerWhiteImgSrc
    : rvExpandableTrailerWhiteImgSrc.src;
const destinationTrailerImgSrc =
  typeof rvDestinationTrailerWhiteImgSrc === "string"
    ? rvDestinationTrailerWhiteImgSrc
    : rvDestinationTrailerWhiteImgSrc.src;
const sedanImgSrc =
  typeof autoSedanWhiteImgSrc === "string"
    ? autoSedanWhiteImgSrc
    : autoSedanWhiteImgSrc.src;
const minivanImgSrc =
  typeof autoMinivanWhiteImgSrc === "string"
    ? autoMinivanWhiteImgSrc
    : autoMinivanWhiteImgSrc.src;
const coupeImgSrc =
  typeof autoCoupeWhiteImgSrc === "string"
    ? autoCoupeWhiteImgSrc
    : autoCoupeWhiteImgSrc.src;
const vanImgSrc =
  typeof autoVanWhiteImgSrc === "string"
    ? autoVanWhiteImgSrc
    : autoVanWhiteImgSrc.src;
const convertibleImgSrc =
  typeof autoConvertibleWhiteImgSrc === "string"
    ? autoConvertibleWhiteImgSrc
    : autoConvertibleWhiteImgSrc.src;
const truckImgSrc =
  typeof autoTruckWhiteImgSrc === "string"
    ? autoTruckWhiteImgSrc
    : autoTruckWhiteImgSrc.src;
const suvImgSrc =
  typeof autoSuvWhiteImgSrc === "string"
    ? autoSuvWhiteImgSrc
    : autoSuvWhiteImgSrc.src;
const wagonImgSrc =
  typeof autoWagonWhiteImgSrc === "string"
    ? autoWagonWhiteImgSrc
    : autoWagonWhiteImgSrc.src;
const sportsCarImgSrc =
  typeof autoSportscarWhiteImgSrc === "string"
    ? autoSportscarWhiteImgSrc
    : autoSportscarWhiteImgSrc.src;
const autoElectricImgSrc =
  typeof autoElectricWhiteImgSrc === "string"
    ? autoElectricWhiteImgSrc
    : autoElectricWhiteImgSrc.src;
const luxuryImgSrc =
  typeof autoLuxuryWhiteImgSrc === "string"
    ? autoLuxuryWhiteImgSrc
    : autoLuxuryWhiteImgSrc.src;
const hatchbackImgSrc =
  typeof autoHatchbackWhiteImgSrc === "string"
    ? autoHatchbackWhiteImgSrc
    : autoHatchbackWhiteImgSrc.src;
const crossoverImgSrc =
  typeof autoCrossoverWhiteImgSrc === "string"
    ? autoCrossoverWhiteImgSrc
    : autoCrossoverWhiteImgSrc.src;
const centerConsoleImgSrc =
  typeof boatCenterConsoleWhiteImgSrc === "string"
    ? boatCenterConsoleWhiteImgSrc
    : boatCenterConsoleWhiteImgSrc.src;
const cabinCruiserImgSrc =
  typeof boatCruiserWhiteImgSrc === "string"
    ? boatCruiserWhiteImgSrc
    : boatCruiserWhiteImgSrc.src;
const cuddyCabinImgSrc =
  typeof boatCuddyCabinWhiteImgSrc === "string"
    ? boatCuddyCabinWhiteImgSrc
    : boatCuddyCabinWhiteImgSrc.src;
const deckBoatImgSrc =
  typeof boatDeckBoatWhiteImgSrc === "string"
    ? boatDeckBoatWhiteImgSrc
    : boatDeckBoatWhiteImgSrc.src;
const pontoonImgSrc =
  typeof boatPontoonWhiteImgSrc === "string"
    ? boatPontoonWhiteImgSrc
    : boatPontoonWhiteImgSrc.src;
const pwcImgSrc =
  typeof boatPwcImgSrc === "string" ? boatPwcImgSrc : boatPwcImgSrc.src;
const skiWakeboardImgSrc =
  typeof boatSkiWakeboardWhiteImgSrc === "string"
    ? boatSkiWakeboardWhiteImgSrc
    : boatSkiWakeboardWhiteImgSrc.src;
const sportfishingImgSrc =
  typeof boatSportfishingWhiteImgSrc === "string"
    ? boatSportfishingWhiteImgSrc
    : boatSportfishingWhiteImgSrc.src;
const walkaroundImgSrc =
  typeof boatWalkaroundWhiteImgSrc === "string"
    ? boatWalkaroundWhiteImgSrc
    : boatWalkaroundWhiteImgSrc.src;
const bassBoatImgSrc =
  typeof boatBassBoatImgSrc === "string"
    ? boatBassBoatImgSrc
    : boatBassBoatImgSrc.src;
const bayBoatImgSrc =
  typeof bayBoatFlippedImgSrc === "string"
    ? bayBoatFlippedImgSrc
    : bayBoatFlippedImgSrc.src;
const bowriderImgSrc =
  typeof boatBowriderImgSrc === "string"
    ? boatBowriderImgSrc
    : boatBowriderImgSrc.src;
const atvMudImgSrc =
  typeof atvMudTrailImgSrc === "string"
    ? atvMudTrailImgSrc
    : atvMudTrailImgSrc.src;
const atvRacingLocalImgSrc =
  typeof atvRacingImgSrc === "string" ? atvRacingImgSrc : atvRacingImgSrc.src;
const atvSideBySideLocalImgSrc =
  typeof atvSideBySideImgSrc === "string"
    ? atvSideBySideImgSrc
    : atvSideBySideImgSrc.src;
const atvSportLocalImgSrc =
  typeof atvSportImgSrc === "string" ? atvSportImgSrc : atvSportImgSrc.src;
const atvUtilityLocalImgSrc =
  typeof atvUtilityImgSrc === "string"
    ? atvUtilityImgSrc
    : atvUtilityImgSrc.src;
const atvYouthLocalImgSrc =
  typeof atvYouthImgSrc === "string" ? atvYouthImgSrc : atvYouthImgSrc.src;

interface VehicleType {
  id: number;
  displayName: string;
  searchSlug: string;
  vehicleCount: number;
}

interface VerticalTypesResponse {
  types: VehicleType[];
}

import snowmobileCrossoverLocalImgSrc from "@assets/snowmobile-crossover-flipped.jpg";
const snowmobileCrossoverImgSrc =
  typeof snowmobileCrossoverLocalImgSrc === "string"
    ? snowmobileCrossoverLocalImgSrc
    : snowmobileCrossoverLocalImgSrc.src;
import snowmobileMountainLocalImgSrc from "@assets/snowmobile-mountain-flipped.jpg";
const snowmobileMountainImgSrc =
  typeof snowmobileMountainLocalImgSrc === "string"
    ? snowmobileMountainLocalImgSrc
    : snowmobileMountainLocalImgSrc.src;
import snowmobilePerformanceLocalImgSrc from "@assets/snowmobile-performance.jpg";
const snowmobilePerformanceImgSrc =
  typeof snowmobilePerformanceLocalImgSrc === "string"
    ? snowmobilePerformanceLocalImgSrc
    : snowmobilePerformanceLocalImgSrc.src;
import snowmobileTouringLocalImgSrc from "@assets/snowmobile-touring.jpg";
const snowmobileTouringImgSrc =
  typeof snowmobileTouringLocalImgSrc === "string"
    ? snowmobileTouringLocalImgSrc
    : snowmobileTouringLocalImgSrc.src;
import snowmobileTrailLocalImgSrc from "@assets/snowmobile-trail.jpg";
const snowmobileTrailImgSrc =
  typeof snowmobileTrailLocalImgSrc === "string"
    ? snowmobileTrailLocalImgSrc
    : snowmobileTrailLocalImgSrc.src;
const snowmobileUtilityImgSrc =
  "https://ik.imagekit.io/searchshop/snowmobile-types/tr:w-1200,q-100,f-webp,bg-FFFFFF/snowmobile-utility-v2.png";
import snowmobileYouthLocalImgSrc from "@assets/snowmobile-youth.jpg";
const snowmobileYouthImgSrc =
  typeof snowmobileYouthLocalImgSrc === "string"
    ? snowmobileYouthLocalImgSrc
    : snowmobileYouthLocalImgSrc.src;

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
  "destination-trailer": destinationTrailerImgSrc,
  sedan: sedanImgSrc,
  minivan: minivanImgSrc,
  coupe: coupeImgSrc,
  van: vanImgSrc,
  convertible: convertibleImgSrc,
  truck: truckImgSrc,
  suv: suvImgSrc,
  wagon: wagonImgSrc,
  "sports-car": sportsCarImgSrc,
  electric: autoElectricImgSrc,
  luxury: luxuryImgSrc,
  hatchback: hatchbackImgSrc,
  crossover: crossoverImgSrc,
  bowrider: bowriderImgSrc,
  "bay-boat": bayBoatImgSrc,
  "bass-boat": bassBoatImgSrc,
  cruiser: cabinCruiserImgSrc,
  "personal-watercraft": pwcImgSrc,
  "ski-wakeboard": skiWakeboardImgSrc,
  "center-console": centerConsoleImgSrc,
  "deck-boat": deckBoatImgSrc,
  pontoon: pontoonImgSrc,
  "cuddy-cabin": cuddyCabinImgSrc,
  sportfishing: sportfishingImgSrc,
  walkaround: walkaroundImgSrc,
  "cycle:adventure": adventureImgSrc,
  "cycle:cafe-racer": cafeRacerImgSrc,
  "cycle:chopper": chopperImgSrc,
  "cycle:cruiser": cruiserImgSrc,
  "cycle:dual-sport": dualSportImgSrc,
  "cycle:electric": electricImgSrc,
  "cycle:motocross": motocrossImgSrc,
  "cycle:naked-bike": nakedBikeImgSrc,
  "cycle:scooter": scooterImgSrc,
  "cycle:sport-bike": sportBikeImgSrc,
  "cycle:standard": standardImgSrc,
  "cycle:touring": touringImgSrc,
  "cycle:trail": trailImgSrc,
  "cycle:enduro":
    "https://ik.imagekit.io/searchshop/cycle-types/tr:w-1200,q-100,e-bgremove,bg-FFFFFF/cycle-enduro-v2.png",
  "atv:mud": atvMudImgSrc,
  "atv:trail": atvMudImgSrc,
  "atv:racing": atvRacingLocalImgSrc,
  "atv:side-by-side": atvSideBySideLocalImgSrc,
  "atv:sport": atvSportLocalImgSrc,
  "atv:utility": atvUtilityLocalImgSrc,
  "atv:youth": atvYouthLocalImgSrc,
  "atv:sport-utility": atvUtilityLocalImgSrc,
  "snowmobile:crossover": snowmobileCrossoverImgSrc,
  "snowmobile:mountain": snowmobileMountainImgSrc,
  "snowmobile:performance": snowmobilePerformanceImgSrc,
  "snowmobile:touring": snowmobileTouringImgSrc,
  "snowmobile:trail": snowmobileTrailImgSrc,
  "snowmobile:utility": snowmobileUtilityImgSrc,
  "snowmobile:youth": snowmobileYouthImgSrc,
};

const verticals = [
  { id: "rv", name: "RVs", icon: Truck, color: "from-green-500 to-green-600" },
  { id: "boat", name: "Boats", icon: Ship, color: "from-blue-500 to-blue-600" },
  {
    id: "cycle",
    name: "Motorcycles",
    icon: Bike,
    color: "from-orange-500 to-orange-600",
  },
  {
    id: "atv",
    name: "ATVs",
    icon: TreePine,
    color: "from-amber-500 to-amber-600",
  },
  { id: "auto", name: "Autos", icon: Car, color: "from-red-500 to-red-600" },
  {
    id: "snowmobile",
    name: "Snowmobiles",
    icon: Snowflake,
    color: "from-cyan-500 to-cyan-600",
  },
];

const scales: Record<string, string> = {
  "cycle:electric": "scale(1)", // No scaling for electric motorcycles - match scooter
};

const paddings: Record<string, string> = {
  convertible: "-40px",
  hatchback: "-40px",
  suv: "-30px",
  crossover: "-25px",
  coupe: "8px",
  electric: "18px",
};

const boatFlips: Set<string> = new Set([
  "bass-boat",
  "bay-boat",
  "bowrider",
  "center-console",
  "cruiser",
  "cuddy-cabin",
  "ski-wakeboard",
  "sportfishing",
  "walkaround",
]);

const noPadding: Set<string> = new Set([]);

function VerticalSection({ vertical }: { vertical: (typeof verticals)[0] }) {
  const { data, isLoading } = useQuery<VerticalTypesResponse>({
    queryKey: [`/api/${vertical.id}-types`],
    queryFn: async () => {
      const res = await fetch(`/api/${vertical.id}-types`);
      if (!res.ok) throw new Error("Failed to fetch types");
      return res.json();
    },
  });

  const needsPrefix = ["cycle", "atv", "snowmobile"].includes(vertical.id);
  const categories = (data?.types || []).map((type) => {
    const imageKey = needsPrefix
      ? `${vertical.id}:${type.searchSlug}`
      : type.searchSlug;
    return {
      id: type.id,
      name: type.displayName,
      searchSlug: type.searchSlug,
      count: (type.vehicleCount || 0).toLocaleString(),
      image: typeImageMap[imageKey],
    };
  });

  const Icon = vertical.icon;

  // Get vertical-specific color for border
  const verticalColorMap: Record<string, string> = {
    rv: "#22c55e", // green
    boat: "#3b82f6", // blue
    cycle: "#f97316", // orange
    atv: "#eab308", // amber
    auto: "#ef4444", // red
    snowmobile: "#06b6d4", // cyan
  };

  const borderColor = verticalColorMap[vertical.id] || "#3b82f6";

  return (
    <section id={`section-${vertical.id}`} className="mb-12 scroll-mt-36">
      <div className="mb-6">
        <h2 className="text-2xl font-bold">{vertical.name}</h2>
        <Link
          href={`/${vertical.id}/`}
          className="text-sm text-primary hover:underline"
        >
          View all {vertical.name} →
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <CardContent className="p-3">
                <Skeleton className="h-24 w-full mb-2" />
                <Skeleton className="h-4 w-20 mx-auto" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {categories.map((category) => {
            const slug = category.searchSlug;
            const prefixedSlug = `${vertical.id}:${slug}`;
            const style: React.CSSProperties = {};
            let transform = "";
            if (scales[prefixedSlug]) transform = scales[prefixedSlug];
            else if (scales[slug]) transform = scales[slug];
            if (vertical.id === "boat" && boatFlips.has(slug)) {
              transform = transform ? `${transform} scaleX(-1)` : "scaleX(-1)";
            }
            if (transform) style.transform = transform;
            if (paddings[prefixedSlug])
              style.marginTop = paddings[prefixedSlug];
            else if (paddings[slug]) style.marginTop = paddings[slug];

            return (
              <Link
                key={category.id}
                href={`/${vertical.id}/search?type=${category.searchSlug}`}
                data-testid={`link-category-${vertical.id}-${category.searchSlug}`}
              >
                <Card className="hover-elevate cursor-pointer transition-all duration-200 aspect-square bg-white border border-neutral-200 overflow-hidden">
                  <CardContent className="p-0 flex flex-col h-full">
                    <div className="flex items-center justify-center overflow-hidden flex-1 bg-white">
                      {category.image ? (
                        <img
                          src={category.image}
                          alt={category.name}
                          className={`w-full h-full object-contain ${noPadding.has(prefixedSlug) || noPadding.has(slug) ? "" : "px-2 pt-2"}`}
                          loading="lazy"
                          style={
                            Object.keys(style).length > 0 ? style : undefined
                          }
                        />
                      ) : (
                        <div className="w-full h-full bg-muted rounded flex items-center justify-center">
                          <Icon className="w-8 h-8 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    <div
                      className="flex flex-col items-center justify-center gap-2 pb-3 bg-white rounded-b-lg"
                      style={{ paddingTop: "6px" }}
                    >
                      <h3 className="text-sm font-bold text-center">
                        {category.name}
                      </h3>
                      <Badge
                        variant="secondary"
                        className="bg-primary text-primary-foreground"
                        data-testid={`badge-count-${vertical.id}-${category.searchSlug}`}
                      >
                        {category.count}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function AllCategories() {
  const [isSticky, setIsSticky] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const navPlaceholderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (navPlaceholderRef.current) {
        const rect = navPlaceholderRef.current.getBoundingClientRect();
        setIsSticky(rect.top <= 0);
      }

      // Determine which section is currently in view
      const sections = verticals.map((v) =>
        document.getElementById(`section-${v.id}`),
      );
      for (let i = sections.length - 1; i >= 0; i--) {
        const section = sections[i];
        if (section) {
          const rect = section.getBoundingClientRect();
          if (rect.top <= 150) {
            setActiveSection(verticals[i].id);
            return;
          }
        }
      }
      setActiveSection(null);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (verticalId: string) => {
    const section = document.getElementById(`section-${verticalId}`);
    if (section) {
      const offset = 144;
      const elementPosition =
        section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: elementPosition - offset,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col pt-[68px]">
      <main className="flex-1">
        <HeroAdSection>
          <AdZone zoneKey="categories-top-banner" />
        </HeroAdSection>

        <div className="container mx-auto px-4">
          <div className="text-center pt-10 mb-6">
            <h1 className="text-lg sm:text-2xl md:text-4xl font-bold mb-3">
              Browse All Vehicle Types
            </h1>
            <p className="text-muted-foreground text-lg">
              Explore vehicles across all categories from top dealers nationwide
            </p>
          </div>

          {/* Placeholder to detect when nav should become sticky */}
          <div ref={navPlaceholderRef} className="h-0" />

          {/* Sticky Navigation */}
          <div
            ref={navRef}
            className={`${isSticky ? "fixed top-0 left-0 right-0 z-50 shadow-md" : ""} bg-background transition-shadow`}
          >
            <div className={`${isSticky ? "container mx-auto px-4" : ""}`}>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 py-4 px-2 max-w-4xl mx-auto">
                {verticals.map((vertical) => {
                  const Icon = vertical.icon;
                  const isActive = activeSection === vertical.id;

                  const colorStyles: Record<
                    string,
                    {
                      bg: string;
                      border: string;
                      text: string;
                      activeBg: string;
                    }
                  > = {
                    rv: {
                      bg: "bg-green-50",
                      border: "border-green-300",
                      text: "text-green-700",
                      activeBg: "bg-green-600",
                    },
                    boat: {
                      bg: "bg-blue-50",
                      border: "border-blue-300",
                      text: "text-blue-700",
                      activeBg: "bg-blue-600",
                    },
                    cycle: {
                      bg: "bg-orange-50",
                      border: "border-orange-300",
                      text: "text-orange-700",
                      activeBg: "bg-orange-600",
                    },
                    atv: {
                      bg: "bg-amber-50",
                      border: "border-amber-300",
                      text: "text-amber-700",
                      activeBg: "bg-amber-600",
                    },
                    auto: {
                      bg: "bg-red-50",
                      border: "border-red-300",
                      text: "text-red-700",
                      activeBg: "bg-red-600",
                    },
                    snowmobile: {
                      bg: "bg-cyan-50",
                      border: "border-cyan-300",
                      text: "text-cyan-700",
                      activeBg: "bg-cyan-600",
                    },
                  };

                  const colors = colorStyles[vertical.id];

                  return (
                    <button
                      key={vertical.id}
                      onClick={() => scrollToSection(vertical.id)}
                      className={`flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-all border ${
                        isActive
                          ? `${colors.activeBg} text-white border-transparent`
                          : `${colors.bg} ${colors.border} ${colors.text} hover:opacity-80`
                      }`}
                      data-testid={`button-nav-${vertical.id}`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{vertical.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Spacer when nav is sticky - taller on mobile for 2-row grid */}
          {isSticky && <div className="h-24 sm:h-16" />}

          {verticals.map((vertical) => (
            <VerticalSection key={vertical.id} vertical={vertical} />
          ))}
        </div>
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}
