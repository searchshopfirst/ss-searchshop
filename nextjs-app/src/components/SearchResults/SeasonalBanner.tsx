"use client";

import { useMemo } from "react";
import { X, Snowflake, Sun, Leaf, Flower2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SeasonalBannerProps {
  vertical: string;
  onDismiss?: () => void;
}

interface SeasonalContent {
  icon: typeof Snowflake;
  title: string;
  message: string;
  bgClass: string;
}

export function SeasonalBanner({ vertical, onDismiss }: SeasonalBannerProps) {
  const content = useMemo((): SeasonalContent | null => {
    const month = new Date().getMonth();
    
    const isWinter = month === 11 || month === 0 || month === 1;
    const isSpring = month >= 2 && month <= 4;
    const isSummer = month >= 5 && month <= 7;
    const isFall = month >= 8 && month <= 10;

    if (vertical === 'rv') {
      if (isWinter) {
        return {
          icon: Snowflake,
          title: "Winter Storage Deals",
          message: "Many dealers offer winterization packages and storage specials this season",
          bgClass: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800"
        };
      }
      if (isSpring) {
        return {
          icon: Flower2,
          title: "Spring Selling Season",
          message: "Peak RV inventory — great selection and competitive pricing",
          bgClass: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800"
        };
      }
    }

    if (vertical === 'boat') {
      if (isWinter) {
        return {
          icon: Snowflake,
          title: "Off-Season Savings",
          message: "Best prices of the year — dealers clearing inventory before spring",
          bgClass: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800"
        };
      }
      if (isSpring) {
        return {
          icon: Calendar,
          title: "Boat Show Season",
          message: "Check local boat shows for exclusive deals and new models",
          bgClass: "bg-cyan-50 dark:bg-cyan-950/30 border-cyan-200 dark:border-cyan-800"
        };
      }
    }

    if (vertical === 'snowmobile') {
      if (isSummer || isFall) {
        return {
          icon: Sun,
          title: "Pre-Season Deals",
          message: "Order now for best selection and early-season pricing",
          bgClass: "bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800"
        };
      }
      if (isWinter) {
        return {
          icon: Snowflake,
          title: "Peak Riding Season",
          message: "In-stock inventory ready for immediate delivery",
          bgClass: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800"
        };
      }
    }

    if (vertical === 'cycle') {
      if (isSpring) {
        return {
          icon: Flower2,
          title: "Riding Season Begins",
          message: "Spring clearance on last year's models — great time to buy",
          bgClass: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800"
        };
      }
      if (isFall) {
        return {
          icon: Leaf,
          title: "End of Season Savings",
          message: "Dealers discounting to make room for new models",
          bgClass: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
        };
      }
    }

    if (vertical === 'atv') {
      if (isFall) {
        return {
          icon: Leaf,
          title: "Hunting Season Ready",
          message: "Utility ATVs and side-by-sides in high demand",
          bgClass: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
        };
      }
    }

    if (vertical === 'auto') {
      if (isFall) {
        return {
          icon: Calendar,
          title: "Model Year Clearance",
          message: "Best deals on outgoing model year vehicles",
          bgClass: "bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800"
        };
      }
    }

    return null;
  }, [vertical]);

  if (!content) return null;

  const Icon = content.icon;

  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${content.bgClass} mt-3 mb-4`} data-testid="seasonal-banner">
      <Icon className="w-5 h-5 flex-shrink-0 opacity-70" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium" data-testid="text-seasonal-title">{content.title}</p>
        <p className="text-xs text-muted-foreground">{content.message}</p>
      </div>
      {onDismiss && (
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-6 w-6 flex-shrink-0"
          onClick={onDismiss}
          data-testid="button-dismiss-seasonal"
        >
          <X className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
}
