"use client";

import Link from "next/link";
import { Star, MessageSquare, ThumbsUp, Users, ArrowRight, Shield } from "lucide-react";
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

interface ReviewCategory {
  id: string;
  vertical: string;
  name: string;
  description: string;
  image: string;
  slug: string;
}

export default function ReviewsPage() {
  const reviewCategories: ReviewCategory[] = [
    {
      id: "rv",
      vertical: "RV",
      name: "RV Reviews",
      description: "Read owner experiences with motorhomes, travel trailers, and fifth wheels. Get honest insights on reliability, features, and value.",
      image: rvImage,
      slug: "rv",
    },
    {
      id: "boat",
      vertical: "Boat",
      name: "Boat Reviews",
      description: "Discover what owners say about powerboats, sailboats, and personal watercraft. Learn about performance, maintenance, and overall satisfaction.",
      image: boatImage,
      slug: "boat",
    },
    {
      id: "auto",
      vertical: "Auto",
      name: "Auto Reviews",
      description: "Explore reviews for cars, trucks, and SUVs from real owners. Compare reliability ratings, fuel economy, and ownership costs.",
      image: autoImage,
      slug: "auto",
    },
    {
      id: "cycle",
      vertical: "Motorcycle",
      name: "Motorcycle Reviews",
      description: "Hear from riders about sport bikes, cruisers, and touring motorcycles. Understand real-world performance and rider comfort.",
      image: cycleImage,
      slug: "cycle",
    },
    {
      id: "atv",
      vertical: "ATV",
      name: "ATV & UTV Reviews",
      description: "Read experiences from off-road enthusiasts about ATVs and side-by-sides. Find out which models handle the trails best.",
      image: atvImage,
      slug: "atv",
    },
    {
      id: "snowmobile",
      vertical: "Snowmobile",
      name: "Snowmobile Reviews",
      description: "Get insights from winter riders about trail, mountain, and touring sleds. Learn about cold-weather reliability and performance.",
      image: snowmobileImage,
      slug: "snowmobile",
    },
  ];

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="reviews"
          fallbackTitle="Reviews & Ratings"
          fallbackSubtitle="Real experiences from real owners to help you make informed decisions."
          fallbackBadgeText="Trusted Reviews"
        />

        <div className="mx-auto pt-6" style={{ maxWidth: '1800px', background: 'hsl(var(--background))' }}>
          <section className="py-6">
            <div className="px-4 md:px-[10%]">
              <div className="max-w-4xl mx-auto text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold mb-6" data-testid="reviews-title">
                  Browse Reviews by Category
                </h2>
                <p className="text-lg text-muted-foreground">
                  Our community of owners shares honest feedback about their vehicles. From initial impressions to long-term ownership experiences, 
                  find the insights you need to choose the right vehicle.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                {reviewCategories.map((category) => (
                  <Link key={category.id} href={`/${category.slug}/reviews`}>
                    <Card className="group cursor-pointer hover-elevate h-full overflow-visible" data-testid={`card-reviews-${category.id}`}>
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
                          Read {category.vertical} Reviews
                          <ArrowRight className="w-4 h-4 ml-1" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>

              <section className="py-12 border-t">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-center">
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <Star className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Star Ratings</h3>
                    <p className="text-muted-foreground text-sm">
                      Quick overview scores for every vehicle
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <MessageSquare className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Detailed Reviews</h3>
                    <p className="text-muted-foreground text-sm">
                      In-depth owner experiences and opinions
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <ThumbsUp className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Pros & Cons</h3>
                    <p className="text-muted-foreground text-sm">
                      Clear breakdowns of what owners love and don't
                    </p>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <Shield className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Verified Owners</h3>
                    <p className="text-muted-foreground text-sm">
                      Authentic reviews from real vehicle owners
                    </p>
                  </div>
                </div>
              </section>

              <section className="py-12 border-t">
                <div className="max-w-3xl mx-auto text-center">
                  <h3 className="text-2xl font-bold mb-4">Share Your Experience</h3>
                  <p className="text-muted-foreground mb-6">
                    Own a vehicle? Help other buyers by sharing your honest review. 
                    Your experience could help someone find their perfect match.
                  </p>
                  <Link href="/account">
                    <Button data-testid="button-write-review">
                      Write a Review
                    </Button>
                  </Link>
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
