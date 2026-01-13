import { useLocation } from "wouter";
import { BookOpen, CheckCircle, TrendingUp, Award, Sparkles } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";

const rvImage = "/rv-buyers-guide-hero.png";
const boatImage = "/boat-buyers-guide-card.jpg";
const cycleImage = "/motorcycle-buyers-guide-card.jpg";
const atvImage = "/atv-buyers-guide-card.jpg";
const autoImage = "/auto-buyers-guide-card.jpg";
const snowmobileImage = "/snowmobile-buyers-guide-card.jpg";

interface BuyersGuide {
  id: string;
  vertical: string;
  name: string;
  description: string;
  image: string;
  slug: string;
}

export default function BuyersGuideOverview() {
  const [, setLocation] = useLocation();

  const { data: vehicleCountData } = useQuery<{ total: number; roundedUp: number; formatted: string }>({
    queryKey: ['/api/vehicles/total-count'],
  });

  const vehicleCountDisplay = vehicleCountData?.formatted || "15,000+";

  const buyersGuides: BuyersGuide[] = [
    {
      id: "rv",
      vertical: "RV",
      name: "RV Buyers Guide",
      description: "Learn about motorhomes, travel trailers, fifth wheels and more. Compare classes, understand towing requirements, and find the perfect RV for your adventures.",
      image: rvImage,
      slug: "rv",
    },
    {
      id: "boat",
      vertical: "Boat",
      name: "Boat Buyers Guide",
      description: "Navigate the world of powerboats, sailboats, and PWCs. Understand hull types, engine options, and find the right vessel for your water activities.",
      image: boatImage,
      slug: "boat",
    },
    {
      id: "auto",
      vertical: "Auto",
      name: "Auto Buyers Guide",
      description: "Expert advice on cars, trucks, SUVs, and vans. Compare body styles, fuel efficiency, safety features, and make informed decisions.",
      image: autoImage,
      slug: "auto",
    },
    {
      id: "cycle",
      vertical: "Motorcycle",
      name: "Motorcycle Buyers Guide",
      description: "Explore street bikes, cruisers, sport bikes, and adventure motorcycles. Learn about engine types, riding styles, and safety gear.",
      image: cycleImage,
      slug: "cycle",
    },
    {
      id: "atv",
      vertical: "ATV",
      name: "ATV & UTV Buyers Guide",
      description: "Discover all-terrain vehicles and UTVs. Compare utility vs sport models, engine sizes, and find the perfect off-road companion.",
      image: "/atv-buyers-guide-new.jpg",
      slug: "atv",
    },
    {
      id: "snowmobile",
      vertical: "Snowmobile",
      name: "Snowmobile Buyers Guide",
      description: "Navigate trail, mountain, and touring sleds. Understand engine types, track options, and find the right snowmobile for your terrain.",
      image: snowmobileImage,
      slug: "snowmobile",
    },
  ];

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <HeroAdSection>
          <AdZone zoneKey="buyers-guide-top" className="w-full" />
        </HeroAdSection>

        <div 
          className="mx-auto pt-6 px-4 md:px-[10%]" 
          style={{ 
            maxWidth: '1800px', 
            background: 'hsl(var(--background))'
          }}
        >
          {/* What Are Buyers Guides Section */}
          <section className="py-6">
            <div>
              <div className="max-w-4xl mx-auto">
                <h2 className="text-3xl md:text-4xl font-bold mb-6 text-center" data-testid="what-are-guides-title">
                  What Are Buyers Guides?
                </h2>
                <div className="space-y-4 text-lg text-muted-foreground">
                  <p>
                    Our buyers guides are comprehensive resources designed to help you make informed decisions when purchasing a vehicle. Whether you're a first-time buyer or an experienced enthusiast, our guides provide the insights you need to find the perfect match for your lifestyle and budget.
                  </p>
                  <p>
                    Each guide covers everything from understanding different vehicle categories and comparing features to budgeting tips, financing options, and maintenance considerations. We break down complex decisions into clear, actionable steps so you can shop with confidence.
                  </p>
                  <p>
                    Written by industry experts and updated regularly, our buyers guides combine professional insights with real-world advice to help you navigate the entire buying journey—from initial research to final purchase.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Browse Guides by Vehicle Type */}
          <section className="py-6 md:py-6">
            <div>
              <div className="text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold mb-3" data-testid="browse-guides-title">
                  Browse Guides by Vehicle Type
                </h2>
                <p className="text-lg text-muted-foreground">
                  Select a vehicle category to explore our comprehensive buying guide
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {buyersGuides.map((guide) => (
                  <Card
                    key={guide.id}
                    className="hover-elevate active-elevate-2 cursor-pointer overflow-hidden group"
                    onClick={() => setLocation(`/${guide.slug}/buyers-guide`)}
                    data-testid={`guide-card-${guide.slug}`}
                  >
                    <CardContent className="p-0">
                      <div className="relative w-full overflow-hidden bg-muted/20 h-48">
                        <Image
                          src={guide.image}
                          alt={guide.name}
                          fill
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        />
                      </div>
                      <div className="p-6">
                        <h3 className="text-xl font-bold mb-3">{guide.name}</h3>
                        <p className="text-sm text-muted-foreground mb-4">
                          {guide.description}
                        </p>
                        <Button 
                          variant="default" 
                          className="w-full"
                          data-testid={`button-guide-${guide.slug}`}
                        >
                          Read Guide
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>

          {/* Why Use Our Buyers Guides Section */}
          <section className="py-6 md:py-6 bg-muted/30">
            <div>
              <div className="text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold mb-3">
                  Why Use Our Buyers Guides?
                </h2>
                <p className="text-lg text-muted-foreground">
                  Make smarter decisions with expert resources
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Comprehensive Research</h3>
                  <p className="text-sm text-muted-foreground">
                    Everything you need to know in one place, from basics to advanced topics
                  </p>
                </div>

                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Unbiased Advice</h3>
                  <p className="text-sm text-muted-foreground">
                    Objective information to help you make the best choice for your needs
                  </p>
                </div>

                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <TrendingUp className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Updated Regularly</h3>
                  <p className="text-sm text-muted-foreground">
                    Current market trends, pricing data, and industry insights
                  </p>
                </div>

                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Award className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Expert Written</h3>
                  <p className="text-sm text-muted-foreground">
                    Created by industry professionals with years of experience
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom CTA */}
          <section className="py-6">
            <div>
              <Card className="max-w-4xl mx-auto bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
                <CardContent className="p-8 md:p-12 text-center">
                  <h2 className="text-2xl md:text-3xl font-bold mb-4">
                    Ready to Find Your Perfect Vehicle?
                  </h2>
                  <p className="text-lg text-muted-foreground mb-6">
                    Start your search with {vehicleCountDisplay} vehicles from trusted dealers nationwide
                  </p>
                  <Button 
                    size="lg" 
                    onClick={() => setLocation("/categories")}
                    data-testid="button-start-search"
                  >
                    Start Your Search
                  </Button>
                </CardContent>
              </Card>
            </div>
          </section>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
