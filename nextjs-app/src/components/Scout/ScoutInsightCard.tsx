"use client";

import { Sparkles, Check, Lightbulb, TrendingUp, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SCOUT_CONFIG } from "@/config/scout";
import { ScoutIcon } from "./ScoutBadge";
import { PoweredByIQ } from "./PoweredByIQ";

interface ScoutInsightCardProps {
  title?: string;
  insights: string[];
  className?: string;
  showAttribution?: boolean;
  variant?: "default" | "compact" | "highlighted";
}

export function ScoutInsightCard({ 
  title = SCOUT_CONFIG.headings.whyThisFits,
  insights,
  className,
  showAttribution = true,
  variant = "default"
}: ScoutInsightCardProps) {
  if (!insights || insights.length === 0) return null;

  const isCompact = variant === "compact";
  const isHighlighted = variant === "highlighted";

  return (
    <Card 
      className={cn(
        "overflow-hidden",
        isHighlighted && "ring-2 ring-amber-400 bg-amber-50/50 dark:bg-amber-950/20",
        className
      )}
      data-testid="scout-insight-card"
    >
      <CardHeader className={cn("pb-2", isCompact && "py-3")}>
        <CardTitle className={cn(
          "flex items-center gap-2",
          isCompact ? "text-sm" : "text-base"
        )}>
          <ScoutIcon size={isCompact ? "sm" : "md"} />
          <span>{title}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className={cn(isCompact && "pt-0 pb-3")}>
        <ul className="space-y-2">
          {insights.map((insight, index) => (
            <li 
              key={index} 
              className={cn(
                "flex items-start gap-2",
                isCompact ? "text-xs" : "text-sm"
              )}
            >
              <Check className={cn(
                "text-green-600 mt-0.5 flex-shrink-0",
                isCompact ? "h-3 w-3" : "h-4 w-4"
              )} />
              <span className="text-muted-foreground">{insight}</span>
            </li>
          ))}
        </ul>
        {showAttribution && (
          <div className="mt-3 pt-2 border-t">
            <PoweredByIQ size="sm" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ScoutSummaryCardProps {
  title?: string;
  summary: string;
  className?: string;
  showAttribution?: boolean;
}

export function ScoutSummaryCard({
  title = SCOUT_CONFIG.headings.summary,
  summary,
  className,
  showAttribution = true,
}: ScoutSummaryCardProps) {
  if (!summary) return null;

  return (
    <Card className={cn("bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800", className)}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <ScoutIcon size="md" />
          <div className="flex-1 space-y-2">
            <h3 className="font-semibold text-sm text-blue-900 dark:text-blue-100">{title}</h3>
            <p className="text-sm text-blue-800 dark:text-blue-200 leading-relaxed">
              {summary}
            </p>
            {showAttribution && (
              <PoweredByIQ size="sm" className="mt-2" />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface ScoutTipsCardProps {
  tips: string[];
  className?: string;
}

export function ScoutTipsCard({ tips, className }: ScoutTipsCardProps) {
  if (!tips || tips.length === 0) return null;

  return (
    <Card className={cn("bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800", className)}>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="h-4 w-4 text-amber-600" />
          <h3 className="font-semibold text-sm text-amber-900 dark:text-amber-100">
            {SCOUT_CONFIG.headings.tips}
          </h3>
        </div>
        <ul className="space-y-2">
          {tips.map((tip, index) => (
            <li key={index} className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200">
              <Check className="h-4 w-4 mt-0.5 flex-shrink-0 text-amber-600" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
