"use client";

import { 
  Caravan,
  Ship,
  Bike,
  Mountain,
  Car,
  Snowflake,
  type LucideIcon
} from "lucide-react";
import { cn } from "@/lib/utils";

export type VerticalSlug = 'rv' | 'boat' | 'cycle' | 'auto' | 'atv' | 'snowmobile';

interface VerticalIconConfig {
  slug: VerticalSlug;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  color: string;
  bgColor: string;
}

export const VERTICAL_ICONS: Record<VerticalSlug, VerticalIconConfig> = {
  rv: {
    slug: 'rv',
    label: 'RV / Camper',
    shortLabel: 'RVs',
    icon: Caravan,
    color: 'text-[#1565C0]',
    bgColor: 'bg-[#1565C0]/10',
  },
  boat: {
    slug: 'boat',
    label: 'Boat',
    shortLabel: 'Boats',
    icon: Ship,
    color: 'text-[#0097A7]',
    bgColor: 'bg-[#0097A7]/10',
  },
  cycle: {
    slug: 'cycle',
    label: 'Motorcycle',
    shortLabel: 'Motorcycles',
    icon: Bike,
    color: 'text-[#E65100]',
    bgColor: 'bg-[#E65100]/10',
  },
  atv: {
    slug: 'atv',
    label: 'ATV / UTV',
    shortLabel: 'ATVs',
    icon: Mountain,
    color: 'text-[#2E7D32]',
    bgColor: 'bg-[#2E7D32]/10',
  },
  auto: {
    slug: 'auto',
    label: 'Car / Truck',
    shortLabel: 'Autos',
    icon: Car,
    color: 'text-[#C62828]',
    bgColor: 'bg-[#C62828]/10',
  },
  snowmobile: {
    slug: 'snowmobile',
    label: 'Snowmobile',
    shortLabel: 'Snowmobiles',
    icon: Snowflake,
    color: 'text-[#0288D1]',
    bgColor: 'bg-[#0288D1]/10',
  },
};

export const VERTICAL_LIST: VerticalIconConfig[] = [
  VERTICAL_ICONS.rv,
  VERTICAL_ICONS.boat,
  VERTICAL_ICONS.cycle,
  VERTICAL_ICONS.atv,
  VERTICAL_ICONS.auto,
  VERTICAL_ICONS.snowmobile,
];

interface VerticalIconProps {
  vertical: VerticalSlug;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showBackground?: boolean;
  className?: string;
}

const sizeMap = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
  xl: 'w-8 h-8',
};

const bgSizeMap = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

export function VerticalIcon({ 
  vertical, 
  size = 'md', 
  showBackground = false,
  className 
}: VerticalIconProps) {
  const config = VERTICAL_ICONS[vertical];
  if (!config) return null;
  
  const IconComponent = config.icon;
  
  if (showBackground) {
    return (
      <div className={cn(
        "rounded-full flex items-center justify-center",
        bgSizeMap[size],
        config.bgColor,
        className
      )}>
        <IconComponent className={cn(sizeMap[size], config.color)} />
      </div>
    );
  }
  
  return (
    <IconComponent className={cn(sizeMap[size], config.color, className)} />
  );
}

interface VerticalIconButtonProps {
  vertical: VerticalSlug;
  onClick?: () => void;
  selected?: boolean;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function VerticalIconButton({
  vertical,
  onClick,
  selected = false,
  showLabel = true,
  size = 'md',
  className,
}: VerticalIconButtonProps) {
  const config = VERTICAL_ICONS[vertical];
  if (!config) return null;
  
  const IconComponent = config.icon;
  
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1.5 p-3 rounded-lg transition-all",
        selected 
          ? "bg-primary/10 ring-2 ring-primary" 
          : "hover:bg-muted",
        className
      )}
      data-testid={`vertical-button-${vertical}`}
    >
      <div className={cn(
        "rounded-full flex items-center justify-center",
        bgSizeMap[size],
        config.bgColor
      )}>
        <IconComponent className={cn(sizeMap[size], config.color)} />
      </div>
      {showLabel && (
        <span className="text-sm font-medium">{config.label}</span>
      )}
    </button>
  );
}

export function VerticalPill({
  vertical,
  onClick,
  className,
}: {
  vertical: VerticalSlug;
  onClick?: () => void;
  className?: string;
}) {
  const config = VERTICAL_ICONS[vertical];
  if (!config) return null;
  
  const IconComponent = config.icon;
  
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors",
        "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground",
        className
      )}
      data-testid={`vertical-pill-${vertical}`}
    >
      <IconComponent className={cn("w-3.5 h-3.5", config.color)} />
      <span>{config.shortLabel}</span>
    </button>
  );
}
