import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, DollarSign, Lightbulb, Info, Sparkles, MapPin, ExternalLink } from "lucide-react";
import Link from "next/link";
import { getOptimizedImageUrl } from '@/lib/imageUtils';
import { cleanVehicleTitle } from '@/lib/utils';
import { SCOUT_CONFIG } from "@/config/scout";
import { PoweredByIQ } from "@/components/Scout/PoweredByIQ";

interface ContextualInsight {
  narrative: string;
  keySpecs: Array<{ label: string; value: string; highlight?: boolean }>;
  buyingTips: string[];
  marketContext: string;
}

interface TopDeal {
  id: number;
  title: string;
  year: number | null;
  make: string | null;
  model: string | null;
  price: number;
  percentBelowMarket: number;
  imageUrl: string | null;
  dealerName: string | null;
  city: string | null;
  state: string | null;
}

interface AISearchSummaryProps {
  summary: {
    totalResults: number;
    analyzedCount?: number;
    averagePrice: number;
    medianPrice: number;
    priceRange: { min: number; max: number };
    percentBelowMarket: number;
    significantDealsCount?: number;
    topDeals?: TopDeal[];
    topFeatures: Array<{ feature: string; count: number; percentage: number }>;
    dealBreakdown: {
      exceptional: number;
      great: number;
      good: number;
    };
  };
  contextualInsight?: ContextualInsight;
  vertical: string;
}

export function AISearchSummary({ summary, contextualInsight, vertical }: AISearchSummaryProps) {
  // Early return if summary is undefined
  if (!summary) {
    return null;
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getVerticalPlural = (vertical: string): string => {
    const pluralMap: Record<string, string> = {
      'rv': 'RVs',
      'boat': 'boats',
      'cycle': 'motorcycles',
      'atv': 'ATVs',
      'auto': 'vehicles',
      'snowmobile': 'snowmobiles',
    };
    return pluralMap[vertical] || `${vertical}s`;
  };

  const dealBreakdown = summary.dealBreakdown || { exceptional: 0, great: 0, good: 0 };
  const totalDeals = dealBreakdown.exceptional + dealBreakdown.great + dealBreakdown.good;

  return (
    <Card data-testid="card-ai-summary" className="mb-6 border-amber-200 dark:border-amber-800">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 flex-wrap">
          <Sparkles className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
            {SCOUT_CONFIG.headings.searchInsights}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            (based on a large sampling of results)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {contextualInsight?.narrative && contextualInsight.narrative.trim() && (
          <div className="bg-primary/5 rounded-lg p-4 border border-primary/10">
            <p className="text-sm leading-relaxed" data-testid="text-ai-narrative">
              {contextualInsight.narrative.replace(/Found \d+[,\d]* \w+ matching your search\.?\s*/i, '').trim()}
            </p>
            {contextualInsight.marketContext && contextualInsight.marketContext.trim() && (
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                <Info className="w-3 h-3" />
                {contextualInsight.marketContext}
              </p>
            )}
          </div>
        )}

        {contextualInsight?.keySpecs && contextualInsight.keySpecs.filter(spec => spec?.label?.trim() && spec?.value?.trim() && spec.label.toLowerCase() !== 'results').length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {contextualInsight.keySpecs
              .filter(spec => spec?.label?.trim() && spec?.value?.trim() && spec.label.toLowerCase() !== 'results')
              .map((spec, idx) => (
                <div 
                  key={idx} 
                  className={`p-3 rounded-lg border ${spec.highlight ? 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800' : 'bg-muted/30'}`}
                >
                  <p className="text-xs text-muted-foreground">{spec.label}</p>
                  <p className={`text-sm font-semibold ${spec.highlight ? 'text-green-700 dark:text-green-400' : ''}`}>
                    {spec.value}
                  </p>
                </div>
              ))}
          </div>
        )}

        {contextualInsight?.buyingTips && contextualInsight.buyingTips.filter(tip => tip?.trim()).length > 0 && (
          <div className="pt-2">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <p className="text-sm font-medium">Buying Tips</p>
            </div>
            <ul className="space-y-1">
              {contextualInsight.buyingTips
                .filter(tip => tip?.trim())
                .map((tip, idx) => (
                  <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-0.5">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Total Results</p>
            <p className="text-2xl font-bold" data-testid="text-total-results">
              {summary.totalResults.toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground">
              {getVerticalPlural(vertical)} matching your search
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Average Price</p>
            <p className="text-2xl font-bold" data-testid="text-average-price">
              {formatPrice(summary.averagePrice)}
            </p>
            <p className="text-xs text-muted-foreground">
              Median: {formatPrice(summary.medianPrice)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Price Range</p>
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-muted-foreground" />
              <p className="text-lg font-bold" data-testid="text-price-range">
                {formatPrice(summary.priceRange.min)} - {formatPrice(summary.priceRange.max)}
              </p>
            </div>
          </div>
        </div>

        {summary.topDeals && summary.topDeals.length > 0 && (
          <div className="pt-4 border-t">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-green-500" />
                <p className="text-sm font-medium">Top {summary.topDeals.length} Deals</p>
              </div>
              <p className="text-xs text-muted-foreground">Sorted by biggest discount</p>
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
              {summary.topDeals.map((deal, idx) => (
                <Link 
                  key={deal.id} 
                  href={`/${vertical}/vehicle/${deal.id}`}
                  className="block"
                >
                  <div 
                    className="flex items-center gap-3 p-2 rounded-lg border bg-card hover:bg-muted/50 transition-colors cursor-pointer"
                    data-testid={`top-deal-${deal.id}`}
                  >
                    <div className="flex-shrink-0 w-6 text-center">
                      <span className="text-xs font-bold text-muted-foreground">#{idx + 1}</span>
                    </div>
                    {deal.imageUrl && (
                      <div className="flex-shrink-0 w-16 h-12 rounded overflow-hidden bg-muted">
                        <img 
                          src={getOptimizedImageUrl(deal.imageUrl, 'thumbnail')} 
                          alt={cleanVehicleTitle(deal.title)}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{cleanVehicleTitle(deal.title)}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {deal.city && deal.state && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {deal.city}, {deal.state}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="text-sm font-bold">{formatPrice(deal.price)}</p>
                      <Badge variant="default" className="bg-green-600 text-xs">
                        {deal.percentBelowMarket}% below
                      </Badge>
                    </div>
                    <ExternalLink className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 pt-3 border-t">
          <PoweredByIQ size="sm" />
        </div>
      </CardContent>
    </Card>
  );
}
