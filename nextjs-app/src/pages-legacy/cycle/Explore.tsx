import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getVerticalConfig } from "@/config/verticals";
import BackToTop from "@/components/BackToTop";
import ZipCodeModal from "@/components/ZipCodeModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  Bike,
  CheckCircle2,
  TrendingUp,
  DollarSign,
  MapPin,
  Star,
  Sparkles,
  ChevronRight,
  type LucideIcon
} from "lucide-react";

import cycleHeroImage from '@assets/stock_images/motorcycle_sport_bik_5b649ac6.jpg';
import heroBackgroundImage from '@assets/searchshop-explore-hero.png';

const getCategoryMetadata = (categoryId: string): { icon: LucideIcon; image: string; subtitle?: string; details?: string } => {
  const cycleMetadata: Record<string, { icon: LucideIcon; image: string; subtitle?: string; details?: string }> = {
    'sport': {
      icon: Bike,
      image: cycleHeroImage,
      subtitle: 'Track • Racing • Performance',
      details: 'Built for speed and agility'
    },
    'cruiser': {
      icon: Bike,
      image: cycleHeroImage,
      subtitle: 'Touring • Comfort • Style',
      details: 'Relaxed riding for the open road'
    },
    'adventure': {
      icon: Bike,
      image: cycleHeroImage,
      subtitle: 'Dual Sport • Off-Road Ready',
      details: 'Versatile bikes for any terrain'
    }
  };

  return cycleMetadata[categoryId] || { icon: Star, image: heroBackgroundImage, details: 'Browse this category to find the perfect match' };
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
  const vertical = 'cycle';
  const verticalConfig = getVerticalConfig(vertical);

  useEffect(() => {
    document.body.style.background = 'white';
    document.title = `Explore ${verticalConfig?.plural || 'Motorcycles'} by Type | SearchShop`;
    return () => {
      document.body.style.background = '';
    };
  }, [verticalConfig]);

  const handleZipCodeSet = (zipCode: string) => {
    setUserZipCode(zipCode);
  };

  const { data: featuredVehicles } = useQuery<Vehicle[]>({
    queryKey: ['/api/vehicles', vertical],
    queryFn: async () => {
      const params = new URLSearchParams({ vertical, limit: '6' });
      const res = await fetch(`/api/vehicles?${params}`);
      if (!res.ok) throw new Error('Failed to fetch vehicles');
      return res.json();
    },
  });

  const { data: typesData } = useQuery<{ types: Array<{ id: string; displayName: string; searchSlug: string; vehicleCount: number }> }>({
    queryKey: [`/api/${vertical}-types`, 'includeCounts'],
    queryFn: async () => {
      const res = await fetch(`/api/${vertical}-types?includeCounts=true`);
      if (!res.ok) throw new Error('Failed to fetch types');
      return res.json();
    },
  });

  const categoryCards = typesData?.types?.filter(type => type.vehicleCount > 0).map(type => {
    const configCategory = verticalConfig?.categories?.find(cat => 
      cat.slug === type.searchSlug || cat.title.toLowerCase().includes(type.displayName.toLowerCase())
    );
    
    const metadata = configCategory 
      ? getCategoryMetadata(configCategory.id)
      : { icon: Star, image: heroBackgroundImage, details: `Browse ${type.displayName}` };
    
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
      count: type.vehicleCount
    };
  }) || [];

  const priceRanges = [
    { range: "Under $5K", description: "Entry-level bikes", link: `/${vertical}/search?maxPrice=5000` },
    { range: "$5K - $12K", description: "Mid-range options", link: `/${vertical}/search?minPrice=5000&maxPrice=12000` },
    { range: "$12K - $25K", description: "Premium bikes", link: `/${vertical}/search?minPrice=12000&maxPrice=25000` },
    { range: "$25K+", description: "Luxury & superbikes", link: `/${vertical}/search?minPrice=25000` },
  ];

  const popularMakes = [
    "Harley-Davidson", "Honda", "Yamaha", "Kawasaki", 
    "Ducati", "BMW", "Suzuki", "Indian"
  ];

  const faqs = [
    {
      question: "What motorcycle is best for beginners?",
      answer: "Beginner-friendly motorcycles typically have 300-500cc engines, comfortable ergonomics, and manageable weight. Popular choices include Honda Rebel 300/500, Kawasaki Ninja 400, Yamaha MT-03, and Royal Enfield Meteor 350. Avoid high-powered sportbikes as a first bike."
    },
    {
      question: "Do I need a special license to ride a motorcycle?",
      answer: "Yes, most states require a motorcycle endorsement on your driver's license or a separate motorcycle license. You'll typically need to pass a written test and riding skills test. Taking an MSF (Motorcycle Safety Foundation) course can waive the riding test in many states."
    },
    {
      question: "How much does motorcycle insurance cost?",
      answer: "Motorcycle insurance averages $500-$1,500 per year, depending on the bike type, value, your age, riding experience, and coverage level. Sportbikes cost more to insure than cruisers. New riders under 25 pay significantly higher premiums."
    },
    {
      question: "What safety gear do I need for riding?",
      answer: "Essential gear includes a DOT-approved helmet, motorcycle jacket with armor, gloves, riding pants or jeans with armor, and over-the-ankle boots. Consider additional protection like back protectors and knee/shin guards. Quality gear can prevent serious injuries."
    },
    {
      question: "How often does a motorcycle need maintenance?",
      answer: "Basic maintenance includes oil changes every 3,000-6,000 miles, chain lubrication every 300-600 miles, tire pressure checks weekly, and annual brake inspections. Major service intervals are typically every 6,000-12,000 miles. Sport bikes often require more frequent maintenance."
    },
    {
      question: "Can I ride a motorcycle in winter?",
      answer: "While possible with proper gear and tires, winter riding has increased risks from ice, snow, and cold. Many riders store bikes during winter months. If riding, invest in heated gear, winter tires, and avoid riding in freezing temperatures or on icy roads."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col">
      
      <section className="relative w-full h-[320px] md:h-[420px] overflow-hidden" style={{ background: 'hsl(206, 80%, 39%)' }}>
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/20"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"></div>
        <div className="absolute top-0 left-0 w-96 h-96 bg-white/5 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl"></div>
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-black/10 rounded-full translate-x-1/3 translate-y-1/3 blur-2xl"></div>
        <div className="relative z-10 h-full flex flex-col justify-center mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
          <div className="text-center">
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="explore-title">
              {verticalConfig?.hero.headline || 'Find Your Perfect Motorcycle'}
            </h1>
            <p className="text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-6">
              {verticalConfig?.content.exploreIntro || 'Browse thousands of motorcycles by type, price, and features.'}
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button 
                size="default"
                onClick={() => setLocation(`/${vertical}/search`)}
                data-testid="button-search-all"
              >
                Search All {verticalConfig?.plural || 'Motorcycles'}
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
        </div>
      </section>

      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6" style={{ maxWidth: '1800px', background: 'hsl(var(--background))' }}>
          <div className="px-4 md:px-[10%]">
          <div className="text-center mb-6">
            <h2 className="text-lg sm:text-2xl md:text-4xl font-bold mb-3">{verticalConfig?.content.browseHeadline || 'Browse by Motorcycle Type'}</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Each {verticalConfig?.name.toLowerCase() || 'motorcycle'} type offers unique benefits. Explore our categories to find the perfect match for your lifestyle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {categoryCards.map((category) => (
              <Card 
                key={category.id}
                className="overflow-hidden hover-elevate active-elevate-2 cursor-pointer group border-2"
                onClick={() => setLocation(category.link)}
                data-testid={`category-${category.id}`}
              >
                <div className="relative h-48 overflow-hidden">
                  <img 
                    src={category.image} 
                    alt={category.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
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

      {featuredVehicles && featuredVehicles.length > 0 && (
        <section style={{ background: '#F4F8FA' }}>
          <div className="mx-auto py-6 bg-muted/20" style={{ maxWidth: '1800px' }}>
            <div className="px-4 md:px-[10%]">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-3xl md:text-4xl font-bold mb-2">Featured {verticalConfig?.plural || 'Motorcycles'}</h2>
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredVehicles.map((vehicle) => (
                <VehicleCard 
                  key={vehicle.id} 
                  id={vehicle.id}
                  title={vehicle.title}
                  year={vehicle.year}
                  make={vehicle.make}
                  model={vehicle.model}
                  price={vehicle.price}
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

      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6" style={{ maxWidth: '1800px', background: 'hsl(var(--background))' }}>
          <div className="px-4 md:px-[10%]">
          <div className="text-center mb-6">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Shop by Budget</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Find {verticalConfig?.plural.toLowerCase() || 'motorcycles'} that fit your budget. We have options for every price point.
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

      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6 bg-muted/20" style={{ maxWidth: '1800px' }}>
          <div className="px-4 md:px-[10%]">
          <div className="text-center mb-6">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Popular Brands</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Browse {verticalConfig?.plural.toLowerCase() || 'motorcycles'} from the most trusted manufacturers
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

      {/* Ad Zone - Before FAQs */}
      <section style={{ background: '#F4F8FA' }}>
        <div className="py-6 flex justify-center">
          <AdZone zoneKey="explore-bottom" />
        </div>
      </section>

      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6 bg-muted/20" style={{ maxWidth: '1800px' }}>
          <div className="max-w-4xl mx-auto px-4 md:px-[10%]">
          <div className="text-center mb-6">
            <h2 className="text-3xl md:text-4xl font-bold mb-3" data-testid="faq-title">
              Common Questions
            </h2>
            <p className="text-muted-foreground">
              Everything you need to know about buying a {verticalConfig?.name.toLowerCase() || 'motorcycle'}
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

      <section style={{ background: '#F4F8FA' }}>
        <div className="mx-auto py-6 bg-primary text-primary-foreground" style={{ maxWidth: '1800px' }}>
          <div className="max-w-4xl mx-auto px-4 md:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="bottom-cta-title">
            Ready to Ride?
          </h2>
          <p className="text-lg mb-8 opacity-90">
            Join thousands of riders who found their perfect bike on SearchShop
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button 
              size="lg" 
              variant="secondary"
              onClick={() => setLocation(`/${vertical}/search`)}
              data-testid="button-bottom-cta"
            >
              Browse All {verticalConfig?.plural || 'Motorcycles'}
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

      <BackToTop />
      <ZipCodeModal onZipCodeSet={handleZipCodeSet} />
    </div>
  );
}
