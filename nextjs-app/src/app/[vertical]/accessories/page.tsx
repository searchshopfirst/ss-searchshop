"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, ExternalLink, ChevronLeft, Star, Tag } from "lucide-react";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { getAccessoriesConfig, type AccessorySubCategory } from "@/lib/config/accessories";
import { Caravan, Ship, Car, Bike, Truck, Snowflake } from "lucide-react";

interface Product {
  id: string;
  name: string;
  description: string | null;
  brand: string | null;
  price: number;
  salePrice: number | null;
  image: string | null;
  images: string[] | null;
  accessoryCategory: string | null;
  externalUrl: string | null;
  isFeatured: boolean;
}

const verticalIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  rv: Caravan,
  boat: Ship,
  auto: Car,
  cycle: Bike,
  atv: Truck,
  snowmobile: Snowflake,
};

export default function VerticalAccessoriesPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const vertical = params.vertical as string;
  const config = getAccessoriesConfig(vertical);
  
  const categoryFromUrl = searchParams.get("category");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(categoryFromUrl);

  useEffect(() => {
    setSelectedCategory(categoryFromUrl);
  }, [categoryFromUrl]);

  const { data: productsData, isLoading } = useQuery({
    queryKey: ["/api/products", vertical, selectedCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("vertical", vertical);
      params.set("limit", "100");
      if (selectedCategory) {
        params.set("accessoryCategory", selectedCategory);
      }
      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch products");
      return res.json();
    },
  });

  useEffect(() => {
    if (!config) {
      router.replace("/accessories");
    }
  }, [config, router]);

  if (!config) {
    return null;
  }

  const products: Product[] = productsData?.products || [];
  const selectedSubCategory = config.subCategories.find(sc => sc.id === selectedCategory);

  const handleCategoryClick = (categoryId: string) => {
    if (selectedCategory === categoryId) {
      setSelectedCategory(null);
      router.push(`/${vertical}/accessories`, { scroll: false });
    } else {
      setSelectedCategory(categoryId);
      router.push(`/${vertical}/accessories?category=${categoryId}`, { scroll: false });
    }
  };

  const handleProductClick = async (product: Product) => {
    try {
      await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
    } catch (e) {}

    router.push(`/products/${product.id}`);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(price);
  };

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <HeroAdSection>
          <AdZone zoneKey="accessories-top" className="w-full" />
        </HeroAdSection>

        <div className="sticky top-16 z-40 bg-background/95 backdrop-blur-sm border-b shadow-sm">
          <div className="mx-auto px-4 md:px-[10%] py-4" style={{ maxWidth: "1800px" }}>
            <div className="flex items-center gap-2 mb-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/accessories")}
                className="text-muted-foreground hover:text-foreground"
                data-testid="button-back-to-accessories"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                All Accessories
              </Button>
              {selectedCategory && (
                <span className="text-muted-foreground">/</span>
              )}
              {selectedCategory && selectedSubCategory && (
                <span className="font-medium">{selectedSubCategory.name}</span>
              )}
            </div>
            
            <div className="flex flex-wrap gap-2">
              {config.subCategories.map((subCat) => (
                <Button
                  key={subCat.id}
                  variant={selectedCategory === subCat.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleCategoryClick(subCat.id)}
                  className="rounded-full"
                  data-testid={`category-pill-${subCat.id}`}
                >
                  <subCat.icon className="w-4 h-4 mr-1.5" />
                  {subCat.name}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="mx-auto px-4 md:px-[10%] py-8" style={{ maxWidth: "1800px" }}>
          {selectedSubCategory && (
            <div className="mb-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <selectedSubCategory.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">{selectedSubCategory.name}</h2>
                  <p className="text-sm text-muted-foreground">{selectedSubCategory.description}</p>
                </div>
              </div>
            </div>
          )}

          {!selectedCategory && (
            <div className="mb-6">
              <h2 className="text-xl font-bold mb-2">All {config.verticalName} Accessories</h2>
              <p className="text-muted-foreground">
                {products.length} products available. Select a category to filter.
              </p>
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <Skeleton className="aspect-square w-full" />
                  <CardContent className="p-3">
                    <Skeleton className="h-4 w-3/4 mb-2" />
                    <Skeleton className="h-3 w-1/2 mb-2" />
                    <Skeleton className="h-5 w-1/3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {products.map((product) => (
                <Card
                  key={product.id}
                  className="hover-elevate cursor-pointer group overflow-hidden"
                  onClick={() => handleProductClick(product)}
                  data-testid={`product-card-${product.id}`}
                >
                  <div className="relative aspect-square bg-white overflow-hidden">
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ShoppingBag className="w-12 h-12 text-muted-foreground/30" />
                      </div>
                    )}
                    {product.isFeatured && (
                      <Badge className="absolute top-2 left-2 bg-amber-500 text-white">
                        <Star className="w-3 h-3 mr-1" />
                        Featured
                      </Badge>
                    )}
                    {product.salePrice && product.salePrice < product.price && (
                      <Badge className="absolute top-2 right-2 bg-red-500 text-white">
                        <Tag className="w-3 h-3 mr-1" />
                        Sale
                      </Badge>
                    )}
                  </div>
                  <CardContent className="p-3">
                    {product.brand && (
                      <p className="text-xs text-muted-foreground mb-1">{product.brand}</p>
                    )}
                    <h3 className="font-medium text-sm line-clamp-2">{product.name}</h3>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <ShoppingBag className="w-16 h-16 mx-auto text-muted-foreground/30 mb-4" />
              <h3 className="text-lg font-medium mb-2">No Products Found</h3>
              <p className="text-muted-foreground mb-6">
                {selectedCategory 
                  ? `No products available in this category yet.`
                  : `No ${config.verticalName.toLowerCase()} accessories available yet.`
                }
              </p>
              {selectedCategory && (
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setSelectedCategory(null);
                    router.push(`/${vertical}/accessories`, { scroll: false });
                  }}
                >
                  View All Categories
                </Button>
              )}
            </div>
          )}

          <section className="py-12 mt-8 border-t">
            <div className="text-center max-w-3xl mx-auto">
              <h2 className="text-2xl md:text-3xl font-bold mb-4">
                Top {config.verticalName} Accessory Brands
              </h2>
              <p className="text-muted-foreground mb-8">
                Shop from industry-leading manufacturers trusted by {config.verticalName.toLowerCase()} enthusiasts
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {getBrandsForVertical(vertical).map((brand) => (
                  <div
                    key={brand}
                    className="px-5 py-2.5 bg-muted/50 rounded-lg border hover-elevate cursor-pointer"
                  >
                    <span className="font-medium text-muted-foreground">{brand}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="py-8">
            <Card className="bg-primary text-primary-foreground">
              <CardContent className="p-8 text-center">
                <h2 className="text-2xl md:text-3xl font-bold mb-4">
                  Need Help Finding the Right Accessories?
                </h2>
                <p className="text-primary-foreground/80 mb-6 max-w-2xl mx-auto">
                  Our Scout guides can help you choose the perfect accessories for your {config.verticalName.toLowerCase()}.
                  Get expert recommendations based on your specific needs.
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => router.push(`/${vertical}/buyers-guide`)}
                    data-testid="button-buyers-guide"
                  >
                    Read {config.verticalName} Buyers Guide
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="bg-transparent border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10"
                    onClick={() => router.push(`/${vertical}/search`)}
                    data-testid="button-search-vehicles"
                  >
                    Browse {config.verticalPlural}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}

function getBrandsForVertical(vertical: string): string[] {
  const brandsByVertical: Record<string, string[]> = {
    rv: ["Dometic", "Lippert", "Camco", "Thetford", "Progressive Industries", "Blue Ox"],
    boat: ["Garmin", "Lowrance", "Mercury", "Minn Kota", "Attwood", "Taylor Made"],
    auto: ["WeatherTech", "Thule", "Yakima", "NOCO", "Chemical Guys", "K&N"],
    cycle: ["Shoei", "Alpinestars", "Givi", "Akrapovic", "SW-Motech", "Sena"],
    atv: ["Warn", "SuperATV", "Kolpin", "Tusk", "Maxxis", "ITP"],
    snowmobile: ["509", "Klim", "FXR", "Ski-Doo", "Polaris", "Arctic Cat"],
  };
  return brandsByVertical[vertical] || [];
}
