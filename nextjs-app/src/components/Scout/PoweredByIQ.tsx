"use client";

import { cn } from "@/lib/utils";
import { SCOUT_CONFIG } from "@/config/scout";

interface PoweredByIQProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "subtle" | "badge";
}

export function PoweredByIQ({ 
  className, 
  size = "md",
  variant = "default" 
}: PoweredByIQProps) {
  const sizeClasses = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  if (variant === "badge") {
    return (
      <span 
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white",
          sizeClasses[size],
          className
        )}
        data-testid="powered-by-iq"
      >
        <IQIcon size={size} variant="badge" />
        <span>{SCOUT_CONFIG.poweredBy}</span>
      </span>
    );
  }

  if (variant === "subtle") {
    return (
      <span 
        className={cn(
          "text-muted-foreground/60 italic",
          sizeClasses[size],
          className
        )}
        data-testid="powered-by-iq"
      >
        {SCOUT_CONFIG.poweredBy}
      </span>
    );
  }

  return (
    <span 
      className={cn(
        "text-muted-foreground flex items-center gap-1",
        sizeClasses[size],
        className
      )}
      data-testid="powered-by-iq"
    >
      <IQIcon size={size} />
      <span>{SCOUT_CONFIG.poweredBy}</span>
    </span>
  );
}

function IQIcon({ size = "md", variant = "default" }: { size?: "sm" | "md" | "lg"; variant?: "default" | "badge" }) {
  const sizeClasses = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      className={cn(sizeClasses[size], variant === "badge" ? "text-white" : "text-slate-500")}
      stroke="currentColor" 
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}

export function ScoutAttribution({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1 text-center", className)}>
      <span className="text-xs text-muted-foreground">
        Insights from <span className="font-medium">{SCOUT_CONFIG.name}</span>
      </span>
      <PoweredByIQ size="sm" variant="subtle" />
    </div>
  );
}
