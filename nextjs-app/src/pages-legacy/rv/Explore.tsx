import Image from "next/image";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useVertical } from "@/hooks/useVertical";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import ZipCodeModal from "@/components/ZipCodeModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import VehicleCard from "@/components/VehicleCard";
import { AdZone, ShowcaseAdData } from "@/components/AdZone";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { 
  ArrowRight,
  Truck,
  Caravan,
  Home as HomeIcon,
  Snowflake,
  Tent,
  CheckCircle2,
  TrendingUp,
  DollarSign,
  MapPin,
  Star,
  Bike,
  Ship,
  Car,
  Sparkles,
  ChevronRight,
  type LucideIcon
} from "lucide-react";

// Import images
import motorizedRvImage from '@assets/motorized-hero.webp';
import towableRvImage from '@assets/stock_images/travel_trailer_towab_c006907c.jpg';
import parkModelImage from '@assets/stock_images/park_model_rv_resort_4c9e94f0.jpg';
import camperVanImage from '@assets/stock_images/camper_van_class_b_r_623ab63a.jpg';
import fifthWheelImage from '@assets/image_1767804519202.png';
import quizHeroImage from '@assets/stock_images/rv_family_road_trip__0bc2ee61.jpg';
import heroBackgroundImage from '@assets/searchshop-explore-hero.png';
import travelTrailerImage from '@assets/travel-trailer-new.png';
import destinationTrailerImage from "@assets/cottage-banner_1767881353195.jpg";
import expandableTrailerImage from '@assets/ExpandableTravelTrailer3_LowRes_2_1767803842048.jpg';
import truckCamperImage from '@assets/shutterstock_2509383341_1767803865118.jpg';
import popUpCamperImage from '@assets/camper-tent-solutions-hero_1767803889265.jpg';
import toyHaulerImage from "@assets/image_1767881209828.png";
import classBPlusImage from "@assets/image_1767882738350.png";
import classAImage from "@assets/image_1767882159852.png";
import classBImage from "@assets/shutterstock_2522221555_1767881414200.jpg";
import classCImage from "@assets/shutterstock_2453542305_1767881097449.jpg";

import type { StaticImageData } from 'next/image';

// Category metadata mapping for visual presentation
interface CategoryMetadata {
  icon: LucideIcon;
  image: string | StaticImageData;
  subtitle?: string;
  details?: string;
  imagePosition?: string;
  imageScale?: number;
}

import { getOptimizedImageUrl } from '@/lib/imageUtils';

// Helper function to optimize external images via ImageKit
// Using 'large' preset for natural look without over-sharpening
const proxyImage = (url: string) => getOptimizedImageUrl(url, 'large');

// Helper to get image src from string or StaticImageData
const getImageSrc = (image: any): string => {
  if (typeof image === 'string') return image;
  if (image && typeof image === 'object' && 'src' in image) return image.src;
  return '';
};

// RV type-specific images from General RV - all routed through ImageKit
const rvTypeImages: Record<string, any> = {
  'class-a-motorhome': classAImage,
  'class-b-motorhome': classBImage,
  'class-b-plus-motorhome': classBPlusImage,
  'class-c-motorhome': classCImage,
  'travel-trailer': travelTrailerImage,
  'fifth-wheel': fifthWheelImage,
  'toy-hauler': toyHaulerImage,
  'pop-up-camper': popUpCamperImage,
  'truck-camper': truckCamperImage,
  'teardrop-trailer': proxyImage('https://www.generalrv.com/images/trailers/teardrop-trailer.webp'),
  'expandable-trailer': expandableTrailerImage,
  'destination-trailer': destinationTrailerImage,
  'park-model': parkModelImage,
};

// RV type-specific details
const rvTypeDetails: Record<string, { icon: LucideIcon; subtitle?: string; details: string }> = {
  'class-a-motorhome': {
    icon: Truck,
    subtitle: 'Largest & Most Luxurious',
    details: 'Built on a commercial bus chassis with full residential amenities'
  },
  'class-b-motorhome': {
    icon: Truck,
    subtitle: 'Compact & Maneuverable',
    details: 'Van-based campers perfect for solo travelers and couples'
  },
  'class-b-plus-motorhome': {
    icon: Truck,
    subtitle: 'Enhanced Van Camper',
    details: 'More space than Class B with easier handling than Class C'
  },
  'class-c-motorhome': {
    icon: Truck,
    subtitle: 'Family-Friendly Design',
    details: 'Mid-size with distinctive cab-over sleeping area'
  },
  'travel-trailer': {
    icon: Caravan,
    subtitle: 'Most Popular RV Type',
    details: 'Versatile and affordable towable for all tow vehicles'
  },
  'fifth-wheel': {
    icon: Caravan,
    subtitle: 'Premium Towable Living',
    details: 'Spacious layouts with multiple slide-outs and luxury features'
  },
  'toy-hauler': {
    icon: Caravan,
    subtitle: 'Adventure Ready',
    details: 'Built-in garage for ATVs, motorcycles, and outdoor gear'
  },
  'pop-up-camper': {
    icon: Tent,
    subtitle: 'Compact & Affordable',
    details: 'Lightweight option that folds down for easy towing'
  },
  'truck-camper': {
    icon: Truck,
    subtitle: 'Go Anywhere Camping',
    details: 'Mounts in truck bed for off-road adventures'
  },
  'teardrop-trailer': {
    icon: Caravan,
    subtitle: 'Retro Simplicity',
    details: 'Compact and lightweight with cozy sleeping quarters'
  },
  'expandable-trailer': {
    icon: Caravan,
    subtitle: 'Space-Efficient Design',
    details: 'Pop-out sections provide extra sleeping space when parked'
  },
  'park-model': {
    icon: HomeIcon,
    subtitle: 'Seasonal Living',
    details: 'Designed for long-term stays with residential amenities'
  },
  'destination-trailer': {
    icon: HomeIcon,
    subtitle: 'Extended Stay Living',
    details: 'Large trailers designed for semi-permanent placement at campgrounds'
  },
};

// Image positioning for optimal vehicle visibility in cards
const rvImagePositions: Record<string, string> = {
  'class-a-motorhome': 'center center',
  'class-b-motorhome': 'center center',
  'class-b-plus-motorhome': 'center center',
  'class-c-motorhome': 'center 80%',
  'travel-trailer': 'center 40%',
  'fifth-wheel': 'center 35%',
  'toy-hauler': 'center 85%',
  'pop-up-camper': 'center 85%',
  'truck-camper': 'center 80%',
  'teardrop-trailer': 'center center',
  'expandable-trailer': 'center 85%',
  'destination-trailer': 'center 30% / 120%',
  'park-model': 'center center',
};

// Parse imagePosition string that may contain scale (e.g., 'center 40% / 65%')
const parseImagePosition = (positionStr: string): { position: string; scale?: number } => {
  if (positionStr.includes(' / ')) {
    const [position, scaleStr] = positionStr.split(' / ');
    const scalePercent = parseInt(scaleStr.replace('%', ''), 10);
    return { position: position.trim(), scale: scalePercent / 100 };
  }
  return { position: positionStr };
};

const getCategoryMetadata = (vertical: string, searchSlug: string): CategoryMetadata => {
  // RV-specific metadata by search slug
  if (vertical === 'rv') {
    const typeImage = rvTypeImages[searchSlug];
    const typeDetails = rvTypeDetails[searchSlug];
    const rawImagePosition = rvImagePositions[searchSlug] || 'center center';
    const { position: imagePosition, scale: imageScale } = parseImagePosition(rawImagePosition);
    
    if (typeDetails) {
      return {
        icon: typeDetails.icon,
        image: typeImage || heroBackgroundImage.src,
        subtitle: typeDetails.subtitle,
        details: typeDetails.details,
        imagePosition,
        imageScale
      };
    }
  }

  // Boat-specific metadata
  const boatMetadata: Record<string, CategoryMetadata> = {
    'fishing': {
      icon: Ship,
      image: heroBackgroundImage.src,
      subtitle: 'Bass • Center Console • Offshore',
      details: 'Designed for anglers of all skill levels'
    },
    'pontoon': {
      icon: Ship,
      image: heroBackgroundImage.src,
      subtitle: 'Family Fun • Entertaining',
      details: 'Perfect for relaxing days on the water'
    },
    'pwc': {
      icon: Ship,
      image: heroBackgroundImage.src,
      subtitle: 'Jet Skis • WaveRunners • Sea-Doos',
      details: 'High-performance personal watercraft'
    }
  };

  // Cycle-specific metadata
  const cycleMetadata: Record<string, CategoryMetadata> = {
    'sport': {
      icon: Bike,
      image: heroBackgroundImage.src,
      subtitle: 'Track • Racing • Performance',
      details: 'Built for speed and agility'
    },
    'cruiser': {
      icon: Bike,
      image: heroBackgroundImage.src,
      subtitle: 'Touring • Comfort • Style',
      details: 'Relaxed riding for the open road'
    },
    'adventure': {
      icon: Bike,
      image: heroBackgroundImage.src,
      subtitle: 'Dual Sport • Off-Road Ready',
      details: 'Versatile bikes for any terrain'
    }
  };

  // Generic fallback
  const genericMetadata: CategoryMetadata = {
    icon: Star,
    image: heroBackgroundImage.src,
    details: 'Browse this category to find the perfect match'
  };

  // Select metadata based on vertical
  const metadataMap: Record<string, Record<string, CategoryMetadata>> = {
    boat: boatMetadata,
    cycle: cycleMetadata
  };

  return metadataMap[vertical]?.[searchSlug] || genericMetadata;
};

interface Vehicle {
  id: string;
  title: string;
  year: number;
  make: string;
  model: string;
  price: number;
  advertisedPrice?: number;
  mileage?: number;
  length?: number;
  location: string;
  dealer?: any;
  city?: string;
  state?: string;
  distance?: number;
  imageUrl?: string;
  imageUrls?: string[];
  condition?: "new" | "used";
}

export default function Explore() {
  const [, setLocation] = useLocation();
  const [userZipCode, setUserZipCode] = useState<string | null>(null);
  const [showcaseData, setShowcaseData] = useState<ShowcaseAdData | null>(null);
  const { vertical, verticalConfig } = useVertical();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Handle zipcode from modal
  const handleZipCodeSet = (zipCode: string) => {
    setUserZipCode(zipCode);
  };

  // Fetch some featured vehicles filtered by vertical
  const { data: featuredVehicles } = useQuery<Vehicle[]>({
    queryKey: ['/api/vehicles', vertical],
    queryFn: async () => {
      const params = new URLSearchParams({ vertical, limit: '6' });
      const res = await fetch(`/api/vehicles?${params}`);
      if (!res.ok) throw new Error('Failed to fetch vehicles');
      return res.json();
    },
  });

  // Fetch types with counts from API
  const { data: typesData } = useQuery<{ types: Array<{ id: string; displayName: string; searchSlug: string; vehicleCount: number }> }>({
    queryKey: [`/api/${vertical}-types`, 'includeCounts'],
    queryFn: async () => {
      const res = await fetch(`/api/${vertical}-types?includeCounts=true`);
      if (!res.ok) throw new Error('Failed to fetch types');
      return res.json();
    },
  });

  // Generate category cards from fetched types data
  const categoryCards = typesData?.types?.filter(type => type.vehicleCount > 0).map(type => {
    // Get metadata using the searchSlug directly
    const metadata = getCategoryMetadata(vertical, type.searchSlug);
    
    // Nuclear override for destination trailer to ensure it updates with the correct image
    if (type.searchSlug === 'destination-trailer') {
      return {
        id: type.id,
        title: 'Destination Trailer',
        description: 'Cottage style living',
        subtitle: 'Extended Stay Living',
        icon: HomeIcon,
        details: 'Large trailers designed for semi-permanent placement at campgrounds',
        link: `/${vertical}/search?rvType=destination-trailer`,
        image: destinationTrailerImage,
        imagePosition: 'center center',
        imageScale: 1,
        count: type.vehicleCount
      };
    }
    
    // Generate vertical-specific type parameter name
    const typeParamName = `${vertical}Type`;
    
    return {
      id: type.id,
      title: type.displayName,
      description: `${type.vehicleCount.toLocaleString()} available`,
      subtitle: metadata.subtitle,
      icon: metadata.icon,
      details: metadata.details,
      link: `/${vertical}/search?${typeParamName}=${type.searchSlug}`,
      image: metadata.image,
      imagePosition: metadata.imagePosition || 'center center',
      imageScale: metadata.imageScale,
      count: type.vehicleCount
    };
  }) || [];

  const priceRanges = [
    { range: "Under $50K", description: "Budget-friendly options", link: `/${vertical}/search?maxPrice=50000` },
    { range: "$50K - $100K", description: "Mid-range quality", link: `/${vertical}/search?minPrice=50000&maxPrice=100000` },
    { range: "$100K - $200K", description: "Premium features", link: `/${vertical}/search?minPrice=100000&maxPrice=200000` },
    { range: "$200K+", description: "Luxury motorhomes", link: `/${vertical}/search?minPrice=200000` },
  ];

  const popularMakes = [
    "Airstream", "Forest River", "Winnebago", "Thor Motor Coach", 
    "Keystone", "Jayco", "Grand Design", "Coachmen"
  ];

  const faqs = [
    {
      question: "What's the difference between Class A, B, and C motorhomes?",
      answer: "Class A motorhomes are the largest and most luxurious, built on a commercial bus chassis. Class B motorhomes (camper vans) are the smallest and most maneuverable, built on a van chassis. Class C motorhomes are mid-sized with a distinctive cab-over sleeping area, built on a truck or van chassis."
    },
    {
      question: "Do I need a special license to drive an RV?",
      answer: "In most states, you don't need a special license for typical recreational vehicles. However, very large motorhomes (over 26,000 lbs) may require a non-commercial Class B license in some states. Always check your state's specific requirements."
    },
    {
      question: "What should I look for when buying a used RV?",
      answer: "Key things to inspect include: water damage (check ceilings, floors, and around windows), tire condition and age, appliance functionality, roof condition, slide-out operation, generator performance, and overall maintenance records. Consider getting a professional RV inspection."
    },
    {
      question: "How much does RV insurance cost?",
      answer: "RV insurance typically costs between $1,000 to $4,000 per year, depending on factors like the RV type, value, age, usage, coverage level, and your driving record. Motorhomes generally cost more to insure than towable RVs."
    },
    {
      question: "What's the best RV type for full-time living?",
      answer: "Fifth wheels and Class A motorhomes are popular for full-time living due to their spaciousness and amenities. Fifth wheels offer more living space for the money, while Class A motorhomes provide easier mobility. Park models are ideal if you plan to stay in one location long-term."
    },
    {
      question: "Can I finance an RV purchase?",
      answer: "Yes, RV financing is widely available through banks, credit unions, and specialized RV lenders. Loan terms typically range from 10-20 years depending on the RV's value. Interest rates vary based on credit score, down payment, and the RV's age."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col">
      
      {/* Hero Section */}
      <section className="relative w-full h-[320px] md:h-[420px] overflow-hidden bg-[hsl(206,80%,39%)]">
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-black/60"></div>
        <div className="relative z-10 h-full flex flex-col justify-center mx-auto px-4 md:px-[10%] text-center" style={{ maxWidth: '1800px' }}>
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="explore-title">
              {verticalConfig?.hero.headline || 'Find Your Perfect RV'}
            </h1>
            <p className="text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-6">
              {verticalConfig?.content.exploreIntro || 'Browse thousands of RVs by type, price, and features.'}
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button 
                size="default"
                onClick={() => setLocation(`/${vertical}/search`)}
                data-testid="button-search-all-rvs"
              >
                Search All RVs
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button 
                size="default"
                variant="outline"
                onClick={() => setLocation(`/${vertical}/dealers`)}
                data-testid="button-find-dealers"
                className="bg-white/10 backdrop-blur-sm border-white/30 text-white hover:bg-white hover:text-foreground"
              >
                <MapPin className="w-4 h-4 mr-2" />
                Find Dealers
              </Button>
            </div>
        </div>
      </section>

      {/* Browse by Type - Enhanced Cards */}
      <section style={{ background: 'hsl(var(--background))' }}>
        <div className="mx-auto py-4" style={{ maxWidth: '1800px' }}>
          <div className="px-4 md:px-[10%]">
          <div className="text-center mb-6">
            <h2 className="text-lg sm:text-2xl md:text-4xl font-bold mb-3">{verticalConfig?.content.browseHeadline || 'Browse by RV Type'}</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Each {verticalConfig?.name.toLowerCase() || 'RV'} type offers unique benefits. Explore our categories to find the perfect match for your lifestyle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {categoryCards.map((category) => (
              <Card 
                key={category.id}
                className="overflow-hidden hover-elevate active-elevate-2 cursor-pointer group border-2"
                onClick={() => setLocation(category.link)}
                data-testid={`category-${category.id}`}
              >
                {/* Image Section */}
                <div className="relative h-56 bg-slate-100 overflow-hidden">
                  <Image 
                    src={category.image} 
                    alt={category.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    style={{ 
                      objectPosition: category.imagePosition,
                      transform: category.imageScale ? `scale(${category.imageScale})` : undefined
                    }}
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/25 to-transparent"></div>
                  <div className="absolute top-4 left-4">
                    <div className="w-12 h-12 bg-primary text-primary-foreground rounded-xl flex items-center justify-center shadow-lg">
                      <category.icon className="w-6 h-6" />
                    </div>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <CardTitle className="text-white text-xl mb-1" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.9), 0 4px 8px rgba(0,0,0,0.7)' }}>{category.title}</CardTitle>
                    {category.count !== undefined && (
                      <p className="text-sm text-white font-bold mb-1" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.9), 0 3px 6px rgba(0,0,0,0.6)' }}>
                        {category.count.toLocaleString()} Available
                      </p>
                    )}
                    {category.subtitle && (
                      <p className="text-xs text-white font-semibold" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.9), 0 3px 6px rgba(0,0,0,0.6)' }}>{category.subtitle}</p>
                    )}
                  </div>
                </div>
                
                {/* Content Section */}
                <CardContent className="p-6">
                  {category.details && <p className="text-muted-foreground mb-4">{category.details}</p>}
                  <Button 
                    variant="outline" 
                    className="w-full group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                    data-testid={`button-view-${category.id}`}
                  >
                    Explore {category.title}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {/* Showcase Zone - Below Categories */}
          <div className="py-6 px-4">
            <Card className="overflow-hidden shadow-lg border-0">
              <CardContent className="p-0">
                <div className="grid md:grid-cols-2 gap-0">
                  {/* Left side - Content */}
                  <div className="p-6 md:p-8 flex flex-col justify-center bg-gradient-to-br from-primary/5 to-primary/10">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-green-500 px-3 py-1.5 rounded-full mb-4 w-fit shadow-sm">
                      <Sparkles className="w-3.5 h-3.5" />
                      Featured Partner
                    </div>
                    <h2 className="text-2xl md:text-3xl font-bold mb-2">
                      {showcaseData?.dealerName || "Showcase Dealer"}
                    </h2>
                    <p className="text-muted-foreground mb-5 text-sm md:text-base">
                      Buy from a SearchShop Trusted Dealer with verified inventory and excellent customer service.
                    </p>
                    <div>
                      <Button 
                        size="lg" 
                        onClick={() => setLocation(showcaseData?.dealerId ? `/dealer/${showcaseData.dealerId}` : "/dealers")}
                        data-testid="button-shop-showcase-dealer"
                        className="bg-primary hover:bg-primary/90 text-white shadow-md"
                      >
                        Shop Now
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                  
                  {/* Right side - Banner Ad with Description */}
                  <div className="bg-white p-4 md:p-6 flex flex-col items-center justify-center gap-4">
                    <AdZone 
                      zoneKey="explore-below-categories" 
                      className="w-full flex justify-center" 
                      onShowcaseData={setShowcaseData}
                    />
                    {showcaseData?.showcaseDescription && (
                      <p className="text-sm text-muted-foreground text-left max-w-[1000px] leading-relaxed">
                        {showcaseData.showcaseDescription}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      {featuredVehicles && featuredVehicles.length > 0 && (
        <section style={{ background: '#F4F8FA' }}>
          <div className="mx-auto py-4 bg-muted/20" style={{ maxWidth: '1800px' }}>
            <div className="px-4 md:px-[10%]">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-3xl md:text-4xl font-bold mb-2">Featured RVs</h2>
                <p className="text-muted-foreground">Popular listings getting attention right now</p>
              </div>
              <Button 
                variant="outline"
                onClick={() => setLocation(`/${vertical}/search`)}
                data-testid="button-view-all-featured"
              >
                View All
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredVehicles.map((vehicle) => (
                <VehicleCard 
                  key={vehicle.id} 
                  id={vehicle.id}
                  title={vehicle.title}
                  year={vehicle.year}
                  make={vehicle.make}
                  model={vehicle.model}
                  advertisedPrice={vehicle.advertisedPrice}
                  mileage={vehicle.mileage}
                  length={vehicle.length}
                  floorplan={(vehicle as any).floorplan}
                  location={vehicle.location}
                  dealer={vehicle.dealer?.name || ''}
                  dealerId={(vehicle as any).dealerId}
                  city={vehicle.city}
                  state={vehicle.state}
                  distance={vehicle.distance}
                  imageUrl={vehicle.imageUrl || vehicle.imageUrls?.[0] || ''}
                  imageUrls={vehicle.imageUrls}
                  condition={vehicle.condition}
                  vertical={vertical}
                  status={(vehicle as any).status}
                />
              ))}
            </div>
            </div>
          </div>
        </section>
      )}

      {/* Browse by Price Range */}
      <section style={{ background: 'hsl(var(--background))' }}>
        <div className="mx-auto py-4" style={{ maxWidth: '1800px' }}>
          <div className="px-4 md:px-[10%]">
          <div className="text-center mb-6">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Shop by Budget</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Find RVs that fit your budget. We have options for every price point.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {priceRanges.map((range, index) => (
              <Card 
                key={index}
                className="hover-elevate active-elevate-2 cursor-pointer group text-center"
                onClick={() => setLocation(range.link)}
                data-testid={`price-range-${index}`}
              >
                <CardContent className="pt-8 pb-6">
                  <DollarSign className="w-10 h-10 text-primary mx-auto mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="text-2xl font-bold mb-2">{range.range}</h3>
                  <p className="text-sm text-muted-foreground mb-4">{range.description}</p>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="group-hover:bg-primary group-hover:text-primary-foreground"
                    data-testid={`button-price-range-${index}`}
                  >
                    Browse
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          </div>
        </div>
      </section>

      {/* Popular Makes */}
      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6 bg-muted/20" style={{ maxWidth: '1800px' }}>
          <div className="px-4 md:px-[10%]">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Popular Brands</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Browse RVs from the most trusted manufacturers in the industry
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {popularMakes.map((make, index) => (
              <Card 
                key={index}
                className="hover-elevate active-elevate-2 cursor-pointer group"
                onClick={() => setLocation(`/${vertical}/search?make=${make}`)}
                data-testid={`make-${make.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <CardContent className="p-6 text-center">
                  <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                    {make}
                  </h3>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="text-center mt-8">
            <Button 
              variant="outline"
              onClick={() => setLocation(`/${vertical}/search`)}
              data-testid="button-view-all-makes"
            >
              View All Brands
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
          </div>
        </div>
      </section>

      {/* Quiz CTA Section */}
      <section style={{ background: 'hsl(var(--background))' }}>
        <div className="mx-auto py-4" style={{ maxWidth: '1800px' }}>
          <div className="max-w-4xl mx-auto px-4 md:px-[10%]">
          <Card className="overflow-hidden border-2">
            <div className="grid md:grid-cols-5 gap-0">
              <div className="md:col-span-2 relative h-64 md:h-auto overflow-hidden">
                <img 
                  src={getImageSrc(quizHeroImage)} 
                  alt="RV Adventure"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-black/30 flex items-center justify-center">
                  <div className="text-center p-8">
                    <div className="w-20 h-20 bg-primary text-primary-foreground rounded-full flex items-center justify-center mx-auto mb-4 shadow-xl">
                      <CheckCircle2 className="w-10 h-10" />
                    </div>
                    <h3 className="text-2xl font-bold text-white">Find Your Perfect RV</h3>
                  </div>
                </div>
              </div>
              <CardContent className="md:col-span-3 p-8 flex flex-col justify-center">
                <Badge className="w-fit mb-4" data-testid="badge-quiz">Recommended</Badge>
                <h2 className="text-3xl font-bold mb-3" data-testid="quiz-title">
                  Not sure where to start?
                </h2>
                <p className="text-muted-foreground mb-6">
                  Take our quick quiz to get personalized RV recommendations based on your travel style, 
                  budget, and needs. It only takes 2 minutes!
                </p>
                <div className="space-y-3 mb-6">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-sm">Get personalized recommendations</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-sm">Match with your lifestyle and budget</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-sm">Save time searching</span>
                  </div>
                </div>
                <Button 
                  size="lg"
                  onClick={() => setLocation(`/${vertical}/search`)}
                  data-testid="button-take-quiz"
                >
                  Take the Quiz Now
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </CardContent>
            </div>
          </Card>
          </div>
        </div>
      </section>

      {/* Ad Zone - Before FAQs */}
      <section style={{ background: '#F4F8FA' }}>
        <div className="py-6 flex justify-center">
          <AdZone zoneKey="explore-bottom" />
        </div>
      </section>

      {/* FAQs Section */}
      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6 bg-muted/20" style={{ maxWidth: '1800px' }}>
          <div className="max-w-4xl mx-auto px-4 md:px-[10%]">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-3" data-testid="faq-title">
              Common Questions
            </h2>
            <p className="text-muted-foreground">
              Everything you need to know about buying an RV
            </p>
          </div>
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((faq, index) => (
              <AccordionItem 
                key={index} 
                value={`item-${index}`}
                className="border rounded-lg px-4 bg-white dark:bg-background"
                data-testid={`faq-${index}`}
              >
                <AccordionTrigger className="text-left hover:no-underline py-4">
                  <span className="font-semibold pr-4">{faq.question}</span>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pb-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6 bg-primary text-primary-foreground" style={{ maxWidth: '1800px' }}>
          <div className="max-w-4xl mx-auto px-4 md:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="bottom-cta-title">
            Ready to Start Your Adventure?
          </h2>
          <p className="text-lg mb-8 opacity-90">
            Join thousands of RV enthusiasts who found their perfect vehicle on Searchshop
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button 
              size="lg" 
              variant="secondary"
              onClick={() => setLocation(`/${vertical}/search`)}
              data-testid="button-bottom-cta"
            >
              Browse All RVs
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <Button 
              size="lg" 
              variant="outline"
              className="bg-transparent border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary"
              onClick={() => setLocation(`/${vertical}/dealers`)}
              data-testid="button-bottom-dealers"
            >
              Find Local Dealers
              <MapPin className="w-4 h-4 ml-2" />
            </Button>
          </div>
          </div>
        </div>
      </section>

      <Footer />
      <BackToTop />
      <ZipCodeModal onZipCodeSet={handleZipCodeSet} />
    </div>
  );
}
