"use client";

import Link from "next/link";
import Image from "next/image";
import { Building2, MapPin, Star, Users, ArrowRight } from "lucide-react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";

const rvImage = "/dealer-images/rv-dealers.jpg";
const boatImage = "/dealer-images/boat-dealers.jpg";
const cycleImage = "/dealer-images/cycle-dealers.jpg";
const atvImage = "/dealer-images/atv-dealers.jpg";
const autoImage = "/dealer-images/auto-dealers.jpg";
const snowmobileImage = "/dealer-images/snowmobile-dealers.jpg";

interface DealerCategory {
  id: string;
  vertical: string;
  name: string;
  description: string;
  image: string;
  slug: string;
}

export default function DealersPage() {
  const dealerCategories: DealerCategory[] = [
    {
      id: "rv",
      vertical: "RV",
      name: "RV Dealers",
      description: "Find authorized RV dealerships near you. Browse motorhome, travel trailer, and camper van specialists with service centers and financing options.",
      image: rvImage,
      slug: "rv",
    },
    {
      id: "boat",
      vertical: "Boat",
      name: "Boat Dealers",
      description: "Locate marine dealerships and boat dealers. From powerboats to sailboats, find certified dealers with marina access and marine services.",
      image: boatImage,
      slug: "boat",
    },
    {
      id: "auto",
      vertical: "Auto",
      name: "Auto Dealers",
      description: "Discover car dealerships selling new and pre-owned vehicles. Compare inventory, read reviews, and find your next car, truck, or SUV.",
      image: autoImage,
      slug: "auto",
    },
    {
      id: "cycle",
      vertical: "Motorcycle",
      name: "Motorcycle Dealers",
      description: "Connect with motorcycle dealerships and powersports centers. Find authorized dealers for cruisers, sport bikes, and touring motorcycles.",
      image: cycleImage,
      slug: "cycle",
    },
    {
      id: "atv",
      vertical: "ATV",
      name: "ATV & UTV Dealers",
      description: "Find off-road vehicle dealers and powersports specialists. Browse ATVs, side-by-sides, and utility vehicles with parts and service.",
      image: atvImage,
      slug: "atv",
    },
    {
      id: "snowmobile",
      vertical: "Snowmobile",
      name: "Snowmobile Dealers",
      description: "Locate snowmobile dealerships and winter sports specialists. Find new sleds, certified pre-owned machines, and seasonal service.",
      image: snowmobileImage,
      slug: "snowmobile",
    },
  ];

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <HeroAdSection>
          <AdZone zoneKey="dealers-top-banner" className="w-full" />
        </HeroAdSection>

        <div className="mx-auto pt-6 px-4 md:px-[10%]" style={{ maxWidth: '1800px', background: 'hsl(var(--background))' }}>
          <section className="py-6">
            <div>
              <div className="max-w-4xl mx-auto text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold mb-6" data-testid="dealers-title">
                  What Type of Dealer Are You Looking For?
                </h2>
                <p className="text-lg text-muted-foreground">
                  SearchShop partners with thousands of trusted dealerships across the country. 
                  Select a category to find dealers specializing in the vehicles you're interested in.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                {dealerCategories.map((category) => (
                  <Link key={category.id} href={`/${category.slug}/dealers`}>
                    <Card className="group cursor-pointer hover-elevate h-full overflow-visible" data-testid={`card-dealers-${category.id}`}>
                      <div className="aspect-[16/10] overflow-hidden relative rounded-t-lg">
                        <Image
                          src={category.image}
                          alt={category.name}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                        <div className="absolute bottom-4 left-4 right-4">
                          <h3 className="text-xl font-bold text-white">{category.name}</h3>
                        </div>
                      </div>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-4">{category.description}</p>
                        <div className="flex items-center text-primary font-medium text-sm group-hover:translate-x-1 transition-transform">
                          Find {category.vertical} Dealers
                          <ArrowRight className="w-4 h-4 ml-1" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>

              <section className="py-12 border-t">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <MapPin className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Location-Based Search</h3>
                    <p className="text-muted-foreground">
                      Find dealerships near you with interactive maps and distance filters.
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <Star className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Verified Reviews</h3>
                    <p className="text-muted-foreground">
                      Read authentic customer reviews and ratings to find trusted dealers.
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <Users className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Direct Contact</h3>
                    <p className="text-muted-foreground">
                      Connect directly with dealers to schedule test drives and get quotes.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </section>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
