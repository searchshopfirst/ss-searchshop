"use client";

import { useState } from "react";
import { Sparkles, ChevronDown, ChevronUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CompactInsightCardProps {
  insight: string;
  onExpand?: () => void;
  onDismiss?: () => void;
}

export function CompactInsightCard({ insight, onExpand, onDismiss }: CompactInsightCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const shortInsight = insight.length > 120 ? insight.substring(0, 120) + "..." : insight;
  const hasMore = insight.length > 120;

  return (
    <div className="bg-gradient-to-r from-[#A770EF]/5 to-[#FF6EFF]/5 dark:from-[#A770EF]/10 dark:to-[#FF6EFF]/10 border border-[#A770EF]/20 dark:border-[#A770EF]/40 rounded-lg p-3 mb-4">
      <div className="flex items-start gap-2">
        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-white border border-[#A770EF]/10 flex items-center justify-center shadow-sm">
          <img 
            src="/images/vehiscore-v-logo.png" 
            alt="Vehiscore" 
            className="w-4 h-4 object-contain"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-[#A770EF] dark:text-[#FF6EFF]">Scout Insight</span>
          </div>
          <p className="text-sm text-foreground">
            {isExpanded ? insight : shortInsight}
          </p>
          {hasMore && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-6 px-2 mt-1 text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200"
              onClick={() => {
                if (isExpanded && onExpand) {
                  onExpand();
                } else {
                  setIsExpanded(!isExpanded);
                }
              }}
            >
              {isExpanded ? (
                <>
                  <ChevronUp className="w-3 h-3 mr-1" />
                  Show Less
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3 mr-1" />
                  Read More
                </>
              )}
            </Button>
          )}
        </div>
        {onDismiss && (
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6 flex-shrink-0 text-amber-600 hover:text-amber-800"
            onClick={onDismiss}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
