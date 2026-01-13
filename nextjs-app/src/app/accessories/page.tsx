"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, ArrowRight, Star, TrendingUp, Shield, Truck, ChevronLeft, ChevronRight, ExternalLink, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { getAllAccessoriesConfigs } from "@/lib/config/accessories";
import { Caravan, Ship, Car, Bike, Truck as TruckIcon, Snowflake } from "lucide-react";
import { useRef, useEffect, useState } from "react";

interface FeaturedProduct {
  id: string;
  name: string;
  brand: string | null;
  price: string;
  salePrice: string | null;
  externalUrl: string;
  images: string[] | null;
}

function FeaturedAccessoriesCarousel() {
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const { data, isLoading } = useQuery<{ products: FeaturedProduct[] }>({
    queryKey: ["/api/products/accessory-home-featured"],
  });

  const products = data?.products || [];

  const checkScrollButtons = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const initializeScrollState = () => {
      requestAnimationFrame(() => {
        checkScrollButtons();
      });
    };

    initializeScrollState();
    container.addEventListener("scroll", checkScrollButtons);
    window.addEventListener("resize", checkScrollButtons);
    
    return () => {
      container.removeEventListener("scroll", checkScrollButtons);
      window.removeEventListener("resize", checkScrollButtons);
    };
  }, [products]);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 280;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  if (isLoading) {
    return (
      <section className="py-6 bg-section">
        <div className="px-4 md:px-[10%]">
          <div className="flex flex-col gap-1 mb-4">
            <h2 className="text-2xl font-bold">Top Accessories</h2>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Shield className="h-3.5 w-3.5 text-green-600" />
              <span>Trusted manufacturers, quality guaranteed</span>
            </div>
          </div>
          <div className="flex gap-4 overflow-hidden">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-[160px] md:w-[200px] h-[280px] md:h-[320px] bg-muted rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (products.length === 0) {
    return null;
  }

  return (
    <section className="py-6 bg-section">
      <div className="px-4 md:px-[10%]">
        <div className="flex flex-col gap-1 mb-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold" data-testid="featured-accessories-title">
              Top Accessories
            </h2>
            {products.length > 4 && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("left")}
                  disabled={!canScrollLeft}
                  className="rounded-full"
                  data-testid="button-carousel-prev"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => scroll("right")}
                  disabled={!canScrollRight}
                  className="rounded-full"
                  data-testid="button-carousel-next"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Shield className="h-3.5 w-3.5 text-green-600" />
            <span>Trusted manufacturers, quality guaranteed</span>
          </div>
        </div>

        <div
          ref={scrollContainerRef}
          className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 -mx-1 px-1"
          onScroll={checkScrollButtons}
          style={{ scrollSnapType: "x mandatory" }}
        >
          {products.map((product) => {
            const imageUrl = product.images?.[0];
            return (
              <Card
                key={product.id}
                className="flex-shrink-0 w-[160px] md:w-[200px] h-[280px] md:h-[320px] overflow-hidden hover-elevate cursor-pointer flex flex-col"
                style={{ scrollSnapAlign: "start" }}
                onClick={() => router.push(`/products/${product.id}`)}
                data-testid={`featured-product-card-${product.id}`}
              >
                <div className="relative h-[120px] md:h-[140px] bg-white flex-shrink-0">
                  <span className="absolute top-1 left-1 z-10 text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-white font-medium">
                    Top Pick
                  </span>
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={product.name}
                      className="w-full h-full object-contain p-2"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
                    </div>
                  )}
                </div>
                <CardContent className="p-3 flex flex-col flex-1">
                  {product.brand && (
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1 truncate">
                      {product.brand}
                    </p>
                  )}
                  <h4 className="font-medium text-sm line-clamp-2 mb-2 flex-1" title={product.name}>
                    {product.name}
                  </h4>
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-sm text-muted-foreground">View Details</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

      </div>
    </section>
  );
}

const verticalIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  rv: Caravan,
  boat: Ship,
  auto: Car,
  cycle: Bike,
  atv: TruckIcon,
  snowmobile: Snowflake,
};

const verticalImages: Record<string, string> = {
  rv: "/rv-buyers-guide-hero.png",
  boat: "/boat-buyers-guide-card.jpg",
  auto: "/auto-buyers-guide-card.jpg",
  cycle: "/motorcycle-buyers-guide-card.jpg",
  atv: "/atv-buyers-guide-new.jpg",
  snowmobile: "/snowmobile-buyers-guide-card.jpg",
};

export default function AccessoriesPage() {
  const router = useRouter();
  const accessoriesConfigs = getAllAccessoriesConfigs();

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <HeroAdSection>
          <AdZone zoneKey="accessories-top" className="w-full" />
        </HeroAdSection>

        <div 
          className="mx-auto" 
          style={{ 
            maxWidth: '1800px', 
            background: 'hsl(var(--background))'
          }}
        >
          {/* Shop by Vehicle Type */}
          <section className="py-6 md:py-8">
            <div className="px-4 md:px-[10%]">
              <div className="text-center mb-12">
                <h2 className="text-3xl md:text-4xl font-bold mb-3" data-testid="shop-by-vehicle-title">
                  Shop Accessories by Vehicle Type
                </h2>
                <p className="text-lg text-muted-foreground">
                  Select your vehicle to explore curated accessory categories
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {accessoriesConfigs.map((config) => {
                  const VerticalIcon = verticalIcons[config.verticalId];
                  const image = verticalImages[config.verticalId];
                  
                  return (
                    <Card
                      key={config.verticalId}
                      className="group hover-elevate active-elevate-2 cursor-pointer overflow-visible border shadow-lg"
                      onClick={() => router.push(`/${config.verticalId}/accessories`)}
                      data-testid={`accessory-card-${config.verticalId}`}
                    >
                      <CardContent className="p-0 overflow-hidden rounded-lg">
                        <div className="relative h-48 overflow-hidden">
                          <Image
                            src={image}
                            alt={`${config.verticalName} Accessories`}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                          <div className="absolute bottom-4 left-4 right-4">
                            <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                              <ShoppingBag className="w-3 h-3 mr-1" />
                              {config.subCategories.length} Categories
                            </Badge>
                          </div>
                        </div>
                        <div className="p-6">
                          <div className="flex items-center gap-3 mb-3">
                            {VerticalIcon && <VerticalIcon className="w-6 h-6 text-primary" />}
                            <h3 className="text-xl font-bold">{config.verticalName} Accessories</h3>
                          </div>
                          <p className="text-sm text-muted-foreground mb-4">
                            {config.tagline}
                          </p>
                          <div className="flex flex-wrap gap-2 mb-4">
                            {config.subCategories.slice(0, 3).map((sub) => (
                              <Badge key={sub.id} variant="secondary" className="text-xs">
                                {sub.name}
                              </Badge>
                            ))}
                            {config.subCategories.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{config.subCategories.length - 3} more
                              </Badge>
                            )}
                          </div>
                          <Button 
                            variant="default" 
                            className="w-full"
                            data-testid={`button-shop-${config.verticalId}`}
                          >
                            Shop {config.verticalName} Accessories
                            <ArrowRight className="w-4 h-4 ml-2" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Why Shop Scout Accessory Picks Section */}
          <section className="py-8 bg-muted/30">
            <div className="px-4 md:px-[10%]">
              <div className="max-w-4xl mx-auto">
                <h2 className="text-3xl md:text-4xl font-bold mb-6 text-center" data-testid="what-we-offer-title">
                  Why Shop Scout Accessory Picks?
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Star className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Top-Rated Brands</h3>
                    <p className="text-sm text-muted-foreground">
                      Curated selections from industry-leading manufacturers
                    </p>
                  </div>
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <TrendingUp className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Best Sellers</h3>
                    <p className="text-sm text-muted-foreground">
                      Popular products loved by enthusiasts like you
                    </p>
                  </div>
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Shield className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Quality Assured</h3>
                    <p className="text-sm text-muted-foreground">
                      Trusted products from verified sellers
                    </p>
                  </div>
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Truck className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Easy Shopping</h3>
                    <p className="text-sm text-muted-foreground">
                      Direct links to trusted retailers
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Featured Accessories Carousel */}
          <FeaturedAccessoriesCarousel />

          {/* Featured Brands Teaser */}
          <section className="py-8 md:py-12 bg-muted/30">
            <div className="px-4 md:px-[10%]">
              <div className="text-center max-w-3xl mx-auto">
                <h2 className="text-3xl md:text-4xl font-bold mb-4">
                  Trusted Brand Partners
                </h2>
                <p className="text-lg text-muted-foreground mb-8">
                  We partner with industry-leading manufacturers to bring you quality accessories 
                  that enhance your vehicle and your adventures.
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  {["Dometic", "Garmin", "Thule", "Yakima", "WeatherTech", "NOCO"].map((brand) => (
                    <div 
                      key={brand}
                      className="px-6 py-3 bg-background rounded-lg border shadow-sm"
                    >
                      <span className="font-semibold text-muted-foreground">{brand}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
