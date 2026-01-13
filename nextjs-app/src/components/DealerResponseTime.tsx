import { Clock, Zap, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface DealerResponseTimeProps {
  avgResponseTimeMinutes?: number | null;
  className?: string;
  compact?: boolean;
}

export function DealerResponseTime({ 
  avgResponseTimeMinutes, 
  className,
  compact = false 
}: DealerResponseTimeProps) {
  if (!avgResponseTimeMinutes) return null;

  const getResponseCategory = (minutes: number) => {
    if (minutes <= 30) {
      return {
        label: compact ? "< 30 min" : "Usually responds within 30 minutes",
        shortLabel: "Very Fast",
        icon: Zap,
        color: "text-green-600 dark:text-green-400",
        bgColor: "bg-green-500/10",
      };
    } else if (minutes <= 120) {
      return {
        label: compact ? "< 2 hrs" : "Usually responds within 2 hours",
        shortLabel: "Fast",
        icon: CheckCircle,
        color: "text-blue-600 dark:text-blue-400",
        bgColor: "bg-blue-500/10",
      };
    } else if (minutes <= 480) {
      return {
        label: compact ? "Same day" : "Usually responds same day",
        shortLabel: "Good",
        icon: Clock,
        color: "text-amber-600 dark:text-amber-400",
        bgColor: "bg-amber-500/10",
      };
    } else {
      return {
        label: compact ? "1-2 days" : "Usually responds within 1-2 days",
        shortLabel: "Standard",
        icon: Clock,
        color: "text-muted-foreground",
        bgColor: "bg-muted/50",
      };
    }
  };

  const category = getResponseCategory(avgResponseTimeMinutes);
  const Icon = category.icon;

  if (compact) {
    return (
      <div 
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
          category.bgColor,
          category.color,
          className
        )}
        data-testid="badge-response-time"
      >
        <Icon className="w-3 h-3" />
        <span>{category.label}</span>
      </div>
    );
  }

  return (
    <div 
      className={cn(
        "flex items-center gap-2 text-sm",
        category.color,
        className
      )}
      data-testid="text-response-time"
    >
      <div className={cn("p-1.5 rounded-full", category.bgColor)}>
        <Icon className="w-4 h-4" />
      </div>
      <span>{category.label}</span>
    </div>
  );
}
