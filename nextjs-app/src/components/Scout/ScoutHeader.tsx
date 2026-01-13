"use client";

import { cn } from "@/lib/utils";
import { SCOUT_CONFIG, ScoutHeading } from "@/config/scout";
import { ScoutIcon } from "./ScoutBadge";
import { PoweredByIQ } from "./PoweredByIQ";

interface ScoutHeaderProps {
  heading: ScoutHeading | string;
  description?: string;
  className?: string;
  showAttribution?: boolean;
  size?: "sm" | "md" | "lg";
}

export function ScoutHeader({ 
  heading,
  description,
  className,
  showAttribution = false,
  size = "md"
}: ScoutHeaderProps) {
  const headingText = heading in SCOUT_CONFIG.headings 
    ? SCOUT_CONFIG.headings[heading as ScoutHeading]
    : heading;

  const sizeClasses = {
    sm: {
      wrapper: "gap-2",
      heading: "text-base font-semibold",
      description: "text-xs",
    },
    md: {
      wrapper: "gap-3",
      heading: "text-lg font-bold",
      description: "text-sm",
    },
    lg: {
      wrapper: "gap-4",
      heading: "text-xl font-bold",
      description: "text-base",
    },
  };

  return (
    <div className={cn("flex items-start", sizeClasses[size].wrapper, className)}>
      <div className="p-2 bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 rounded-lg">
        <ScoutIcon size={size} />
      </div>
      <div className="flex-1">
        <h2 className={sizeClasses[size].heading} data-testid="scout-header-title">
          {headingText}
        </h2>
        {description && (
          <p className={cn("text-muted-foreground mt-0.5", sizeClasses[size].description)}>
            {description}
          </p>
        )}
        {showAttribution && (
          <PoweredByIQ size="sm" variant="subtle" className="mt-1" />
        )}
      </div>
    </div>
  );
}
