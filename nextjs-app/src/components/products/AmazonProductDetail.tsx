"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  ChevronLeft,
  ExternalLink,
  Package,
  Tag,
  Star,
  Check,
  Truck,
  ShieldCheck,
  Zap,
  Settings,
  ShoppingCart,
  Gift,
  CreditCard,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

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
  verticals: string[];
  isAmazon: boolean;
}

interface AmazonProductDetailProps {
  product: Product;
  onBack: () => void;
}

export function AmazonProductDetail({ product, onBack }: AmazonProductDetailProps) {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [imageError, setImageError] = useState(false);

  const images = product.images?.length ? product.images : [];
  const currentImage = images[selectedImageIndex] || null;
  const price = parseFloat(product.price);
  const salePrice = product.salePrice ? parseFloat(product.salePrice) : null;
  const discount = salePrice ? Math.round(((price - salePrice) / price) * 100) : 0;

  const verticalLabels: Record<string, string> = {
    rv: "RVs & Motorhomes",
    boat: "Boats & Watercraft",
    auto: "Cars & Trucks",
    cycle: "Motorcycles",
    atv: "ATVs & UTVs",
    snowmobile: "Snowmobiles",
  };

  const handleBuyOnAmazon = () => {
    window.open(product.affiliateUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Breadcrumb */}
      <button
        onClick={onBack}
        className="flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
        data-testid="button-go-back"
      >
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back
      </button>

      {/* Main Product Section - 2 Column Grid */}
      <div className="grid lg:grid-cols-2 gap-8 mb-8">
        {/* Left Column - Image */}
        <div className="space-y-4">
          <div className="relative aspect-square bg-white rounded-xl overflow-hidden border">
            {currentImage && !imageError ? (
              <img
                src={currentImage}
                alt={product.name}
                className="w-full h-full object-contain p-6"
                data-testid="img-product-main"
                onError={() => setImageError(true)}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6">
                <Package className="h-20 w-20 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground text-center">No image available</p>
              </div>
            )}
            {salePrice && (
              <Badge variant="destructive" className="absolute top-4 left-4 text-sm px-3 py-1">
                {discount}% OFF
              </Badge>
            )}
            {product.isFeatured && (
              <Badge className="absolute top-4 right-4 bg-amber-500 hover:bg-amber-600 text-sm px-3 py-1">
                <Sparkles className="h-3 w-3 mr-1" />
                Top Pick
              </Badge>
            )}
          </div>

          {/* Thumbnail Gallery */}
          {images.length > 1 && !imageError && (
            <div className="flex gap-2 overflow-x-auto pb-2 justify-center">
              {images.slice(0, 6).map((img, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setSelectedImageIndex(index);
                    setImageError(false);
                  }}
                  className={`flex-shrink-0 w-16 h-16 rounded-lg border-2 overflow-hidden bg-white ${
                    index === selectedImageIndex
                      ? "ring-2 ring-primary border-primary"
                      : "border-gray-200 opacity-70 hover:opacity-100"
                  }`}
                  data-testid={`button-thumbnail-${index}`}
                >
                  <img
                    src={img}
                    alt={`${product.name} - ${index + 1}`}
                    className="w-full h-full object-contain p-1"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column - Product Info */}
        <div className="space-y-5">
          {/* Brand & Category */}
          <div className="flex flex-wrap items-center gap-2">
            {product.brand && (
              <Badge variant="secondary" className="text-sm">
                {product.brand}
              </Badge>
            )}
            {product.categoryName && (
              <Badge variant="outline" className="text-sm">
                <Tag className="h-3 w-3 mr-1" />
                {product.categoryName}
              </Badge>
            )}
          </div>

          {/* Title */}
          <h1 className="text-2xl lg:text-3xl font-bold leading-tight" data-testid="text-product-name">
            {product.name}
          </h1>

          {/* Amazon Badge */}
          <div className="flex items-center gap-2">
            <Badge className="bg-[#FF9900] hover:bg-[#FF9900]/90 text-black text-sm px-3 py-1">
              <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
              Available on Amazon
            </Badge>
          </div>

          {/* Price Section */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 rounded-xl p-5 border border-amber-200 dark:border-amber-800">
            {price > 0 ? (
              <div className="space-y-2">
                {salePrice ? (
                  <div className="flex items-baseline gap-3">
                    <span className="text-3xl font-bold text-red-600" data-testid="text-sale-price">
                      ${salePrice.toFixed(2)}
                    </span>
                    <span className="text-lg text-muted-foreground line-through">${price.toFixed(2)}</span>
                    <Badge variant="destructive" className="text-xs">Save ${(price - salePrice).toFixed(2)}</Badge>
                  </div>
                ) : (
                  <span className="text-3xl font-bold" data-testid="text-price">
                    ${price.toFixed(2)}
                  </span>
                )}
                <p className="text-sm text-muted-foreground">Price may vary. Check Amazon for current pricing.</p>
              </div>
            ) : (
              <p className="text-lg text-muted-foreground">See price on Amazon</p>
            )}
          </div>

          {/* Buy Now CTA */}
          <Button
            onClick={handleBuyOnAmazon}
            className="bg-[#FF9900] hover:bg-[#E88B00] text-black font-semibold"
            data-testid="button-buy-amazon"
          >
            <ShoppingCart className="h-4 w-4 mr-2" />
            Click to Buy
            <ExternalLink className="h-3.5 w-3.5 ml-2" />
          </Button>

          {/* Amazon Benefits */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
              <Truck className="h-4 w-4 text-blue-600 flex-shrink-0" />
              <span>Fast Shipping</span>
            </div>
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
              <ShieldCheck className="h-4 w-4 text-green-600 flex-shrink-0" />
              <span>Secure Purchase</span>
            </div>
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
              <Gift className="h-4 w-4 text-purple-600 flex-shrink-0" />
              <span>Easy Returns</span>
            </div>
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
              <CreditCard className="h-4 w-4 text-amber-600 flex-shrink-0" />
              <span>Multiple Payment Options</span>
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <div className="space-y-2">
              <h2 className="font-semibold text-lg">About this item</h2>
              <p className="text-muted-foreground leading-relaxed" data-testid="text-description">
                {product.description}
              </p>
            </div>
          )}

          {/* Customer Experience Summary */}
          {product.customerExperienceSummary && (
            <Card className="bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Star className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-medium text-sm mb-1">What Customers Say</h3>
                    <p className="text-sm text-muted-foreground">{product.customerExperienceSummary}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Additional Details */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Features */}
        {product.features && product.features.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="h-5 w-5 text-amber-500" />
                Key Features
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2" data-testid="list-features">
                {product.features.map((feature, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Specifications */}
        {product.specifications && Object.keys(product.specifications).length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings className="h-5 w-5 text-slate-500" />
                Specifications
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2" data-testid="list-specifications">
                {Object.entries(product.specifications).map(([key, value]) => (
                  <div key={key} className="flex justify-between py-2 border-b last:border-0">
                    <span className="text-sm text-muted-foreground">{key}</span>
                    <span className="text-sm font-medium">{value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="mt-8 bg-gradient-to-r from-[#232F3E] to-[#37475A] rounded-xl p-6 text-white">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-center md:text-left">
            <h2 className="text-xl font-bold mb-1">Ready to purchase?</h2>
            <p className="text-white/80 text-sm">Buy now on Amazon with secure checkout and fast shipping</p>
          </div>
          <Button
            onClick={handleBuyOnAmazon}
            className="bg-[#FF9900] hover:bg-[#E88B00] text-black font-semibold"
            data-testid="button-buy-amazon-bottom"
          >
            <ShoppingCart className="h-4 w-4 mr-2" />
            Click to Buy
            <ExternalLink className="h-3.5 w-3.5 ml-2" />
          </Button>
        </div>
      </div>

      {/* Compatible With */}
      {product.verticals.length > 0 && (
        <div className="mt-6">
          <Separator className="mb-4" />
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">Compatible with:</span>
            {product.verticals.map((v) => (
              <Badge key={v} variant="outline" className="text-xs">
                <Check className="h-3 w-3 mr-1" />
                {verticalLabels[v] || v}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <p className="mt-6 text-xs text-center text-muted-foreground">
        As an Amazon Associate, we earn from qualifying purchases. Prices and availability are subject to change.
      </p>
    </div>
  );
}
