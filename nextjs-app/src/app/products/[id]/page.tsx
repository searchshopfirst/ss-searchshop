"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ChevronLeft,
  ExternalLink,
  Package,
  Tag,
  Star,
  Check,
  Truck,
  ShieldCheck,
  Users,
  Zap,
  Settings,
  Store,
  ThumbsUp,
  AlertCircle,
  TrendingUp,
  Sparkles,
  Factory,
  ChevronDown,
  Lightbulb,
} from "lucide-react";
import { useState, useRef } from "react";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { ScoutBadge, ScoutIcon } from "@/components/Scout/ScoutBadge";
import { ScoutTipsCard } from "@/components/Scout/ScoutInsightCard";
import { SCOUT_CONFIG } from "@/config/scout";
import { AmazonProductDetail } from "@/components/products/AmazonProductDetail";

interface BuyingOption {
  retailer: string;
  price: string;
  priceValue: number;
  rating: number;
  reviewCount: number;
  shipping: string;
  availability: string;
  pros: string[];
  cons: string[];
  isRecommended: boolean;
  recommendationReason?: string;
}

interface BuyingOptionsData {
  options: BuyingOption[];
  bestValuePick?: string;
  bestOverallPick?: string;
  buyingTips: string[];
  priceRange: {
    low: number;
    high: number;
    average: number;
  };
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  brand: string | null;
  sku: string | null;
  price: string;
  salePrice: string | null;
  externalUrl: string;
  affiliateUrl: string;
  images: string[] | null;
  categoryId: string | null;
  categoryName: string | null;
  isFeatured: boolean;
  isActive: boolean;
  clickCount: number;
  customerExperienceSummary: string | null;
  specifications: Record<string, string> | null;
  features: string[] | null;
  buyingOptions: BuyingOptionsData | null;
  buyingOptionsGeneratedAt: string | null;
  verticals: string[];
  isAmazon: boolean;
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageError, setImageError] = useState(false);
  const buyingSectionRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, error } = useQuery<{ product: Product }>({
    queryKey: ["/api/products", productId],
    queryFn: async () => {
      const res = await fetch(`/api/products/${productId}`);
      if (!res.ok) throw new Error("Product not found");
      return res.json();
    },
    enabled: !!productId,
  });

  const product = data?.product;

  const scrollToBuying = () => {
    buyingSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <Skeleton className="h-8 w-32 mb-6" />
        <div className="grid lg:grid-cols-3 gap-8">
          <Skeleton className="aspect-square rounded-lg" />
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/4" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
        <h1 className="text-2xl font-bold mb-2">Product Not Found</h1>
        <p className="text-muted-foreground mb-6">
          The product you're looking for doesn't exist or has been removed.
        </p>
        <Button onClick={() => router.back()}>
          <ChevronLeft className="h-4 w-4 mr-2" />
          Go Back
        </Button>
      </div>
    );
  }

  // Render Amazon-specific product page for Amazon products
  if (product.isAmazon) {
    return (
      <div className="min-h-screen bg-background">
        <HeroAdSection>
          <AdZone zoneKey="product-detail-top" className="w-full" />
        </HeroAdSection>
        <AmazonProductDetail product={product} onBack={() => router.back()} />
      </div>
    );
  }

  const images = product.images?.length ? product.images : [];
  const currentImage = images[selectedImageIndex] || null;
  const price = parseFloat(product.price);
  const salePrice = product.salePrice ? parseFloat(product.salePrice) : null;
  const discount = salePrice ? Math.round(((price - salePrice) / price) * 100) : 0;
  const buyingOptions = product.buyingOptions;

  const verticalLabels: Record<string, string> = {
    rv: "RVs & Motorhomes",
    boat: "Boats & Watercraft",
    auto: "Cars & Trucks",
    cycle: "Motorcycles",
    atv: "ATVs & UTVs",
    snowmobile: "Snowmobiles",
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top Banner Ad Zone */}
      <HeroAdSection>
        <AdZone zoneKey="product-detail-top" className="w-full" />
      </HeroAdSection>

      {/* Breadcrumb */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-3">
          <button
            onClick={() => router.back()}
            className="flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-go-back"
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back
          </button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Main Product Section - 3 Column Grid */}
        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          {/* Left Column - Image */}
          <div className="space-y-3">
            <div className="relative aspect-square max-w-[280px] mx-auto lg:max-w-none bg-white rounded-lg overflow-hidden">
              {currentImage && !imageError ? (
                <img
                  src={currentImage}
                  alt={product.name}
                  className="w-full h-full object-contain p-3"
                  data-testid="img-product-main"
                  onError={() => setImageError(true)}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6">
                  <Package className="h-16 w-16 text-muted-foreground/30" />
                  <p className="text-xs text-muted-foreground text-center">No image</p>
                </div>
              )}
              {salePrice && (
                <Badge variant="destructive" className="absolute top-3 left-3 text-xs">
                  {discount}% OFF
                </Badge>
              )}
              {product.isFeatured && (
                <Badge className="absolute top-3 right-3 bg-amber-500 hover:bg-amber-600 text-xs">
                  Top Pick
                </Badge>
              )}
            </div>

            {/* Thumbnail Gallery */}
            {images.length > 1 && !imageError && (
              <div className="flex gap-1.5 overflow-x-auto pb-1 justify-center lg:justify-start">
                {images.slice(0, 5).map((img, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setSelectedImageIndex(index);
                      setImageError(false);
                    }}
                    className={`flex-shrink-0 w-12 h-12 rounded border overflow-hidden bg-white ${
                      index === selectedImageIndex
                        ? "ring-2 ring-primary"
                        : "opacity-70 hover:opacity-100"
                    }`}
                    data-testid={`button-thumbnail-${index}`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} - ${index + 1}`}
                      className="w-full h-full object-contain p-0.5"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column - Product Info (takes 2 columns) */}
          <div className="lg:col-span-2 space-y-4">
            {/* Brand & Category */}
            <div className="flex flex-wrap items-center gap-2">
              {product.brand && (
                <Badge variant="secondary" className="text-xs">
                  {product.brand}
                </Badge>
              )}
              {product.categoryName && (
                <Badge variant="outline" className="text-xs">
                  <Tag className="h-3 w-3 mr-1" />
                  {product.categoryName}
                </Badge>
              )}
              {product.sku && (
                <span className="text-xs text-muted-foreground">SKU: {product.sku}</span>
              )}
            </div>

            {/* Title */}
            <h1 className="text-xl lg:text-2xl font-bold leading-tight" data-testid="text-product-name">
              {product.name}
            </h1>

            {/* Price + Where to Buy Button Row */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="p-3 bg-muted/50 rounded-lg">
                {price > 0 ? (
                  <div className="flex items-baseline gap-2">
                    {salePrice ? (
                      <>
                        <span className="text-2xl font-bold text-destructive" data-testid="text-sale-price">
                          ${salePrice.toFixed(2)}
                        </span>
                        <span className="text-sm text-muted-foreground line-through">${price.toFixed(2)}</span>
                      </>
                    ) : (
                      <span className="text-2xl font-bold" data-testid="text-price">
                        ${price.toFixed(2)}
                      </span>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Prominent Scout Shopping Guide Button */}
              <Button
                size="lg"
                onClick={scrollToBuying}
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg border-0"
                data-testid="button-where-to-buy-cta"
              >
                <Sparkles className="h-5 w-5 mr-2" />
                {SCOUT_CONFIG.headings.shoppingGuide}
                <ChevronDown className="h-4 w-4 ml-2" />
              </Button>
            </div>

            {/* Description - Compact */}
            {product.description && (
              <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3" data-testid="text-description">
                {product.description}
              </p>
            )}

            {/* Key Features - Compact Inline */}
            {product.features && product.features.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-medium">Key Features</span>
                </div>
                <div className="flex flex-wrap gap-2" data-testid="list-features">
                  {product.features.slice(0, 5).map((feature, index) => (
                    <Badge key={index} variant="outline" className="text-xs font-normal">
                      <Check className="h-3 w-3 mr-1 text-green-600" />
                      {feature}
                    </Badge>
                  ))}
                  {product.features.length > 5 && (
                    <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                      +{product.features.length - 5} more
                    </Badge>
                  )}
                </div>
              </div>
            )}

            {/* Specifications - Compact Grid */}
            {product.specifications && Object.keys(product.specifications).length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-slate-500" />
                  <span className="text-sm font-medium">Specifications</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2" data-testid="list-specifications">
                  {Object.entries(product.specifications).slice(0, 6).map(([key, value]) => (
                    <div key={key} className="p-2 bg-muted/30 rounded text-xs">
                      <span className="text-muted-foreground block">{key}</span>
                      <span className="font-medium">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Compatible With + Trust Badge Row */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {product.verticals.length > 0 && product.verticals.slice(0, 2).map((v) => (
                <Badge key={v} variant="outline" className="text-xs">
                  <Check className="h-3 w-3 mr-1" />
                  {verticalLabels[v] || v}
                </Badge>
              ))}
              <div className="flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
                <ShieldCheck className="h-4 w-4" />
                <span>Quality Guaranteed</span>
              </div>
            </div>
          </div>
        </div>

        {/* Where to Buy Section */}
        <div ref={buyingSectionRef} className="scroll-mt-4">
          <Tabs defaultValue="buy" className="w-full">
            <TabsList className="grid w-full grid-cols-2 lg:w-auto lg:inline-flex mb-4">
              <TabsTrigger value="buy" className="gap-2" data-testid="tab-where-to-buy">
                <Sparkles className="h-4 w-4" />
                {SCOUT_CONFIG.headings.shoppingGuide}
              </TabsTrigger>
              <TabsTrigger value="manufacturer" className="gap-2" data-testid="tab-manufacturer">
                <Factory className="h-4 w-4" />
                Manufacturer
              </TabsTrigger>
            </TabsList>

            {/* Where to Buy Tab */}
            <TabsContent value="buy" className="mt-4">
              <div className="space-y-4">
                {buyingOptions?.options && buyingOptions.options.length > 0 ? (
                  <div className="space-y-5">
                    {/* Price Range Summary with Scout Branding */}
                    {buyingOptions.priceRange && (
                      <div className="flex flex-wrap items-center gap-4 p-3 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 rounded-lg text-sm border border-amber-200 dark:border-amber-800">
                        <div className="flex items-center gap-2">
                          <ScoutIcon size="sm" />
                          <span className="font-medium">{SCOUT_CONFIG.headings.shoppingGuide}</span>
                        </div>
                        <Separator orientation="vertical" className="h-4" />
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">Price Range:</span>
                          <span className="font-semibold">
                            ${buyingOptions.priceRange.low.toFixed(2)} - ${buyingOptions.priceRange.high.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Buying Options Grid */}
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="list-buying-options">
                      {buyingOptions.options.map((option, index) => (
                        <Card 
                          key={index} 
                          className={`overflow-hidden transition-shadow hover:shadow-md ${
                            option.isRecommended ? 'ring-2 ring-primary' : ''
                          }`}
                          data-testid={`card-retailer-${index}`}
                        >
                          <CardContent className="p-4 space-y-3">
                            {/* Retailer Header */}
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="font-semibold">{option.retailer}</h3>
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                  <span>{option.rating.toFixed(1)}</span>
                                  <span>({option.reviewCount.toLocaleString()})</span>
                                </div>
                              </div>
                              {option.isRecommended && (
                                <ScoutBadge 
                                  variant={
                                    buyingOptions.bestValuePick === option.retailer ? 'bestValue' : 
                                    buyingOptions.bestOverallPick === option.retailer ? 'bestOverall' : 'topPick'
                                  }
                                  size="sm"
                                />
                              )}
                            </div>

                            {/* Price */}
                            <div className="text-xl font-bold text-primary" data-testid={`text-retailer-price-${index}`}>
                              {option.price}
                            </div>

                            {/* Shipping & Availability */}
                            <div className="space-y-1 text-xs">
                              <div className="flex items-center gap-2">
                                <Truck className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                                <span>{option.shipping}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Check className={`h-3.5 w-3.5 flex-shrink-0 ${
                                  option.availability.toLowerCase().includes('in stock') 
                                    ? 'text-green-600' 
                                    : 'text-amber-500'
                                }`} />
                                <span>{option.availability}</span>
                              </div>
                            </div>

                            {/* Pros & Cons */}
                            <div className="space-y-1 text-xs border-t pt-2">
                              {option.pros.slice(0, 2).map((pro, i) => (
                                <div key={i} className="flex items-start gap-1.5 text-green-700 dark:text-green-400">
                                  <Check className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                  <span>{pro}</span>
                                </div>
                              ))}
                              {option.cons.slice(0, 1).map((con, i) => (
                                <div key={i} className="flex items-start gap-1.5 text-muted-foreground">
                                  <AlertCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                  <span>{con}</span>
                                </div>
                              ))}
                            </div>

                            {/* Shop Button */}
                            <Button 
                              variant="outline" 
                              size="sm"
                              className="w-full"
                              onClick={() => {
                                window.open(
                                  `https://www.google.com/search?q=${encodeURIComponent(product.name + ' ' + option.retailer)}`,
                                  "_blank",
                                  "noopener,noreferrer"
                                );
                              }}
                              data-testid={`button-shop-${index}`}
                            >
                              <Store className="h-3.5 w-3.5 mr-1.5" />
                              Shop at {option.retailer}
                              <ExternalLink className="h-3 w-3 ml-1.5" />
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    {/* Scout's Buying Tips */}
                    {buyingOptions.buyingTips && buyingOptions.buyingTips.length > 0 && (
                      <ScoutTipsCard tips={buyingOptions.buyingTips} />
                    )}

                    <div className="text-center">
                      <p className="text-xs text-muted-foreground">
                        Prices and availability are estimates. Verify on retailer's website before purchasing.
                      </p>
                    </div>
                  </div>
                ) : (
                  <Card className="bg-muted/30">
                    <CardContent className="p-6 text-center">
                      <Store className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Shopping recommendations not yet available. Visit the manufacturer's website for options.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>

            {/* Manufacturer Info Tab */}
            <TabsContent value="manufacturer" className="mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Factory className="h-5 w-5" />
                    Manufacturer Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {product.brand && (
                    <div>
                      <span className="text-sm text-muted-foreground">Brand:</span>
                      <span className="ml-2 font-medium">{product.brand}</span>
                    </div>
                  )}

                  {product.externalUrl && (
                    <Button
                      variant="outline"
                      onClick={() => window.open(product.externalUrl, "_blank", "noopener,noreferrer")}
                      data-testid="button-manufacturer-link"
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Visit Manufacturer Website
                    </Button>
                  )}

                  <Separator />

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
                      <ShieldCheck className="h-4 w-4 text-green-600 flex-shrink-0" />
                      <span>Quality Guaranteed</span>
                    </div>
                    <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
                      <Check className="h-4 w-4 text-green-600 flex-shrink-0" />
                      <span>Verified Seller</span>
                    </div>
                    <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
                      <Users className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>Customer Support</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
