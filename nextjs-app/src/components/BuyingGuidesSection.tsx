"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronRight, ChevronLeft, Star, TrendingUp, Video } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";

interface BuyingGuide {
  id: string;
  title: string;
  description: string;
  image: string;
  href: string;
  vertical: string;
}

const buyingGuides: BuyingGuide[] = [
  {
    id: "rv-guide",
    title: "RV Buying Guide",
    description: "Everything you need to know about buying your first RV. From motorhomes to travel trailers, we cover it all.",
    image: "/images/rv-buying-guide.jpg",
    href: "/rv/buyers-guide",
    vertical: "rv",
  },
  {
    id: "boat-guide",
    title: "Boat Buying Guide",
    description: "Discover boats and personal watercraft. We can help find the right one for you.",
    image: "/images/buying-guides/boat-guide.jpg",
    href: "/boat/buyers-guide",
    vertical: "boat",
  },
  {
    id: "atv-guide",
    title: "ATV & UTV Buying Guide",
    description: "ATVs and UTVs for every terrain. Learn which is right for your adventures.",
    image: "/images/buying-guides/atv-guide.jpg",
    href: "/atv/buyers-guide",
    vertical: "atv",
  },
  {
    id: "cycle-guide",
    title: "Motorcycle Buying Guide",
    description: "From cruisers to sport bikes, find your perfect ride on the open road.",
    image: "/images/buying-guides/cycle-guide.jpg",
    href: "/cycle/buyers-guide",
    vertical: "cycle",
  },
  {
    id: "snowmobile-guide",
    title: "Snowmobile Buying Guide",
    description: "Get ready for the slopes with our comprehensive snowmobile guide.",
    image: "/images/buying-guides/snowmobile-guide.jpg",
    href: "/snowmobile/buyers-guide",
    vertical: "snowmobile",
  },
  {
    id: "auto-guide",
    title: "Auto Buying Guide",
    description: "Browse cars, trucks and SUVs. Expert tips for your next vehicle purchase.",
    image: "/images/buying-guides/auto-guide.jpg",
    href: "/auto/buyers-guide",
    vertical: "auto",
  },
];

const featuredGuide = buyingGuides[0];

export function BuyingGuidesSection() {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScrollButtons = () => {
    if (carouselRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  const scroll = (direction: "left" | "right") => {
    if (carouselRef.current) {
      const scrollAmount = 320;
      carouselRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
      setTimeout(checkScrollButtons, 300);
    }
  };

  return (
    <section className="pt-12 pb-4" data-testid="buying-guides-section">
      <div className="mx-auto px-4 md:px-[10%]" style={{ maxWidth: "1800px" }}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-2 mb-4">
              <Image 
                src="/images/searchshop-icon.png" 
                alt="SearchShop" 
                width={24} 
                height={24}
                className="w-6 h-6"
              />
              <span className="text-sm font-semibold text-primary uppercase tracking-wide">
                SearchShop
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide mb-4">
              Buying Guides
            </h2>
            <p className="text-lg md:text-xl text-muted-foreground mb-6">
              Navigate your vehicle purchase with{" "}
              <span className="font-semibold text-foreground">confidence</span>,
              guided by our expert insights you can trust.
            </p>
            <ul className="space-y-3">
              <li className="flex items-center gap-3">
                <Star className="w-5 h-5 text-primary" />
                <span>Get overall ratings</span>
              </li>
              <li className="flex items-center gap-3">
                <TrendingUp className="w-5 h-5 text-primary" />
                <span>Latest market trends</span>
              </li>
              <li className="flex items-center gap-3">
                <Video className="w-5 h-5 text-primary" />
                <span>Expert reviews</span>
              </li>
            </ul>
          </div>

          <Link href={featuredGuide.href} className="block group">
            <Card className="h-full border-0 shadow-lg hover-elevate overflow-visible">
              <div className="relative h-full min-h-[320px] overflow-hidden rounded-lg">
                <Image
                  src={featuredGuide.image}
                  alt={featuredGuide.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <h3 className="text-2xl font-bold mb-2">{featuredGuide.title}</h3>
                  <p className="text-white/90 mb-4 text-sm line-clamp-2">
                    {featuredGuide.description}
                  </p>
                  <Button
                    variant="secondary"
                    className="bg-white text-foreground hover:bg-white/90"
                    data-testid="button-view-featured-guide"
                  >
                    View Buyer Guide
                  </Button>
                </div>
              </div>
            </Card>
          </Link>
        </div>

        <div className="relative">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="text-xl font-semibold">More Buying Guides</h3>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => scroll("left")}
                disabled={!canScrollLeft}
                className="rounded-full"
                data-testid="button-scroll-guides-left"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => scroll("right")}
                disabled={!canScrollRight}
                className="rounded-full"
                data-testid="button-scroll-guides-right"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div
            ref={carouselRef}
            onScroll={checkScrollButtons}
            className="flex gap-4 overflow-x-auto scrollbar-hide pb-4 -mx-4 px-4"
          >
            {buyingGuides.slice(1).map((guide) => (
              <Link
                key={guide.id}
                href={guide.href}
                className="flex-shrink-0 w-[300px] group"
              >
                <Card className="overflow-hidden border hover-elevate h-full">
                  <div className="relative h-48">
                    <Image
                      src={guide.image}
                      alt={guide.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="300px"
                    />
                  </div>
                  <CardContent className="p-4">
                    <h4 className="font-semibold mb-1">{guide.title}</h4>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {guide.description}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
