import { Badge } from "@/components/ui/badge";
import { Trophy, Star, Check, AlertTriangle, XCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type PerformanceTier = 'top_performer' | 'high_performer' | 'average' | 'below_average' | 'poor';

interface PerformanceBadgeProps {
  tier: PerformanceTier;
  score: number;
  rank?: number;
  showIcon?: boolean;
  showScore?: boolean;
  showRank?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function PerformanceBadge({
  tier,
  score,
  rank,
  showIcon = true,
  showScore = true,
  showRank = false,
  size = 'md',
}: PerformanceBadgeProps) {
  
  const getTierConfig = (tier: PerformanceTier) => {
    switch (tier) {
      case 'top_performer':
        return {
          label: 'Top Performer',
          variant: 'default' as const,
          icon: Trophy,
          color: 'text-yellow-500 dark:text-yellow-400',
        };
      case 'high_performer':
        return {
          label: 'High Performer',
          variant: 'secondary' as const,
          icon: Star,
          color: 'text-blue-500 dark:text-blue-400',
        };
      case 'average':
        return {
          label: 'Average',
          variant: 'outline' as const,
          icon: Check,
          color: 'text-muted-foreground',
        };
      case 'below_average':
        return {
          label: 'Below Average',
          variant: 'outline' as const,
          icon: AlertTriangle,
          color: 'text-orange-500 dark:text-orange-400',
        };
      case 'poor':
        return {
          label: 'Poor',
          variant: 'destructive' as const,
          icon: XCircle,
          color: 'text-red-500 dark:text-red-400',
        };
    }
  };
  
  const config = getTierConfig(tier);
  const Icon = config.icon;
  
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
  };
  
  const iconSizeClasses = {
    sm: 'h-3 w-3',
    md: 'h-3.5 w-3.5',
    lg: 'h-4 w-4',
  };
  
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge 
          variant={config.variant} 
          className={`${sizeClasses[size]} font-semibold gap-1.5 cursor-help`}
          data-testid={`badge-performance-${tier}`}
        >
          {showIcon && <Icon className={`${iconSizeClasses[size]} ${config.color}`} />}
          {config.label}
          {showScore && <span className="ml-1">({score})</span>}
          {showRank && rank && <span className="ml-1">#{rank}</span>}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        <div className="space-y-1">
          <p className="font-semibold">{config.label}</p>
          <p className="text-xs">Score: {score}/100</p>
          {rank && <p className="text-xs">Rank: #{rank}</p>}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

interface PerformanceScoreDisplayProps {
  overallScore: number;
  performanceTier: PerformanceTier;
  efficiencyScore: number;
  performanceScore: number;
  qualityScore: number;
  volumeScore: number;
  topStrength?: string | null;
  topWeakness?: string | null;
  recommendations?: string[];
  rank?: number;
  showDetails?: boolean;
}

export function PerformanceScoreDisplay({
  overallScore,
  performanceTier,
  efficiencyScore,
  performanceScore,
  qualityScore,
  volumeScore,
  topStrength,
  topWeakness,
  recommendations,
  rank,
  showDetails = false,
}: PerformanceScoreDisplayProps) {
  
  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-green-600 dark:text-green-400';
    if (score >= 70) return 'text-blue-600 dark:text-blue-400';
    if (score >= 50) return 'text-gray-600 dark:text-gray-400';
    if (score >= 30) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600 dark:text-red-400';
  };
  
  if (!showDetails) {
    return (
      <PerformanceBadge 
        tier={performanceTier} 
        score={overallScore} 
        rank={rank}
        showIcon
        showScore
        showRank={!!rank}
      />
    );
  }
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground mb-1">Overall Performance</p>
          <PerformanceBadge 
            tier={performanceTier} 
            score={overallScore} 
            rank={rank}
            showIcon
            showScore
            showRank={!!rank}
            size="lg"
          />
        </div>
        <div className="text-right">
          <p className={`text-4xl font-bold ${getScoreColor(overallScore)}`}>
            {overallScore}
          </p>
          <p className="text-xs text-muted-foreground">out of 100</p>
        </div>
      </div>
      
      {/* Component Scores */}
      <div className="grid grid-cols-2 gap-2 pt-3 border-t">
        <div>
          <p className="text-xs text-muted-foreground mb-1">Efficiency</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full ${getScoreColor(efficiencyScore)} bg-current`}
                style={{ width: `${efficiencyScore}%` }}
              />
            </div>
            <span className={`text-sm font-semibold ${getScoreColor(efficiencyScore)}`}>
              {efficiencyScore}
            </span>
          </div>
        </div>
        
        <div>
          <p className="text-xs text-muted-foreground mb-1">Performance</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full ${getScoreColor(performanceScore)} bg-current`}
                style={{ width: `${performanceScore}%` }}
              />
            </div>
            <span className={`text-sm font-semibold ${getScoreColor(performanceScore)}`}>
              {performanceScore}
            </span>
          </div>
        </div>
        
        <div>
          <p className="text-xs text-muted-foreground mb-1">Quality</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full ${getScoreColor(qualityScore)} bg-current`}
                style={{ width: `${qualityScore}%` }}
              />
            </div>
            <span className={`text-sm font-semibold ${getScoreColor(qualityScore)}`}>
              {qualityScore}
            </span>
          </div>
        </div>
        
        <div>
          <p className="text-xs text-muted-foreground mb-1">Volume</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full ${getScoreColor(volumeScore)} bg-current`}
                style={{ width: `${volumeScore}%` }}
              />
            </div>
            <span className={`text-sm font-semibold ${getScoreColor(volumeScore)}`}>
              {volumeScore}
            </span>
          </div>
        </div>
      </div>
      
      {/* Strengths & Weaknesses */}
      {(topStrength || topWeakness) && (
        <div className="pt-3 border-t space-y-2">
          {topStrength && (
            <div className="flex items-start gap-2">
              <Check className="h-4 w-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold">Top Strength</p>
                <p className="text-xs text-muted-foreground">{topStrength}</p>
              </div>
            </div>
          )}
          {topWeakness && (
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold">Needs Improvement</p>
                <p className="text-xs text-muted-foreground">{topWeakness}</p>
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Recommendations */}
      {recommendations && recommendations.length > 0 && (
        <div className="pt-3 border-t">
          <p className="text-xs font-semibold mb-2">Recommendations</p>
          <ul className="space-y-1">
            {recommendations.slice(0, 3).map((rec, idx) => (
              <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1.5">
                <span className="text-primary mt-0.5">•</span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
