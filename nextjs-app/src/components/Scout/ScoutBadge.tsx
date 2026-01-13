"use client";

import { Sparkles, Star, Target, Lightbulb, BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SCOUT_CONFIG } from "@/config/scout";

type ScoutBadgeVariant = "recommended" | "bestValue" | "bestOverall" | "topPick" | "greatMatch" | "goodFit" | "default";

interface ScoutBadgeProps {
  variant?: ScoutBadgeVariant;
  className?: string;
  showIcon?: boolean;
  size?: "sm" | "md" | "lg";
}

const variantConfig: Record<ScoutBadgeVariant, { label: string; icon: typeof Star; className: string }> = {
  recommended: {
    label: SCOUT_CONFIG.labels.recommended,
    icon: Star,
    className: "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-0",
  },
  bestValue: {
    label: SCOUT_CONFIG.labels.bestValue,
    icon: BadgeCheck,
    className: "bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white border-0",
  },
  bestOverall: {
    label: SCOUT_CONFIG.labels.bestOverall,
    icon: Target,
    className: "bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white border-0",
  },
  topPick: {
    label: SCOUT_CONFIG.labels.topPick,
    icon: Star,
    className: "bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white border-0",
  },
  greatMatch: {
    label: SCOUT_CONFIG.labels.greatMatch,
    icon: Target,
    className: "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-0",
  },
  goodFit: {
    label: SCOUT_CONFIG.labels.goodFit,
    icon: Lightbulb,
    className: "bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 text-white border-0",
  },
  default: {
    label: SCOUT_CONFIG.name,
    icon: Sparkles,
    className: "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-0",
  },
};

const sizeConfig = {
  sm: "text-xs px-2 py-0.5",
  md: "text-sm px-2.5 py-1",
  lg: "text-base px-3 py-1.5",
};

const iconSizeConfig = {
  sm: "h-3 w-3",
  md: "h-3.5 w-3.5",
  lg: "h-4 w-4",
};

export function ScoutBadge({ 
  variant = "default", 
  className, 
  showIcon = true,
  size = "sm" 
}: ScoutBadgeProps) {
  const config = variantConfig[variant];
  const Icon = config.icon;

  return (
    <Badge 
      className={cn(
        config.className,
        sizeConfig[size],
        "font-medium gap-1 whitespace-nowrap",
        className
      )}
      data-testid={`scout-badge-${variant}`}
    >
      {showIcon && <Icon className={cn(iconSizeConfig[size], variant === "recommended" && "fill-current")} />}
      {config.label}
    </Badge>
  );
}

export function ScoutIcon({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <div className={cn(
      "inline-flex items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500",
      size === "sm" && "h-5 w-5",
      size === "md" && "h-6 w-6", 
      size === "lg" && "h-8 w-8",
      className
    )}>
      <Sparkles className={cn(
        "text-white",
        size === "sm" && "h-3 w-3",
        size === "md" && "h-4 w-4",
        size === "lg" && "h-5 w-5",
      )} />
    </div>
  );
}
