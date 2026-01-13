"use client";

import { Info } from "lucide-react";
import { amazonAffiliateConfig } from "@/lib/config/amazon-affiliate";

interface AffiliateDisclosureProps {
  variant?: "full" | "short" | "inline";
  className?: string;
}

export function AffiliateDisclosure({ variant = "short", className = "" }: AffiliateDisclosureProps) {
  if (variant === "inline") {
    return (
      <span className={`text-xs text-muted-foreground ${className}`}>
        {amazonAffiliateConfig.shortDisclosure}
      </span>
    );
  }

  if (variant === "short") {
    return (
      <div className={`flex items-center gap-2 text-xs text-muted-foreground ${className}`}>
        <Info className="w-3 h-3 flex-shrink-0" />
        <span>{amazonAffiliateConfig.shortDisclosure}</span>
      </div>
    );
  }

  return (
    <div className={`bg-muted/50 rounded-lg p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <Info className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          {amazonAffiliateConfig.disclosure}
        </p>
      </div>
    </div>
  );
}
