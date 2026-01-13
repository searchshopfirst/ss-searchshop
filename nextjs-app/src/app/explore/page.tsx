"use client";

import Link from "next/link";
import { Sparkles, Map, Search, Layers, ArrowRight } from "lucide-react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import DynamicMainHero from "@/components/DynamicMainHero";

const rvImage = "/stock_images/class_a_motorhome_rv_462d9871.jpg";
const boatImage = "/stock_images/luxury_yacht_boat_on_54475551.jpg";
const cycleImage = "/stock_images/motorcycle_sport_bik_5b649ac6.jpg";
const atvImage = "/stock_images/atv_quad_bike_off-ro_20aea555.jpg";
const autoImage = "/stock_images/modern_suv_car_autom_38424f04.jpg";
const snowmobileImage = "/stock_images/snowmobile_winter_sn_efc87416.jpg";

interface ExploreCategory {
  id: string;
  vertical: string;
  name: string;
  description: string;
  image: string;
  slug: string;
}

export default function ExplorePage() {
  const exploreCategories: ExploreCategory[] = [
    {
      id: "rv",
      vertical: "RV",
      name: "Explore RVs",
      description: "Discover motorhomes, travel trailers, fifth wheels, camper vans, and more. Browse by type, manufacturer, or lifestyle to find your perfect home on wheels.",
      image: rvImage,
      slug: "rv",
    },
    {
      id: "boat",
      vertical: "Boat",
      name: "Explore Boats",
      description: "Dive into powerboats, sailboats, fishing boats, and personal watercraft. Find your next vessel for cruising, fishing, or water sports.",
      image: boatImage,
      slug: "boat",
    },
    {
      id: "auto",
      vertical: "Auto",
      name: "Explore Autos",
      description: "Browse cars, trucks, SUVs, and vans from every major manufacturer. Compare by body style, features, and fuel efficiency.",
      image: autoImage,
      slug: "auto",
    },
    {
      id: "cycle",
      vertical: "Motorcycle",
      name: "Explore Motorcycles",
      description: "From cruisers to sport bikes, touring to adventure motorcycles. Discover the ride that matches your style and destination.",
      image: cycleImage,
      slug: "cycle",
    },
    {
      id: "atv",
      vertical: "ATV",
      name: "Explore ATVs & UTVs",
      description: "Navigate all-terrain vehicles and side-by-sides. Whether for work, play, or both, find the right off-road machine.",
      image: atvImage,
      slug: "atv",
    },
    {
      id: "snowmobile",
      vertical: "Snowmobile",
      name: "Explore Snowmobiles",
      description: "Conquer winter trails with the latest sleds. Browse trail, mountain, and touring snowmobiles from top manufacturers.",
      image: snowmobileImage,
      slug: "snowmobile",
    },
  ];

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="explore"
          fallbackTitle="Explore All Vehicles"
          fallbackSubtitle="Browse thousands of vehicles across six categories. Find exactly what you're looking for."
          fallbackBadgeText="Discover Your Next Adventure"
        />

        <div className="mx-auto pt-6" style={{ maxWidth: '1800px', background: 'hsl(var(--background))' }}>
          <section className="py-6">
            <div className="px-4 md:px-[10%]">
              <div className="max-w-4xl mx-auto text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold mb-6" data-testid="explore-title">
                  What Would You Like to Explore?
                </h2>
                <p className="text-lg text-muted-foreground">
                  SearchShop brings together the largest selection of recreational and specialty vehicles in one place. 
                  Whether you're dreaming of open roads, open waters, or off-road trails, we've got you covered.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                {exploreCategories.map((category) => (
                  <Link key={category.id} href={`/${category.slug}/explore`}>
                    <Card className="group cursor-pointer hover-elevate h-full overflow-visible" data-testid={`card-explore-${category.id}`}>
                      <div className="aspect-[16/10] overflow-hidden relative rounded-t-lg">
                        <img
                          src={category.image}
                          alt={category.name}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                        <div className="absolute bottom-4 left-4 right-4">
                          <h3 className="text-xl font-bold text-white">{category.name}</h3>
                        </div>
                      </div>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-4">{category.description}</p>
                        <div className="flex items-center text-primary font-medium text-sm group-hover:translate-x-1 transition-transform">
                          Explore {category.vertical}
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
                      <Search className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Smart Search</h3>
                    <p className="text-muted-foreground">
                      Find vehicles with powerful filters by make, model, year, price, and location.
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <Layers className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Compare Options</h3>
                    <p className="text-muted-foreground">
                      Side-by-side comparisons help you evaluate features, specs, and pricing.
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <Map className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Find Nearby</h3>
                    <p className="text-muted-foreground">
                      Locate dealers and private sellers in your area with our map-based search.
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
