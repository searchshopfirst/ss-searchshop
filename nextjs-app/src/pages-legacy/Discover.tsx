import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { 
  TrendingUp, 
  MapPin, 
  Truck, 
  Ship, 
  Car, 
  Bike, 
  Mountain, 
  Snowflake,
  ChevronRight,
  Star,
  Users,
  Zap,
  Sparkles
} from "lucide-react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const rvImage = "/home-page/vehicle-cards/rv-card.jpg";
const boatImage = "/home-page/vehicle-cards/boat-card.jpg";
const autoImage = "/home-page/vehicle-cards/auto-card.jpg";
const cycleImage = "/home-page/vehicle-cards/motorcycle-card.jpg";
const atvImage = "/home-page/vehicle-cards/atv-card.jpg";
const snowmobileImage = "/home-page/vehicle-cards/snowmobile-card.jpg";

const VERTICALS = [
  { 
    name: "ATV & UTV", 
    slug: "atv", 
    description: "All-Terrain & Side-by-Sides", 
    image: atvImage, 
    icon: Mountain,
    color: "hsl(35, 80%, 45%)"
  },
  { 
    name: "Auto", 
    slug: "auto", 
    description: "Cars, Trucks, SUVs & Vans", 
    image: autoImage, 
    icon: Car,
    color: "hsl(160, 60%, 40%)"
  },
  { 
    name: "Boat & PWC", 
    slug: "boat", 
    description: "Powerboats, Sailboats & Jet Skis", 
    image: boatImage, 
    icon: Ship,
    color: "hsl(200, 75%, 45%)"
  },
  { 
    name: "Motorcycle", 
    slug: "cycle", 
    description: "Cruisers, Sport Bikes & Touring", 
    image: cycleImage, 
    icon: Bike,
    color: "hsl(340, 70%, 45%)"
  },
  { 
    name: "RV", 
    slug: "rv", 
    description: "Motorhomes, Travel Trailers & Fifth Wheels", 
    image: rvImage, 
    icon: Truck,
    color: "hsl(206, 80%, 39%)"
  },
  { 
    name: "Snowmobile", 
    slug: "snowmobile", 
    description: "Trail, Mountain & Touring Sleds", 
    image: snowmobileImage, 
    icon: Snowflake,
    color: "hsl(210, 70%, 50%)"
  },
];

const FEATURED_TOOLS = [
  {
    title: "Ask Scout",
    description: "Describe what you're looking for and Scout will find it",
    href: "/ai-search",
    icon: Sparkles,
    badge: "Scout Search"
  },
  {
    title: "Vehiscore",
    description: "Answer a few questions and we'll match you with the best vehicles",
    href: "/vehiscore",
    icon: Zap,
    badge: "Popular"
  },
  {
    title: "Dealer Directory",
    description: "Find trusted dealers near you with our interactive map",
    href: "/rv/dealers",
    icon: MapPin,
  },
  {
    title: "Buyer's Guides",
    description: "Expert advice and tips for first-time and experienced buyers",
    href: "/buyers-guide",
    icon: Star,
    badge: "Scout Guides"
  },
];

export default function Discover() {
  const [, setLocation] = useLocation();

  const { data: inventoryCounts } = useQuery<Record<string, number>>({
    queryKey: ['/api/vehicles/inventory-counts'],
  });

  const formatCount = (count: number | undefined): string => {
    if (!count || count === 0) return "";
    return `${count.toLocaleString()} listings`;
  };

  return (
    <>
      <SEOHead
        title="Discover - Explore Vehicles, Tools & Resources"
        description="Discover your perfect vehicle with Scout, your personal guide to expert recommendations and thousands of listings across RVs, boats, motorcycles, ATVs, autos, and snowmobiles."
        keywords={['discover vehicles', 'vehicle search', 'rv finder', 'boat finder', 'motorcycle search', 'car search', 'atv finder']}
        ogType="website"
        canonical={window.location.origin + '/discover'}
      />
      
      <HeroAdSection>
        <AdZone zoneKey="discover-top-banner" className="w-full" />
      </HeroAdSection>

      <main className="min-h-screen pb-12" style={{ background: '#F4F8FA' }}>
        <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: '1800px' }}>
          {/* Featured Tools */}
          <section className="pt-8 mb-12">
            <h2 className="text-2xl font-bold mb-6">Featured Tools</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {FEATURED_TOOLS.map((tool) => (
                <Card 
                  key={tool.title}
                  className="hover-elevate active-elevate-2 cursor-pointer group"
                  onClick={() => setLocation(tool.href)}
                  data-testid={`tool-${tool.title.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      {tool.title === "Vehiscore" ? (
                        <div className="h-12 flex items-center">
                          <img 
                            src="/images/vehiscore-logo.png" 
                            alt="Vehiscore" 
                            className="h-6 w-auto object-contain"
                          />
                        </div>
                      ) : (
                        <div 
                          className="w-10 h-10 rounded-lg flex items-center justify-center"
                          style={{ background: 'hsl(206, 80%, 95%)' }}
                        >
                          <tool.icon className="w-5 h-5" style={{ color: 'hsl(206, 80%, 39%)' }} />
                        </div>
                      )}
                      {tool.badge && (
                        <Badge 
                          variant="secondary" 
                          className={`text-xs ${tool.badge.includes('Scout') ? 'bg-orange-500 text-white hover:bg-orange-600' : ''}`}
                        >
                          {tool.badge}
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-semibold mb-1 flex items-center gap-1">
                      {tool.title}
                      <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </h3>
                    <p className="text-sm text-muted-foreground">{tool.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* Browse by Vehicle Type */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6">Browse by Vehicle Type</h2>
            <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
              {VERTICALS.map((vertical) => (
                <Card
                  key={vertical.slug}
                  style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}
                  className="hover-elevate active-elevate-2 cursor-pointer transition-all aspect-square p-0"
                  onClick={() => setLocation(`/${vertical.slug}/`)}
                  data-testid={`vertical-${vertical.slug}`}
                >
                  <CardContent className="py-0 px-0 h-full flex flex-col">
                    <div
                      className="flex items-center justify-center overflow-hidden flex-1 rounded-t-lg bg-white"
                      style={{ backgroundColor: '#FFFFFF' }}
                    >
                      <img
                        src={vertical.image}
                        alt={vertical.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-center py-2">
                      <h3 className="text-sm font-bold">{vertical.name}</h3>
                      {inventoryCounts && inventoryCounts[vertical.slug] > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {formatCount(inventoryCounts[vertical.slug])}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* Quick Actions */}
          <section className="mb-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Ask Scout CTA */}
              <Card 
                className="overflow-hidden cursor-pointer hover-elevate"
                onClick={() => setLocation('/ai-search')}
                data-testid="cta-ask-scout"
              >
                <div 
                  className="p-6 md:p-8"
                  style={{ 
                    background: 'linear-gradient(135deg, hsl(35, 90%, 50%) 0%, hsl(20, 85%, 50%) 100%)',
                  }}
                >
                  <div className="flex items-center gap-3 text-white mb-4">
                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">Ask Scout</h3>
                      <p className="text-white/80 text-sm">Tell Scout what you're looking for in your own words</p>
                    </div>
                  </div>
                  <Button 
                    variant="secondary"
                    className="bg-white text-amber-600 hover:bg-white/90"
                  >
                    Start Searching
                    <ChevronRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </Card>

              {/* Vehiscore CTA */}
            <Card 
                className="overflow-hidden cursor-pointer hover-elevate"
                onClick={() => setLocation('/vehiscore')}
                data-testid="cta-vehiscore"
              >
                <div 
                  className="p-6 md:p-8"
                  style={{ 
                    background: 'linear-gradient(135deg, hsl(280, 60%, 50%) 0%, hsl(280, 60%, 35%) 100%)',
                  }}
                >
                  <div className="flex items-center gap-3 text-white mb-4">
                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                      <img 
                        src="/images/vehiscore-v-logo.png" 
                        alt="Vehiscore V" 
                        className="w-6 h-6 object-contain brightness-0 invert"
                      />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">Take the Vehiscore™ Quiz</h3>
                      <p className="text-white/80 text-sm">Get matched with your perfect vehicle</p>
                    </div>
                  </div>
                  <Button 
                    variant="secondary"
                    className="bg-white hover:bg-white/90"
                    style={{ color: 'hsl(280, 60%, 40%)' }}
                  >
                    Start Quiz
                    <ChevronRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </Card>
            </div>
          </section>

          {/* Research Resources */}
          <section>
            <h2 className="text-2xl font-bold mb-6">Research Resources</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <a href="/buyers-guide" data-testid="resource-buyers-guide">
                <Card className="hover-elevate active-elevate-2 cursor-pointer h-full">
                  <CardContent className="p-5">
                    <Star className="w-8 h-8 mb-3" style={{ color: 'hsl(206, 80%, 39%)' }} />
                    <h3 className="font-semibold mb-2">Buyer's Guides</h3>
                    <p className="text-sm text-muted-foreground">
                      Expert advice for first-time and experienced buyers across all vehicle types.
                    </p>
                  </CardContent>
                </Card>
              </a>

              <a href="/pricing-tools" data-testid="resource-pricing-tools">
                <Card className="hover-elevate active-elevate-2 cursor-pointer h-full">
                  <CardContent className="p-5">
                    <TrendingUp className="w-8 h-8 mb-3" style={{ color: 'hsl(206, 80%, 39%)' }} />
                    <h3 className="font-semibold mb-2">Pricing Tools</h3>
                    <p className="text-sm text-muted-foreground">
                      Check market values, compare prices, and make informed decisions.
                    </p>
                  </CardContent>
                </Card>
              </a>

              <a href="/dealers" data-testid="resource-dealers">
                <Card className="hover-elevate active-elevate-2 cursor-pointer h-full">
                  <CardContent className="p-5">
                    <Users className="w-8 h-8 mb-3" style={{ color: 'hsl(206, 80%, 39%)' }} />
                    <h3 className="font-semibold mb-2">Find Dealers</h3>
                    <p className="text-sm text-muted-foreground">
                      Connect with trusted dealers in your area using our interactive directory.
                    </p>
                  </CardContent>
                </Card>
              </a>
            </div>
          </section>
        </div>
      </main>

      <Footer />
      <BackToTop />
    </>
  );
}
