"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { 
  Truck, 
  Ship, 
  Bike, 
  Car,
  Snowflake,
  TreePine
} from "lucide-react";
import trailLocalImgSrc from '@assets/trail-flipped.jpg';
import dualSportFlippedImgSrc from '@assets/dual-sport-flipped.jpg';
import adventureFlippedImgSrc from '@assets/adventure-flipped.jpg';
import electricFlippedImgSrc from '@assets/electric-flipped.jpg';
import scooterLocalImgSrc from '@assets/scooter.jpg';
import cruiserFlippedImgSrc from '@assets/cruiser-flipped.jpg';
import cafeRacerFlippedImgSrc from '@assets/cafe-racer-flipped.jpg';
import motocrossFlippedImgSrc from '@assets/motocross-flipped.jpg';
import nakedBikeFlippedImgSrc from '@assets/naked-bike-flipped.jpg';
import standardFlippedImgSrc from '@assets/standard-flipped.jpg';
import touringFlippedImgSrc from '@assets/touring-flipped.jpg';
import sportBikeFlippedImgSrc from '@assets/sport-bike-flipped.png';
import rvClassAWhiteImgSrc from '@assets/rv-class-a-new.png';
import rvClassBWhiteImgSrc from '@assets/rv-class-b-new.png';
import rvClassBPlusWhiteImgSrc from '@assets/rv-class-b-plus-new.png';
import rvClassCWhiteImgSrc from '@assets/rv-class-c-new.png';
import rvFifthWheelWhiteImgSrc from '@assets/rv-fifth-wheel-new.png';
import rvTravelTrailerWhiteImgSrc from '@assets/rv-travel-trailer-new.png';
import rvPopUpCamperWhiteImgSrc from '@assets/rv-pop-up-camper-white.png';
import rvTeardropTrailerWhiteImgSrc from '@assets/rv-teardrop-trailer-new.png';
import rvTruckCamperWhiteImgSrc from '@assets/rv-truck-camper-new.png';
import rvToyHaulerWhiteImgSrc from '@assets/rv-toy-hauler-new.png';
import rvExpandableTrailerWhiteImgSrc from '@assets/rv-expandable-trailer-new.png';
import rvDestinationTrailerWhiteImgSrc from '@assets/rv-destination-trailer-new.png';
import autoSedanWhiteImgSrc from '@assets/auto-sedan-white.png';
import autoMinivanWhiteImgSrc from '@assets/auto-minivan-white.png';
import autoCoupeWhiteImgSrc from '@assets/auto-coupe-white.png';
import autoVanWhiteImgSrc from '@assets/auto-van-white.png';
import autoConvertibleWhiteImgSrc from '@assets/auto-convertible-white.png';
import autoTruckWhiteImgSrc from '@assets/auto-truck-white.png';
import autoSuvWhiteImgSrc from '@assets/auto-suv-white.png';
import autoWagonWhiteImgSrc from '@assets/auto-wagon-white.png';
import autoSportscarWhiteImgSrc from '@assets/auto-sportscar-white.png';
import autoElectricWhiteImgSrc from '@assets/auto-electric-white.png';
import autoLuxuryWhiteImgSrc from '@assets/auto-luxury-white.png';
import autoHatchbackWhiteImgSrc from '@assets/auto-hatchback-white.png';
import autoCrossoverWhiteImgSrc from '@assets/auto-crossover-white.png';
import boatCenterConsoleWhiteImgSrc from '@assets/boat-center-console-white.png';
import boatCruiserWhiteImgSrc from '@assets/boat-cruiser-white.png';
import boatCuddyCabinWhiteImgSrc from '@assets/boat-cuddy-cabin-white.png';
import boatDeckBoatWhiteImgSrc from '@assets/boat-deck-boat-white.png';
import boatPontoonWhiteImgSrc from '@assets/boat-pontoon-white.png';
import boatPwcImgSrc from '@assets/boat-pwc-new.webp';
import boatSkiWakeboardWhiteImgSrc from '@assets/boat-ski-wakeboard-white.png';
import boatSportfishingWhiteImgSrc from '@assets/boat-sportfishing-white.png';
import boatWalkaroundWhiteImgSrc from '@assets/boat-walkaround-white.png';
import boatBassBoatImgSrc from '@assets/boat-bass-boat.png';
import bayBoatFlippedImgSrc from '@assets/bay-boat-flipped.png';
import boatBowriderImgSrc from '@assets/boat-bowrider.webp';
import atvMudTrailImgSrc from '@assets/atv-mud-trail.png';
import atvRacingImgSrc from '@assets/atv-racing.jpg';
import atvSideBySideImgSrc from '@assets/atv-side-by-side.jpg';
import atvSportImgSrc from '@assets/atv-sport.jpg';
import atvUtilityImgSrc from '@assets/atv-utility.png';
import atvYouthImgSrc from '@assets/atv-youth.png';

const chopperImgSrc = "/cycle-type-images/cruiser.jpg";
const trailImgSrc = typeof trailLocalImgSrc === 'string' ? trailLocalImgSrc : trailLocalImgSrc.src;
const dualSportImgSrc = typeof dualSportFlippedImgSrc === 'string' ? dualSportFlippedImgSrc : dualSportFlippedImgSrc.src;
const adventureImgSrc = typeof adventureFlippedImgSrc === 'string' ? adventureFlippedImgSrc : adventureFlippedImgSrc.src;
const electricImgSrc = typeof electricFlippedImgSrc === 'string' ? electricFlippedImgSrc : electricFlippedImgSrc.src;
const scooterImgSrc = typeof scooterLocalImgSrc === 'string' ? scooterLocalImgSrc : scooterLocalImgSrc.src;
const cruiserImgSrc = typeof cruiserFlippedImgSrc === 'string' ? cruiserFlippedImgSrc : cruiserFlippedImgSrc.src;
const cafeRacerImgSrc = typeof cafeRacerFlippedImgSrc === 'string' ? cafeRacerFlippedImgSrc : cafeRacerFlippedImgSrc.src;
const motocrossImgSrc = typeof motocrossFlippedImgSrc === 'string' ? motocrossFlippedImgSrc : motocrossFlippedImgSrc.src;
const nakedBikeImgSrc = typeof nakedBikeFlippedImgSrc === 'string' ? nakedBikeFlippedImgSrc : nakedBikeFlippedImgSrc.src;
const standardImgSrc = typeof standardFlippedImgSrc === 'string' ? standardFlippedImgSrc : standardFlippedImgSrc.src;
const touringImgSrc = typeof touringFlippedImgSrc === 'string' ? touringFlippedImgSrc : touringFlippedImgSrc.src;
const sportBikeImgSrc = typeof sportBikeFlippedImgSrc === 'string' ? sportBikeFlippedImgSrc : sportBikeFlippedImgSrc.src;
const classAImgSrc = typeof rvClassAWhiteImgSrc === 'string' ? rvClassAWhiteImgSrc : rvClassAWhiteImgSrc.src;
const classBImgSrc = typeof rvClassBWhiteImgSrc === 'string' ? rvClassBWhiteImgSrc : rvClassBWhiteImgSrc.src;
const classBPlusImgSrc = typeof rvClassBPlusWhiteImgSrc === 'string' ? rvClassBPlusWhiteImgSrc : rvClassBPlusWhiteImgSrc.src;
const classCImgSrc = typeof rvClassCWhiteImgSrc === 'string' ? rvClassCWhiteImgSrc : rvClassCWhiteImgSrc.src;
const fifthWheelImgSrc = typeof rvFifthWheelWhiteImgSrc === 'string' ? rvFifthWheelWhiteImgSrc : rvFifthWheelWhiteImgSrc.src;
const travelTrailerImgSrc = typeof rvTravelTrailerWhiteImgSrc === 'string' ? rvTravelTrailerWhiteImgSrc : rvTravelTrailerWhiteImgSrc.src;
const popUpCamperImgSrc = typeof rvPopUpCamperWhiteImgSrc === 'string' ? rvPopUpCamperWhiteImgSrc : rvPopUpCamperWhiteImgSrc.src;
const teardropTrailerImgSrc = typeof rvTeardropTrailerWhiteImgSrc === 'string' ? rvTeardropTrailerWhiteImgSrc : rvTeardropTrailerWhiteImgSrc.src;
const truckCamperImgSrc = typeof rvTruckCamperWhiteImgSrc === 'string' ? rvTruckCamperWhiteImgSrc : rvTruckCamperWhiteImgSrc.src;
const toyHaulerImgSrc = typeof rvToyHaulerWhiteImgSrc === 'string' ? rvToyHaulerWhiteImgSrc : rvToyHaulerWhiteImgSrc.src;
const expandableTrailerImgSrc = typeof rvExpandableTrailerWhiteImgSrc === 'string' ? rvExpandableTrailerWhiteImgSrc : rvExpandableTrailerWhiteImgSrc.src;
const destinationTrailerImgSrc = typeof rvDestinationTrailerWhiteImgSrc === 'string' ? rvDestinationTrailerWhiteImgSrc : rvDestinationTrailerWhiteImgSrc.src;
const sedanImgSrc = typeof autoSedanWhiteImgSrc === 'string' ? autoSedanWhiteImgSrc : autoSedanWhiteImgSrc.src;
const minivanImgSrc = typeof autoMinivanWhiteImgSrc === 'string' ? autoMinivanWhiteImgSrc : autoMinivanWhiteImgSrc.src;
const coupeImgSrc = typeof autoCoupeWhiteImgSrc === 'string' ? autoCoupeWhiteImgSrc : autoCoupeWhiteImgSrc.src;
const vanImgSrc = typeof autoVanWhiteImgSrc === 'string' ? autoVanWhiteImgSrc : autoVanWhiteImgSrc.src;
const convertibleImgSrc = typeof autoConvertibleWhiteImgSrc === 'string' ? autoConvertibleWhiteImgSrc : autoConvertibleWhiteImgSrc.src;
const truckImgSrc = typeof autoTruckWhiteImgSrc === 'string' ? autoTruckWhiteImgSrc : autoTruckWhiteImgSrc.src;
const suvImgSrc = typeof autoSuvWhiteImgSrc === 'string' ? autoSuvWhiteImgSrc : autoSuvWhiteImgSrc.src;
const wagonImgSrc = typeof autoWagonWhiteImgSrc === 'string' ? autoWagonWhiteImgSrc : autoWagonWhiteImgSrc.src;
const sportsCarImgSrc = typeof autoSportscarWhiteImgSrc === 'string' ? autoSportscarWhiteImgSrc : autoSportscarWhiteImgSrc.src;
const autoElectricImgSrc = typeof autoElectricWhiteImgSrc === 'string' ? autoElectricWhiteImgSrc : autoElectricWhiteImgSrc.src;
const luxuryImgSrc = typeof autoLuxuryWhiteImgSrc === 'string' ? autoLuxuryWhiteImgSrc : autoLuxuryWhiteImgSrc.src;
const hatchbackImgSrc = typeof autoHatchbackWhiteImgSrc === 'string' ? autoHatchbackWhiteImgSrc : autoHatchbackWhiteImgSrc.src;
const crossoverImgSrc = typeof autoCrossoverWhiteImgSrc === 'string' ? autoCrossoverWhiteImgSrc : autoCrossoverWhiteImgSrc.src;
const centerConsoleImgSrc = typeof boatCenterConsoleWhiteImgSrc === 'string' ? boatCenterConsoleWhiteImgSrc : boatCenterConsoleWhiteImgSrc.src;
const cabinCruiserImgSrc = typeof boatCruiserWhiteImgSrc === 'string' ? boatCruiserWhiteImgSrc : boatCruiserWhiteImgSrc.src;
const cuddyCabinImgSrc = typeof boatCuddyCabinWhiteImgSrc === 'string' ? boatCuddyCabinWhiteImgSrc : boatCuddyCabinWhiteImgSrc.src;
const deckBoatImgSrc = typeof boatDeckBoatWhiteImgSrc === 'string' ? boatDeckBoatWhiteImgSrc : boatDeckBoatWhiteImgSrc.src;
const pontoonImgSrc = typeof boatPontoonWhiteImgSrc === 'string' ? boatPontoonWhiteImgSrc : boatPontoonWhiteImgSrc.src;
const pwcImgSrc = typeof boatPwcImgSrc === 'string' ? boatPwcImgSrc : boatPwcImgSrc.src;
const skiWakeboardImgSrc = typeof boatSkiWakeboardWhiteImgSrc === 'string' ? boatSkiWakeboardWhiteImgSrc : boatSkiWakeboardWhiteImgSrc.src;
const sportfishingImgSrc = typeof boatSportfishingWhiteImgSrc === 'string' ? boatSportfishingWhiteImgSrc : boatSportfishingWhiteImgSrc.src;
const walkaroundImgSrc = typeof boatWalkaroundWhiteImgSrc === 'string' ? boatWalkaroundWhiteImgSrc : boatWalkaroundWhiteImgSrc.src;
const bassBoatImgSrc = typeof boatBassBoatImgSrc === 'string' ? boatBassBoatImgSrc : boatBassBoatImgSrc.src;
const bayBoatImgSrc = typeof bayBoatFlippedImgSrc === 'string' ? bayBoatFlippedImgSrc : bayBoatFlippedImgSrc.src;
const bowriderImgSrc = typeof boatBowriderImgSrc === 'string' ? boatBowriderImgSrc : boatBowriderImgSrc.src;
const atvMudImgSrc = typeof atvMudTrailImgSrc === 'string' ? atvMudTrailImgSrc : atvMudTrailImgSrc.src;
const atvRacingLocalImgSrc = typeof atvRacingImgSrc === 'string' ? atvRacingImgSrc : atvRacingImgSrc.src;
const atvSideBySideLocalImgSrc = typeof atvSideBySideImgSrc === 'string' ? atvSideBySideImgSrc : atvSideBySideImgSrc.src;
const atvSportLocalImgSrc = typeof atvSportImgSrc === 'string' ? atvSportImgSrc : atvSportImgSrc.src;
const atvUtilityLocalImgSrc = typeof atvUtilityImgSrc === 'string' ? atvUtilityImgSrc : atvUtilityImgSrc.src;
const atvYouthLocalImgSrc = typeof atvYouthImgSrc === 'string' ? atvYouthImgSrc : atvYouthImgSrc.src;

interface VehicleType {
  id: number;
  displayName: string;
  searchSlug: string;
  vehicleCount: number;
}

interface VerticalTypesResponse {
  types: VehicleType[];
}

import snowmobileCrossoverLocalImgSrc from '@assets/snowmobile-crossover-flipped.jpg';
const snowmobileCrossoverImgSrc = typeof snowmobileCrossoverLocalImgSrc === 'string' ? snowmobileCrossoverLocalImgSrc : snowmobileCrossoverLocalImgSrc.src;
import snowmobileMountainLocalImgSrc from '@assets/snowmobile-mountain-flipped.jpg';
const snowmobileMountainImgSrc = typeof snowmobileMountainLocalImgSrc === 'string' ? snowmobileMountainLocalImgSrc : snowmobileMountainLocalImgSrc.src;
import snowmobilePerformanceLocalImgSrc from '@assets/snowmobile-performance.jpg';
const snowmobilePerformanceImgSrc = typeof snowmobilePerformanceLocalImgSrc === 'string' ? snowmobilePerformanceLocalImgSrc : snowmobilePerformanceLocalImgSrc.src;
import snowmobileTouringLocalImgSrc from '@assets/snowmobile-touring.jpg';
const snowmobileTouringImgSrc = typeof snowmobileTouringLocalImgSrc === 'string' ? snowmobileTouringLocalImgSrc : snowmobileTouringLocalImgSrc.src;
import snowmobileTrailLocalImgSrc from '@assets/snowmobile-trail.jpg';
const snowmobileTrailImgSrc = typeof snowmobileTrailLocalImgSrc === 'string' ? snowmobileTrailLocalImgSrc : snowmobileTrailLocalImgSrc.src;
const snowmobileUtilityImgSrc = "/snowmobile-images/touring.jpg";
import snowmobileYouthLocalImgSrc from '@assets/snowmobile-youth.jpg';
const snowmobileYouthImgSrc = typeof snowmobileYouthLocalImgSrc === 'string' ? snowmobileYouthLocalImgSrc : snowmobileYouthLocalImgSrc.src;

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
  "sedan": sedanImgSrc,
  "minivan": minivanImgSrc,
  "coupe": coupeImgSrc,
  "van": vanImgSrc,
  "convertible": convertibleImgSrc,
  "truck": truckImgSrc,
  "suv": suvImgSrc,
  "wagon": wagonImgSrc,
  "sports-car": sportsCarImgSrc,
  "electric": autoElectricImgSrc,
  "luxury": luxuryImgSrc,
  "hatchback": hatchbackImgSrc,
  "crossover": crossoverImgSrc,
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
  "cycle:enduro": "/cycle-type-images/trail.jpg",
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
  { id: 'rv', name: 'RVs', icon: Truck, color: 'from-green-500 to-green-600' },
  { id: 'boat', name: 'Boats', icon: Ship, color: 'from-blue-500 to-blue-600' },
  { id: 'cycle', name: 'Motorcycles', icon: Bike, color: 'from-orange-500 to-orange-600' },
  { id: 'atv', name: 'ATVs', icon: TreePine, color: 'from-amber-500 to-amber-600' },
  { id: 'auto', name: 'Autos', icon: Car, color: 'from-red-500 to-red-600' },
  { id: 'snowmobile', name: 'Snowmobiles', icon: Snowflake, color: 'from-cyan-500 to-cyan-600' },
];

const scales: Record<string, string> = {
  'class-b-plus-motorhome': 'scale(0.85)',
  'toy-hauler': 'scale(1.25)',
  'travel-trailer': 'scale(0.9)',
  'class-a-motorhome': 'scale(1.1)',
  'class-b-motorhome': 'scaleX(-1) scale(1.1)',
  'truck-camper': 'scale(1.1)',
  'park-model': 'scale(1.1)',
  'coupe': 'scale(1.25)',
  'hatchback': 'scale(0.85)',
  'auto:hatchback': 'scale(0.85)',
  'wagon': 'scale(1.3)',
  'luxury': 'scale(1.25)',
  'convertible': 'scale(0.95)',
  'truck': 'scale(0.95)',
  'suv': 'scaleX(-1)',
  'electric': 'scale(1.1)',
  'crossover': 'scale(1.1)',
  'van': 'scale(1.1)',
  'minivan': 'scale(1.0)',
  'sports-car': 'scale(1.1)',
  'bass-boat': 'scaleX(-1) scale(1.25)',
  'bay-boat': 'scaleX(-1) scale(1.1)',
  'bowrider': 'scaleX(-1) scale(1.05)',
  'center-console': 'scaleX(-1) scale(1.1)',
  'boat:cruiser': 'scaleX(-1) scale(1.15)',
  'cruiser': 'scaleX(-1) scale(1.15)',
  'cycle:cruiser': 'scale(0.9)',
  'cuddy-cabin': 'scaleX(-1) scale(1.1)',
  'deck-boat': 'scale(1.4)',
  'personal-watercraft': 'scale(1.0)',
  'pontoon': 'scale(1.1)',
  'ski-wakeboard': 'scaleX(-1) scale(1.1)',
  'sportfishing': 'scaleX(-1) scale(1.0)',
  'walkaround': 'scaleX(-1) scale(1.1)',
  'racing': 'scale(1.2)',
  'atv:racing': 'scale(1.2)',
  'utv': 'scale(1.35)',
  'youth': 'scale(1.15)',
  'atv:youth': 'scale(1.15)',
  'dual-sport': 'scale(1.15)',
  'cycle:dual-sport': 'scale(1.15)',
  'cycle:trail': 'scale(1.05)',
  'cycle:sport-bike': 'scale(0.85)',
  'naked-bike': 'scale(0.9)',
  'cycle:naked-bike': 'scale(0.9)',
  'cafe-racer': 'scale(1.1)',
  'cycle:cafe-racer': 'scale(1.1)',
  'scooter': 'scale(1.1)',
  'cycle:scooter': 'scale(1.1)',
  'electric-motorcycle': 'scale(0.9)',
  'cycle:electric': 'scale(0.9)',
  'trail-snowmobile': 'scale(0.9)',
  'snowmobile:trail': 'scale(0.9)',
  'utility-snowmobile': 'scale(1.1)',
  'snowmobile:utility': 'scale(1.1)',
  'youth-snowmobile': 'scale(0.9)',
  'snowmobile:youth': 'scale(0.9)',
};

const paddings: Record<string, string> = {
  'bass-boat': '10%',
  'ski-wakeboard': '10%',
  'personal-watercraft': '5%',
  'bowrider': '5%',
  'hatchback': '10%',
  'coupe': '5%',
  'trail-snowmobile': '5%',
  'snowmobile:trail': '5%',
};

function VerticalSection({ vertical }: { vertical: typeof verticals[0] }) {
  const { data, isLoading } = useQuery<VerticalTypesResponse>({
    queryKey: [`/api/${vertical.id}-types`],
    queryFn: async () => {
      const res = await fetch(`/api/${vertical.id}-types`);
      if (!res.ok) throw new Error('Failed to fetch types');
      return res.json();
    },
  });

  const needsPrefix = ['cycle', 'atv', 'snowmobile'].includes(vertical.id);
  const categories = (data?.types || []).map(type => {
    const imageKey = needsPrefix ? `${vertical.id}:${type.searchSlug}` : type.searchSlug;
    return {
      id: type.id,
      name: type.displayName,
      searchSlug: type.searchSlug,
      count: (type.vehicleCount || 0).toLocaleString(),
      image: typeImageMap[imageKey],
    };
  });

  const Icon = vertical.icon;

  const categoryGrid = (
    <>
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
            if (scales[prefixedSlug]) style.transform = scales[prefixedSlug];
            else if (scales[slug]) style.transform = scales[slug];
            if (paddings[prefixedSlug]) style.paddingTop = paddings[prefixedSlug];
            else if (paddings[slug]) style.paddingTop = paddings[slug];

            return (
              <Link 
                key={category.id} 
                href={`/${vertical.id}/search?type=${category.searchSlug}`}
                data-testid={`link-category-${vertical.id}-${category.searchSlug}`}
              >
                <Card className="hover-elevate cursor-pointer h-full">
                  <CardContent className="p-3">
                    <div className="h-24 flex items-center justify-center overflow-hidden bg-white rounded-md">
                      {category.image ? (
                        <img
                          src={category.image}
                          alt={category.name}
                          className="max-h-full max-w-full object-contain"
                          loading="lazy"
                          style={Object.keys(style).length > 0 ? style : undefined}
                        />
                      ) : (
                        <div className="w-full h-full bg-muted rounded flex items-center justify-center">
                          <Icon className="w-8 h-8 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    <div className="text-center py-2">
                      <h3 className="text-sm font-bold">{category.name}</h3>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <section className="mb-12">
      {/* Desktop: Always expanded */}
      <div className="hidden md:block">
        <div className="mb-6">
          <h2 className="text-2xl font-bold">{vertical.name}</h2>
          <Link href={`/${vertical.id}/`} className="text-sm text-primary hover:underline">
            View all {vertical.name.toLowerCase()} →
          </Link>
        </div>
        {categoryGrid}
      </div>

      {/* Mobile: Accordion with collapsed default */}
      <div className="md:hidden">
        <Accordion type="single" collapsible defaultValue="">
          <AccordionItem value={vertical.id}>
            <AccordionTrigger className="text-xl font-bold hover:no-underline">
              {vertical.name}
            </AccordionTrigger>
            <AccordionContent className="pt-6">
              <Link href={`/${vertical.id}/`} className="text-sm text-primary hover:underline block mb-4">
                View all {vertical.name.toLowerCase()} →
              </Link>
              {categoryGrid}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </section>
  );
}

export default function AllCategoriesClient() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center mb-10">
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Browse All Vehicle Types</h1>
            <p className="text-muted-foreground text-lg">
              Explore vehicles across all categories from top dealers nationwide
            </p>
          </div>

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
