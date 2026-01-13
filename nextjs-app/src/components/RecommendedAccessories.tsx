"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, Package, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { useState, useRef } from "react";

interface Product {
  id: string;
  name: string;
  description: string | null;
  brand: string | null;
  price: number;
  salePrice: number | null;
  externalUrl: string;
  images: string[] | null;
  image: string | null;
  categoryId: string | null;
  categoryName: string | null;
  isFeatured: boolean;
}

interface RecommendedAccessoriesProps {
  vertical?: string;
  limit?: number;
}

export function RecommendedAccessories({ vertical, limit = 12 }: RecommendedAccessoriesProps) {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const { data, isLoading } = useQuery<{ products: Product[] }>({
    queryKey: ["/api/products/main-home-featured"],
    queryFn: async () => {
      const res = await fetch("/api/products/main-home-featured");
      return res.json();
    },
  });

  const handleProductClick = (product: Product) => {
    router.push(`/products/${product.id}`);
  };

  const updateScrollButtons = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 280;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
      setTimeout(updateScrollButtons, 300);
    }
  };

  const products = data?.products || [];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold">
            Top Accessories
          </h2>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-green-600" />
            <span>Trusted manufacturers, quality guaranteed</span>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-32 w-full" />
              <CardContent className="p-3">
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">
            Top Accessories
          </h2>
          {products.length > 2 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => scroll("left")}
                disabled={!canScrollLeft}
                className="rounded-full"
                data-testid="button-scroll-left"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => scroll("right")}
                disabled={!canScrollRight}
                className="rounded-full"
                data-testid="button-scroll-right"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-green-600" />
          <span>Trusted manufacturers, quality guaranteed</span>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 -mx-1 px-1"
        onScroll={updateScrollButtons}
        style={{ scrollSnapType: "x mandatory" }}
      >
        {products.map((product) => {
          const imageUrl = product.image || product.images?.[0];
          return (
            <Card
              key={product.id}
              className="flex-shrink-0 w-[160px] md:w-[200px] h-[280px] md:h-[320px] overflow-hidden hover-elevate cursor-pointer flex flex-col"
              style={{ scrollSnapAlign: "start" }}
              onClick={() => handleProductClick(product)}
              data-testid={`product-card-${product.id}`}
            >
              <div className="relative h-[120px] md:h-[140px] bg-white flex-shrink-0">
                {product.isFeatured && (
                  <span className="absolute top-1 left-1 z-10 text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-white font-medium">
                    Top Pick
                  </span>
                )}
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={product.name}
                    className="w-full h-full object-contain p-2"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.onerror = null;
                      target.style.display = 'none';
                      const parent = target.parentElement;
                      if (parent && !parent.querySelector('.image-fallback')) {
                        parent.classList.add('flex', 'items-center', 'justify-center');
                        const fallback = document.createElement('div');
                        fallback.className = 'image-fallback';
                        fallback.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground/30"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';
                        parent.appendChild(fallback);
                      }
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="h-12 w-12 text-muted-foreground/30" />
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
  );
}

export default RecommendedAccessories;
