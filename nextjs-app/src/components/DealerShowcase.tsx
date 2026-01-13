"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, ChevronRight } from "lucide-react";
import { AdZone, ShowcaseAdData } from "@/components/AdZone";

interface DealerShowcaseProps {
  zoneKey?: string;
  className?: string;
  variant?: "default" | "compact";
}

export function DealerShowcase({ 
  zoneKey = "home-hero-banner", 
  className = "",
  variant = "default"
}: DealerShowcaseProps) {
  const router = useRouter();
  const [showcaseData, setShowcaseData] = useState<ShowcaseAdData | null>(null);

  const handleShopNow = () => {
    if (showcaseData?.dealerId) {
      router.push(`/dealers/${showcaseData.dealerId}`);
    } else if (showcaseData?.clickUrl) {
      window.open(showcaseData.clickUrl, "_blank", "noopener,noreferrer");
    } else {
      router.push("/dealers");
    }
  };

  if (variant === "compact") {
    return (
      <div className={`w-full ${className}`}>
        <Card className="overflow-hidden shadow-lg border-0">
          <CardContent className="p-0">
            <div className="flex flex-col md:flex-row gap-0">
              <div className="p-4 md:p-6 flex flex-col justify-center bg-gradient-to-br from-primary/5 to-primary/10 md:w-1/3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-green-500 px-3 py-1.5 rounded-full mb-3 w-fit shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" />
                  Featured Partner
                </div>
                <h3 className="text-lg md:text-xl font-bold mb-2">
                  {showcaseData?.dealerName || "Showcase Dealer"}
                </h3>
                <p className="text-muted-foreground mb-4 text-sm">
                  Buy from a SearchShop Trusted Dealer with verified inventory.
                </p>
                <div>
                  <Button 
                    size="sm"
                    onClick={handleShopNow}
                    data-testid="button-shop-showcase-dealer"
                    className="bg-primary hover:bg-primary/90 text-white shadow-md"
                  >
                    Shop Now
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
              
              <div className="bg-white p-4 md:p-6 flex flex-col items-center justify-center gap-3 md:w-2/3">
                <AdZone 
                  zoneKey={zoneKey}
                  className="w-full flex justify-center" 
                  onShowcaseData={setShowcaseData}
                />
                {showcaseData?.showcaseDescription && (
                  <p className="text-sm text-muted-foreground text-center max-w-[600px] leading-relaxed">
                    {showcaseData.showcaseDescription}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`}>
      <Card className="overflow-hidden shadow-xl border-0">
        <CardContent className="p-0">
          <div className="grid md:grid-cols-2 gap-0">
            <div className="p-6 md:p-8 flex flex-col justify-center bg-gradient-to-br from-primary/5 to-primary/10">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-white bg-gradient-to-r from-emerald-500 to-green-500 px-3 py-1.5 rounded-full mb-4 w-fit shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                Featured Partner
              </div>
              <h2 className="text-2xl md:text-3xl font-bold mb-2">
                {showcaseData?.dealerName || "Showcase Dealer"}
              </h2>
              <p className="text-muted-foreground mb-5 text-sm md:text-base">
                Buy from a SearchShop Trusted Dealer with verified inventory and excellent customer service.
              </p>
              <div>
                <Button 
                  size="lg" 
                  onClick={handleShopNow}
                  data-testid="button-shop-showcase-dealer"
                  className="bg-primary hover:bg-primary/90 text-white shadow-md"
                >
                  Shop Now
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
            
            <div className="bg-white p-4 md:p-6 flex flex-col items-center justify-center gap-4">
              <AdZone 
                zoneKey={zoneKey}
                className="w-full flex justify-center" 
                onShowcaseData={setShowcaseData}
              />
              {showcaseData?.showcaseDescription && (
                <p className="text-sm text-muted-foreground text-left max-w-[1000px] leading-relaxed">
                  {showcaseData.showcaseDescription}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
