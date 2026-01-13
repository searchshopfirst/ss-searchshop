import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, ArrowRight, Loader2, Brain, ChevronRight, MessageSquare, Send, RefreshCw, Trophy, TrendingUp, Lightbulb, Scale, DollarSign, Target, GraduationCap, Building2, Layers, Ruler, BarChart3, Wrench, Thermometer, Calendar, CheckCircle2, AlertTriangle, BookOpen, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import SEOHead from "@/components/SEOHead";
import VehicleCard from "@/components/VehicleCard";
import Footer from "@/components/Footer";
import { useZipcode } from "@/hooks/use-zipcode";

interface RankingItem {
  rank: number;
  name: string;
  highlight: string;
  whyNotable: string;
  priceRange?: string;
}

interface ComparisonTable {
  title: string;
  items: string[];
  categories: Array<{
    category: string;
    values: Record<string, string>;
  }>;
  verdict?: string;
}

interface BudgetBreakdown {
  title: string;
  tiers: Array<{
    tier: string;
    priceRange: string;
    whatToExpect: string[];
    recommendedTypes: string[];
  }>;
  valuePicks?: string[];
}

interface UseCaseGuide {
  title: string;
  useCase: string;
  essentialFeatures: Array<{ feature: string; why: string }>;
  recommendedTypes: string[];
  thingsToConsider: string[];
  avoidIf?: string[];
}

interface BrandProfile {
  name: string;
  overview: string;
  founded?: string;
  headquarters?: string;
  reputation: string;
  pricePositioning: string;
  popularModels: Array<{ model: string; description: string }>;
  prosAndCons: { pros: string[]; cons: string[] };
}

interface BeginnerGuide {
  title: string;
  introduction: string;
  whatToLookFor: Array<{ item: string; explanation: string }>;
  commonMistakes: string[];
  recommendedStartingPoints: Array<{ type: string; why: string; priceRange: string }>;
  nextSteps: string[];
}

interface FeatureGuide {
  feature: string;
  whyItMatters: string;
  typesWithFeature: string[];
  priceImpact: string;
  alternatives?: string[];
  considerations: string[];
}

interface SizeGuide {
  title: string;
  sizeCategories: Array<{
    category: string;
    dimensions?: string;
    sleeps?: string;
    tradeoffs: string[];
    bestFor: string[];
  }>;
  recommendation?: string;
}

interface MarketTrends {
  title: string;
  currentState: string;
  pricingTrend: 'rising' | 'falling' | 'stable';
  seasonalTips: string[];
  forecast: string;
  buyingAdvice: string;
}

interface EducationalGuide {
  title: string;
  introduction: string;
  steps: Array<{ step: number; title: string; details: string }>;
  checklist: string[];
  proTips: string[];
}

interface ProblemSolvingGuide {
  problem: string;
  solutions: Array<{
    solution: string;
    howItHelps: string;
    recommendedSpecs?: string;
    exampleTypes: string[];
  }>;
  whatToAvoid: string[];
}

interface ClimateGuide {
  climate: string;
  essentialFeatures: Array<{ feature: string; why: string }>;
  recommendedTypes: string[];
  maintenanceTips: string[];
  warnings?: string[];
}

interface ActivityGuide {
  activity: string;
  requirements: Array<{ requirement: string; explanation: string }>;
  recommendedTypes: string[];
  seasonalConsiderations?: string[];
  gearTips?: string[];
}

type QueryType = 
  | 'ranking' | 'comparison' | 'budget' | 'useCase' | 'beginner'
  | 'brand' | 'model' | 'feature' | 'size' | 'market'
  | 'problemSolving' | 'location' | 'educational' | 'family' | 'seasonal' | 'general';

interface StructuredInsights {
  queryType?: QueryType;
  rankingTable?: {
    title: string;
    items: RankingItem[];
  };
  comparisons?: Array<{
    category: string;
    items: Array<{ name: string; value: string }>;
  }>;
  comparisonTable?: ComparisonTable;
  budgetBreakdown?: BudgetBreakdown;
  useCaseGuide?: UseCaseGuide;
  brandProfile?: BrandProfile;
  beginnerGuide?: BeginnerGuide;
  featureGuide?: FeatureGuide;
  sizeGuide?: SizeGuide;
  marketTrends?: MarketTrends;
  educationalGuide?: EducationalGuide;
  problemSolvingGuide?: ProblemSolvingGuide;
  climateGuide?: ClimateGuide;
  activityGuide?: ActivityGuide;
  highlights?: string[];
  marketNarrative?: string;
}

interface AIContextResponse {
  context: {
    summary: string;
    keyPoints: string[];
    priceInsight: string;
    recommendation: string;
  };
  vehicles: any[];
  totalCount: number;
  searchParams: Record<string, string>;
  vertical: string;
  confidence: number;
  originalQuery: string;
  intent?: 'informational' | 'transactional' | 'hybrid';
  structured?: StructuredInsights;
}

const followUpSuggestions = [
  "Show me only those with the best deals",
  "What about newer models from the last 2 years?",
  "Can you find similar options under a lower budget?",
  "Show me ones from highly-rated dealers",
  "Which ones have the most features?",
  "What are the most popular makes?"
];

const loadingMessages = [
  { icon: "🤔", text: "Reading your request..." },
  { icon: "🧠", text: "Analyzing your search..." },
  { icon: "🔍", text: "Finding matching vehicles..." },
  { icon: "📊", text: "Generating insights..." },
  { icon: "✨", text: "Preparing your results..." },
];

export default function AISearchResults() {
  const [, setLocation] = useLocation();
  const [followUpQuery, setFollowUpQuery] = useState("");
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
  const { savedZipcode } = useZipcode();
  
  // Use window.location.search for query params
  const searchParams = new URLSearchParams(window.location.search);
  const originalQuery = searchParams.get("q") || "";
  const vertical = searchParams.get("vertical") || "rv";

  const { data, isLoading, error } = useQuery<AIContextResponse>({
    queryKey: ["/api/ai-search/results", originalQuery, vertical, savedZipcode],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("q", originalQuery);
      params.set("vertical", vertical);
      if (savedZipcode) params.set("zipcode", savedZipcode);
      
      const response = await fetch(`/api/ai-search/results?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch AI results");
      return response.json();
    },
    enabled: !!originalQuery,
  });

  useEffect(() => {
    if (!isLoading) {
      setCurrentMessageIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentMessageIndex((prev) => (prev + 1) % loadingMessages.length);
    }, 1500);

    return () => clearInterval(interval);
  }, [isLoading]);

  const handleFollowUp = (query: string) => {
    // Use the detected vertical from the API response, not the URL param
    const detectedVertical = data?.vertical || vertical;
    const baseQuery = data?.originalQuery || originalQuery;
    const combinedQuery = `${baseQuery}. ${query}`;
    const params = new URLSearchParams();
    params.set("q", combinedQuery);
    params.set("vertical", detectedVertical);
    // Use window.location for proper navigation with query params
    window.location.href = `/ai-search/results?${params.toString()}`;
  };

  const handleNewSearch = () => {
    setLocation("/ai-search");
  };

  const handleViewAllResults = () => {
    if (data?.searchParams && data?.vertical) {
      const params = new URLSearchParams(data.searchParams);
      params.set("aiSearch", "true");
      setLocation(`/${data.vertical}/search?${params.toString()}`);
    }
  };

  if (isLoading) {
    return (
      <>
        <SEOHead
          title="AI Search Results - Finding Your Perfect Vehicle"
          description="AI-powered vehicle search results"
          ogType="website"
        />
        <div className="min-h-screen bg-gradient-to-b from-purple-50/30 via-gray-50 to-white dark:from-purple-950/20 dark:via-gray-900 dark:to-gray-950 flex items-center justify-center">
          <div className="text-center space-y-6 p-8">
            <div className="relative inline-flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-full blur-xl animate-pulse" />
              <div className="relative flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 shadow-lg">
                <Brain className="w-10 h-10 text-white animate-pulse" />
              </div>
              <Loader2 className="absolute w-28 h-28 text-purple-500/50 animate-spin" style={{ animationDuration: '3s' }} />
            </div>
            
            <div className="space-y-3 min-h-[80px]">
              <div className="text-4xl animate-bounce" style={{ animationDuration: '1.5s' }}>
                {loadingMessages[currentMessageIndex].icon}
              </div>
              <p className="text-xl font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                {loadingMessages[currentMessageIndex].text}
              </p>
              <p className="text-muted-foreground">
                "{originalQuery}"
              </p>
            </div>
            
            <div className="flex items-center justify-center gap-2">
              {loadingMessages.map((_, idx) => (
                <div
                  key={idx}
                  className={`h-2 rounded-full transition-all duration-500 ${
                    idx === currentMessageIndex
                      ? 'w-8 bg-gradient-to-r from-blue-500 to-purple-500'
                      : 'w-2 bg-muted'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <SEOHead
          title="AI Search - Error"
          description="Unable to process search"
          ogType="website"
        />
        <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950 flex items-center justify-center">
          <div className="text-center space-y-4 p-8">
            <div className="w-16 h-16 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-destructive" />
            </div>
            <h2 className="text-xl font-semibold">Something went wrong</h2>
            <p className="text-muted-foreground">We couldn't process your search. Please try again.</p>
            <Button onClick={handleNewSearch}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
          </div>
        </div>
      </>
    );
  }

  const verticalLabels: Record<string, string> = {
    rv: "RVs",
    boat: "Boats",
    cycle: "Motorcycles",
    atv: "ATVs",
    auto: "Vehicles",
    snowmobile: "Snowmobiles"
  };

  return (
    <>
      <SEOHead
        title={`AI Search: ${originalQuery} - Results`}
        description={`AI-powered search results for ${originalQuery}`}
        ogType="website"
      />
      
      <div className="min-h-screen bg-gradient-to-b from-purple-50/30 via-gray-50 to-white dark:from-purple-950/20 dark:via-gray-900 dark:to-gray-950">
        <div className="max-w-5xl mx-auto px-4 py-8">
          {/* Query Header */}
          <div className="mb-8">
            <div className="flex items-center gap-2 text-sm mb-2">
              <Sparkles className="w-4 h-4 text-purple-500" />
              <span className="bg-gradient-to-r from-purple-600 to-blue-500 bg-clip-text text-transparent font-medium">AI Search Results</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">
              {originalQuery}
            </h1>
          </div>

          {/* Low Confidence Warning - only show for very low confidence AND no results */}
          {data.confidence < 25 && data.totalCount === 0 && (
            <Card className="p-4 mb-4 border-amber-500/30 bg-amber-50 dark:bg-amber-950/20">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                    I may not have understood your search perfectly
                  </p>
                  <p className="text-sm text-amber-700 dark:text-amber-400/80 mt-1">
                    Try being more specific, like "Class A RVs under $100k" or "used fishing boats with outboard motors"
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* AI Context Card */}
          <Card className="p-6 mb-8 border-purple-500/20 bg-gradient-to-br from-purple-50/50 via-blue-50/30 to-transparent dark:from-purple-950/30 dark:via-blue-950/20 dark:to-transparent">
            <div className="space-y-4">
              <p className="text-foreground leading-relaxed">
                {data.context.summary}
              </p>
              
              {data.context.keyPoints.length > 0 && (
                <div className="space-y-2">
                  {data.context.keyPoints.map((point, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <ChevronRight className="w-4 h-4 text-purple-500 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-muted-foreground">{point}</p>
                    </div>
                  ))}
                </div>
              )}
              
              {data.context.priceInsight && (
                <div className="p-3 rounded-lg bg-card border border-purple-200/50 dark:border-purple-800/30">
                  <p className="text-sm font-medium text-foreground mb-1">Price Insight</p>
                  <p className="text-sm text-muted-foreground">{data.context.priceInsight}</p>
                </div>
              )}
              
              {data.context.recommendation && (
                <p className="text-sm text-purple-600 dark:text-purple-400 font-medium">
                  {data.context.recommendation}
                </p>
              )}
            </div>
          </Card>

          {/* Ranking Table - for informational queries */}
          {data.structured?.rankingTable && (
            <Card className="p-6 mb-8 border-amber-500/20 bg-gradient-to-br from-amber-50/50 to-transparent dark:from-amber-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground" data-testid="ranking-table-title">
                  {data.structured.rankingTable.title}
                </h2>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="ranking-table">
                  <thead>
                    <tr className="border-b border-amber-200/50 dark:border-amber-800/30">
                      <th className="text-left py-2 px-2 font-medium text-muted-foreground w-12">#</th>
                      <th className="text-left py-2 px-2 font-medium text-muted-foreground">Model</th>
                      <th className="text-left py-2 px-2 font-medium text-muted-foreground hidden md:table-cell">Type</th>
                      <th className="text-left py-2 px-2 font-medium text-muted-foreground hidden lg:table-cell">Price Range</th>
                      <th className="text-left py-2 px-2 font-medium text-muted-foreground">Why Notable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.structured.rankingTable.items.map((item, idx) => (
                      <tr 
                        key={idx} 
                        className="border-b border-amber-100/50 dark:border-amber-900/20 last:border-0 hover:bg-amber-50/50 dark:hover:bg-amber-950/30 transition-colors"
                        data-testid={`ranking-row-${item.rank}`}
                      >
                        <td className="py-3 px-2">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                            item.rank === 1 ? 'bg-amber-500 text-white' :
                            item.rank === 2 ? 'bg-gray-400 text-white' :
                            item.rank === 3 ? 'bg-amber-700 text-white' :
                            'bg-muted text-muted-foreground'
                          }`}>
                            {item.rank}
                          </span>
                        </td>
                        <td className="py-3 px-2 font-medium text-foreground">{item.name}</td>
                        <td className="py-3 px-2 text-muted-foreground hidden md:table-cell">{item.highlight}</td>
                        <td className="py-3 px-2 text-muted-foreground hidden lg:table-cell">{item.priceRange || '-'}</td>
                        <td className="py-3 px-2 text-muted-foreground text-sm">{item.whyNotable}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Highlights */}
              {data.structured.highlights && data.structured.highlights.length > 0 && (
                <div className="mt-4 pt-4 border-t border-amber-200/50 dark:border-amber-800/30">
                  <div className="flex items-center gap-2 mb-2">
                    <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-sm font-medium text-foreground">Key Insights</span>
                  </div>
                  <div className="space-y-1">
                    {data.structured.highlights.map((highlight, idx) => (
                      <p key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                        <TrendingUp className="w-3 h-3 mt-1 text-amber-500 flex-shrink-0" />
                        {highlight}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Market Narrative */}
              {data.structured.marketNarrative && (
                <div className="mt-4 p-3 rounded-lg bg-card border">
                  <p className="text-sm text-muted-foreground">{data.structured.marketNarrative}</p>
                </div>
              )}
            </Card>
          )}

          {/* Comparison Table - for vs-style queries */}
          {data.structured?.comparisonTable && (
            <Card className="p-6 mb-8 border-blue-500/20 bg-gradient-to-br from-blue-50/50 to-transparent dark:from-blue-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center">
                  <Scale className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.comparisonTable.title}
                </h2>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-blue-200/50 dark:border-blue-800/30">
                      <th className="text-left py-2 px-3 font-medium text-muted-foreground">Category</th>
                      {data.structured.comparisonTable.items.map((item, idx) => (
                        <th key={idx} className="text-left py-2 px-3 font-medium text-foreground">{item}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.structured.comparisonTable.categories.map((cat, idx) => (
                      <tr key={idx} className="border-b border-blue-100/50 dark:border-blue-900/20 last:border-0">
                        <td className="py-3 px-3 font-medium text-foreground">{cat.category}</td>
                        {data.structured?.comparisonTable?.items.map((item, itemIdx) => (
                          <td key={itemIdx} className="py-3 px-3 text-muted-foreground">{cat.values[item] || '-'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {data.structured.comparisonTable.verdict && (
                <div className="mt-4 p-3 rounded-lg bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200/30 dark:border-blue-800/30">
                  <p className="text-sm font-medium text-blue-800 dark:text-blue-300">Verdict:</p>
                  <p className="text-sm text-blue-700 dark:text-blue-400">{data.structured.comparisonTable.verdict}</p>
                </div>
              )}
            </Card>
          )}

          {/* Budget Breakdown - for budget queries */}
          {data.structured?.budgetBreakdown && (
            <Card className="p-6 mb-8 border-green-500/20 bg-gradient-to-br from-green-50/50 to-transparent dark:from-green-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.budgetBreakdown.title}
                </h2>
              </div>
              
              <div className="grid gap-4 md:grid-cols-3">
                {data.structured.budgetBreakdown.tiers.map((tier, idx) => (
                  <div key={idx} className="p-4 rounded-lg bg-card border">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-foreground">{tier.tier}</span>
                      <span className="text-sm text-green-600 dark:text-green-400">{tier.priceRange}</span>
                    </div>
                    <ul className="space-y-1 mb-3">
                      {tier.whatToExpect.map((item, i) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                          <ChevronRight className="w-3 h-3 mt-1 flex-shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    {tier.recommendedTypes.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {tier.recommendedTypes.map((type, i) => (
                          <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300">
                            {type}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              
              {data.structured.budgetBreakdown.valuePicks && data.structured.budgetBreakdown.valuePicks.length > 0 && (
                <div className="mt-4 p-3 rounded-lg bg-green-50/50 dark:bg-green-950/30 border border-green-200/30 dark:border-green-800/30">
                  <p className="text-sm font-medium text-green-800 dark:text-green-300 mb-2">Value Picks:</p>
                  <ul className="space-y-1">
                    {data.structured.budgetBreakdown.valuePicks.map((pick, idx) => (
                      <li key={idx} className="text-sm text-green-700 dark:text-green-400 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        {pick}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Use Case Guide - for lifestyle/family queries */}
          {data.structured?.useCaseGuide && (
            <Card className="p-6 mb-8 border-purple-500/20 bg-gradient-to-br from-purple-50/50 to-transparent dark:from-purple-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center">
                  <Target className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.useCaseGuide.title}
                </h2>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">Essential Features</h3>
                  <div className="grid gap-2 md:grid-cols-2">
                    {data.structured.useCaseGuide.essentialFeatures.map((f, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-card border">
                        <p className="font-medium text-foreground">{f.feature}</p>
                        <p className="text-sm text-muted-foreground">{f.why}</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                {data.structured.useCaseGuide.recommendedTypes.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-foreground mb-2">Recommended Types</h3>
                    <div className="flex flex-wrap gap-2">
                      {data.structured.useCaseGuide.recommendedTypes.map((type, idx) => (
                        <span key={idx} className="px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-sm">
                          {type}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {data.structured.useCaseGuide.thingsToConsider.length > 0 && (
                  <div className="p-3 rounded-lg bg-card border">
                    <h3 className="text-sm font-medium text-foreground mb-2">Things to Consider</h3>
                    <ul className="space-y-1">
                      {data.structured.useCaseGuide.thingsToConsider.map((item, idx) => (
                        <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                          <Lightbulb className="w-4 h-4 mt-0.5 text-purple-500 flex-shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Beginner Guide */}
          {data.structured?.beginnerGuide && (
            <Card className="p-6 mb-8 border-teal-500/20 bg-gradient-to-br from-teal-50/50 to-transparent dark:from-teal-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-teal-500/10 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.beginnerGuide.title}
                </h2>
              </div>
              
              <p className="text-muted-foreground mb-4">{data.structured.beginnerGuide.introduction}</p>
              
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">What to Look For</h3>
                  <div className="space-y-2">
                    {data.structured.beginnerGuide.whatToLookFor.map((item, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-card border">
                        <p className="font-medium text-foreground">{item.item}</p>
                        <p className="text-sm text-muted-foreground">{item.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                {data.structured.beginnerGuide.commonMistakes.length > 0 && (
                  <div className="p-3 rounded-lg bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/30 dark:border-amber-800/30">
                    <h3 className="text-sm font-medium text-amber-800 dark:text-amber-300 mb-2 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      Common Mistakes to Avoid
                    </h3>
                    <ul className="space-y-1">
                      {data.structured.beginnerGuide.commonMistakes.map((mistake, idx) => (
                        <li key={idx} className="text-sm text-amber-700 dark:text-amber-400">{mistake}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                {data.structured.beginnerGuide.recommendedStartingPoints.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-foreground mb-2">Recommended Starting Points</h3>
                    <div className="grid gap-2 md:grid-cols-2">
                      {data.structured.beginnerGuide.recommendedStartingPoints.map((rec, idx) => (
                        <div key={idx} className="p-3 rounded-lg bg-card border">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-medium text-foreground">{rec.type}</span>
                            <span className="text-xs text-teal-600 dark:text-teal-400">{rec.priceRange}</span>
                          </div>
                          <p className="text-sm text-muted-foreground">{rec.why}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Brand Profile */}
          {data.structured?.brandProfile && (
            <Card className="p-6 mb-8 border-indigo-500/20 bg-gradient-to-br from-indigo-50/50 to-transparent dark:from-indigo-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.brandProfile.name}
                </h2>
              </div>
              
              <p className="text-muted-foreground mb-4">{data.structured.brandProfile.overview}</p>
              
              <div className="grid gap-4 md:grid-cols-2 mb-4">
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground">Reputation</p>
                  <p className="text-sm text-muted-foreground">{data.structured.brandProfile.reputation}</p>
                </div>
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground">Price Positioning</p>
                  <p className="text-sm text-muted-foreground">{data.structured.brandProfile.pricePositioning}</p>
                </div>
              </div>
              
              {data.structured.brandProfile.popularModels.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-foreground mb-2">Popular Models</h3>
                  <div className="grid gap-2 md:grid-cols-2">
                    {data.structured.brandProfile.popularModels.map((model, idx) => (
                      <div key={idx} className="p-2 rounded bg-card border">
                        <span className="font-medium text-foreground">{model.model}</span>
                        <span className="text-muted-foreground"> - {model.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-3 rounded-lg bg-green-50/50 dark:bg-green-950/30 border border-green-200/30 dark:border-green-800/30">
                  <p className="text-sm font-medium text-green-800 dark:text-green-300 mb-2">Pros</p>
                  <ul className="space-y-1">
                    {data.structured.brandProfile.prosAndCons.pros.map((pro, idx) => (
                      <li key={idx} className="text-sm text-green-700 dark:text-green-400 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        {pro}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-red-50/50 dark:bg-red-950/30 border border-red-200/30 dark:border-red-800/30">
                  <p className="text-sm font-medium text-red-800 dark:text-red-300 mb-2">Cons</p>
                  <ul className="space-y-1">
                    {data.structured.brandProfile.prosAndCons.cons.map((con, idx) => (
                      <li key={idx} className="text-sm text-red-700 dark:text-red-400 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        {con}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          )}

          {/* Feature Guide */}
          {data.structured?.featureGuide && (
            <Card className="p-6 mb-8 border-orange-500/20 bg-gradient-to-br from-orange-50/50 to-transparent dark:from-orange-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center">
                  <Layers className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.featureGuide.feature}
                </h2>
              </div>
              
              <p className="text-muted-foreground mb-4">{data.structured.featureGuide.whyItMatters}</p>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground mb-2">Types with this feature</p>
                  <div className="flex flex-wrap gap-1">
                    {data.structured.featureGuide.typesWithFeature.map((type, idx) => (
                      <span key={idx} className="text-xs px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300">
                        {type}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground">Price Impact</p>
                  <p className="text-sm text-muted-foreground">{data.structured.featureGuide.priceImpact}</p>
                </div>
              </div>
              
              {data.structured.featureGuide.considerations.length > 0 && (
                <div className="mt-4 p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground mb-2">Considerations</p>
                  <ul className="space-y-1">
                    {data.structured.featureGuide.considerations.map((item, idx) => (
                      <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 mt-0.5 text-orange-500 flex-shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Size Guide */}
          {data.structured?.sizeGuide && (
            <Card className="p-6 mb-8 border-cyan-500/20 bg-gradient-to-br from-cyan-50/50 to-transparent dark:from-cyan-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-cyan-500/10 flex items-center justify-center">
                  <Ruler className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.sizeGuide.title}
                </h2>
              </div>
              
              <div className="grid gap-4 md:grid-cols-3">
                {data.structured.sizeGuide.sizeCategories.map((cat, idx) => (
                  <div key={idx} className="p-4 rounded-lg bg-card border">
                    <h3 className="font-semibold text-foreground mb-2">{cat.category}</h3>
                    {cat.dimensions && <p className="text-xs text-cyan-600 dark:text-cyan-400 mb-1">{cat.dimensions}</p>}
                    {cat.sleeps && <p className="text-sm text-muted-foreground mb-2">Sleeps: {cat.sleeps}</p>}
                    {cat.tradeoffs.length > 0 && (
                      <div className="mb-2">
                        <p className="text-xs font-medium text-muted-foreground">Trade-offs:</p>
                        <ul className="text-sm text-muted-foreground">
                          {cat.tradeoffs.map((t, i) => <li key={i}>• {t}</li>)}
                        </ul>
                      </div>
                    )}
                    {cat.bestFor.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Best for:</p>
                        <ul className="text-sm text-muted-foreground">
                          {cat.bestFor.map((b, i) => <li key={i}>• {b}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              
              {data.structured.sizeGuide.recommendation && (
                <div className="mt-4 p-3 rounded-lg bg-cyan-50/50 dark:bg-cyan-950/30 border border-cyan-200/30 dark:border-cyan-800/30">
                  <p className="text-sm text-cyan-700 dark:text-cyan-300">{data.structured.sizeGuide.recommendation}</p>
                </div>
              )}
            </Card>
          )}

          {/* Market Trends */}
          {data.structured?.marketTrends && (
            <Card className="p-6 mb-8 border-rose-500/20 bg-gradient-to-br from-rose-50/50 to-transparent dark:from-rose-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.marketTrends.title}
                </h2>
              </div>
              
              <p className="text-muted-foreground mb-4">{data.structured.marketTrends.currentState}</p>
              
              <div className="grid gap-4 md:grid-cols-2 mb-4">
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground">Pricing Trend</p>
                  <p className={`text-sm font-medium ${
                    data.structured.marketTrends.pricingTrend === 'rising' ? 'text-red-600' :
                    data.structured.marketTrends.pricingTrend === 'falling' ? 'text-green-600' :
                    'text-yellow-600'
                  }`}>
                    {data.structured.marketTrends.pricingTrend.charAt(0).toUpperCase() + data.structured.marketTrends.pricingTrend.slice(1)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground">Forecast</p>
                  <p className="text-sm text-muted-foreground">{data.structured.marketTrends.forecast}</p>
                </div>
              </div>
              
              {data.structured.marketTrends.seasonalTips.length > 0 && (
                <div className="p-3 rounded-lg bg-card border mb-4">
                  <p className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Seasonal Tips
                  </p>
                  <ul className="space-y-1">
                    {data.structured.marketTrends.seasonalTips.map((tip, idx) => (
                      <li key={idx} className="text-sm text-muted-foreground">{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="p-3 rounded-lg bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200/30 dark:border-rose-800/30">
                <p className="text-sm font-medium text-rose-800 dark:text-rose-300">Buying Advice:</p>
                <p className="text-sm text-rose-700 dark:text-rose-400">{data.structured.marketTrends.buyingAdvice}</p>
              </div>
            </Card>
          )}

          {/* Educational Guide */}
          {data.structured?.educationalGuide && (
            <Card className="p-6 mb-8 border-sky-500/20 bg-gradient-to-br from-sky-50/50 to-transparent dark:from-sky-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-sky-500/10 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured.educationalGuide.title}
                </h2>
              </div>
              
              <p className="text-muted-foreground mb-4">{data.structured.educationalGuide.introduction}</p>
              
              <div className="space-y-3 mb-4">
                {data.structured.educationalGuide.steps.map((step) => (
                  <div key={step.step} className="flex gap-3 p-3 rounded-lg bg-card border">
                    <div className="w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      {step.step}
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{step.title}</p>
                      <p className="text-sm text-muted-foreground">{step.details}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              {data.structured.educationalGuide.checklist.length > 0 && (
                <div className="p-3 rounded-lg bg-card border mb-4">
                  <p className="text-sm font-medium text-foreground mb-2">Checklist</p>
                  <ul className="space-y-1">
                    {data.structured.educationalGuide.checklist.map((item, idx) => (
                      <li key={idx} className="text-sm text-muted-foreground flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-sky-500" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {data.structured.educationalGuide.proTips.length > 0 && (
                <div className="p-3 rounded-lg bg-sky-50/50 dark:bg-sky-950/30 border border-sky-200/30 dark:border-sky-800/30">
                  <p className="text-sm font-medium text-sky-800 dark:text-sky-300 mb-2">Pro Tips</p>
                  <ul className="space-y-1">
                    {data.structured.educationalGuide.proTips.map((tip, idx) => (
                      <li key={idx} className="text-sm text-sky-700 dark:text-sky-400 flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Problem Solving Guide */}
          {data.structured?.problemSolvingGuide && (
            <Card className="p-6 mb-8 border-violet-500/20 bg-gradient-to-br from-violet-50/50 to-transparent dark:from-violet-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-violet-500/10 flex items-center justify-center">
                  <Wrench className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  Solutions for: {data.structured.problemSolvingGuide.problem}
                </h2>
              </div>
              
              <div className="space-y-3 mb-4">
                {data.structured.problemSolvingGuide.solutions.map((sol, idx) => (
                  <div key={idx} className="p-4 rounded-lg bg-card border">
                    <p className="font-medium text-foreground mb-1">{sol.solution}</p>
                    <p className="text-sm text-muted-foreground mb-2">{sol.howItHelps}</p>
                    {sol.recommendedSpecs && (
                      <p className="text-xs text-violet-600 dark:text-violet-400">Specs: {sol.recommendedSpecs}</p>
                    )}
                    {sol.exampleTypes.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {sol.exampleTypes.map((type, i) => (
                          <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300">
                            {type}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              
              {data.structured.problemSolvingGuide.whatToAvoid.length > 0 && (
                <div className="p-3 rounded-lg bg-red-50/50 dark:bg-red-950/30 border border-red-200/30 dark:border-red-800/30">
                  <p className="text-sm font-medium text-red-800 dark:text-red-300 mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    What to Avoid
                  </p>
                  <ul className="space-y-1">
                    {data.structured.problemSolvingGuide.whatToAvoid.map((item, idx) => (
                      <li key={idx} className="text-sm text-red-700 dark:text-red-400">{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Climate Guide */}
          {data.structured?.climateGuide && (
            <Card className="p-6 mb-8 border-emerald-500/20 bg-gradient-to-br from-emerald-50/50 to-transparent dark:from-emerald-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                  <Thermometer className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  Guide for {data.structured.climateGuide.climate}
                </h2>
              </div>
              
              <div className="grid gap-4 md:grid-cols-2 mb-4">
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">Essential Features</h3>
                  <div className="space-y-2">
                    {data.structured.climateGuide.essentialFeatures.map((f, idx) => (
                      <div key={idx} className="p-2 rounded bg-card border">
                        <p className="font-medium text-foreground text-sm">{f.feature}</p>
                        <p className="text-xs text-muted-foreground">{f.why}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">Recommended Types</h3>
                  <div className="flex flex-wrap gap-1">
                    {data.structured.climateGuide.recommendedTypes.map((type, idx) => (
                      <span key={idx} className="text-sm px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                        {type}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              
              {data.structured.climateGuide.maintenanceTips.length > 0 && (
                <div className="p-3 rounded-lg bg-card border">
                  <p className="text-sm font-medium text-foreground mb-2">Maintenance Tips</p>
                  <ul className="space-y-1">
                    {data.structured.climateGuide.maintenanceTips.map((tip, idx) => (
                      <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                        <Wrench className="w-4 h-4 mt-0.5 text-emerald-500 flex-shrink-0" />
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {data.structured.climateGuide.warnings && data.structured.climateGuide.warnings.length > 0 && (
                <div className="mt-4 p-3 rounded-lg bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/30 dark:border-amber-800/30">
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-300 mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Warnings
                  </p>
                  <ul className="space-y-1">
                    {data.structured.climateGuide.warnings.map((warning, idx) => (
                      <li key={idx} className="text-sm text-amber-700 dark:text-amber-400">{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {/* Activity Guide */}
          {data.structured?.activityGuide && (
            <Card className="p-6 mb-8 border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-50/50 to-transparent dark:from-fuchsia-950/20 dark:to-transparent">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-fuchsia-500/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-fuchsia-600 dark:text-fuchsia-400" />
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  Guide for {data.structured.activityGuide.activity}
                </h2>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">Requirements</h3>
                  <div className="grid gap-2 md:grid-cols-2">
                    {data.structured.activityGuide.requirements.map((r, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-card border">
                        <p className="font-medium text-foreground">{r.requirement}</p>
                        <p className="text-sm text-muted-foreground">{r.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-foreground mb-2">Recommended Types</h3>
                  <div className="flex flex-wrap gap-2">
                    {data.structured.activityGuide.recommendedTypes.map((type, idx) => (
                      <span key={idx} className="px-3 py-1 rounded-full bg-fuchsia-100 dark:bg-fuchsia-900/30 text-fuchsia-700 dark:text-fuchsia-300 text-sm">
                        {type}
                      </span>
                    ))}
                  </div>
                </div>
                
                {data.structured.activityGuide.seasonalConsiderations && data.structured.activityGuide.seasonalConsiderations.length > 0 && (
                  <div className="p-3 rounded-lg bg-card border">
                    <p className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Seasonal Considerations
                    </p>
                    <ul className="space-y-1">
                      {data.structured.activityGuide.seasonalConsiderations.map((item, idx) => (
                        <li key={idx} className="text-sm text-muted-foreground">{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Common highlights and narrative for non-ranking query types */}
          {!data.structured?.rankingTable && data.structured?.highlights && data.structured.highlights.length > 0 && (
            <Card className="p-4 mb-8 border-primary/20">
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground">Key Insights</span>
              </div>
              <div className="space-y-1">
                {data.structured.highlights.map((highlight, idx) => (
                  <p key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                    <TrendingUp className="w-3 h-3 mt-1 text-primary flex-shrink-0" />
                    {highlight}
                  </p>
                ))}
              </div>
              {data.structured.marketNarrative && (
                <p className="mt-3 pt-3 border-t text-sm text-muted-foreground">{data.structured.marketNarrative}</p>
              )}
            </Card>
          )}

          {/* Vehicle Results Preview */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {data.structured?.rankingTable ? "Available in Our Inventory" : "Top Matches"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {data.totalCount} {verticalLabels[data.vertical] || "vehicles"} found
                </p>
              </div>
              {data.totalCount > 4 && (
                <Button onClick={handleViewAllResults} variant="outline">
                  View all {data.totalCount} results
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              )}
            </div>
            
            {data.vehicles.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.vehicles.slice(0, 4).map((vehicle) => (
                  <VehicleCard
                    key={vehicle.id}
                    id={String(vehicle.id)}
                    title={vehicle.title || `${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                    year={vehicle.year}
                    make={vehicle.make}
                    model={vehicle.model}
                    advertisedPrice={vehicle.advertisedPrice ? parseFloat(vehicle.advertisedPrice) : undefined}
                    retailPrice={vehicle.retailPrice ? parseFloat(vehicle.retailPrice) : undefined}
                    mileage={vehicle.mileage}
                    length={vehicle.length}
                    floorplan={vehicle.floorplan}
                    location={vehicle.city && vehicle.state ? `${vehicle.city}, ${vehicle.state}` : ""}
                    dealer={vehicle.dealerName || ""}
                    dealerId={vehicle.dealerId ? String(vehicle.dealerId) : undefined}
                    imageUrl={vehicle.imageUrls?.[0] || ""}
                    imageUrls={vehicle.imageUrls}
                    city={vehicle.city}
                    state={vehicle.state}
                    vertical={data.vertical}
                    type={vehicle.vehicleType}
                    condition={vehicle.condition}
                    marketComparison={vehicle.percentBelowMarket ? {
                      marketMedian: 0,
                      similarCount: 0,
                      savingsAmount: 0,
                      percentBelowMarket: vehicle.percentBelowMarket,
                      isGoodDeal: vehicle.percentBelowMarket >= 10,
                      dealTier: vehicle.dealTier
                    } : undefined}
                    compact
                  />
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground">No vehicles found matching your search.</p>
                <Button onClick={handleNewSearch} variant="outline" className="mt-4">
                  Try a different search
                </Button>
              </Card>
            )}
            
            {data.totalCount > 4 && (
              <div className="mt-4 text-center">
                <Button onClick={handleViewAllResults} size="lg">
                  See all {data.totalCount} {verticalLabels[data.vertical] || "vehicles"}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            )}
          </div>

          {/* Follow-up Questions Section */}
          <Card className="p-6 border-purple-200/50 dark:border-purple-800/30">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="w-5 h-5 text-purple-500" />
              <h3 className="font-semibold text-foreground">Refine Your Search</h3>
            </div>
            
            {/* Suggested Follow-ups */}
            <div className="mb-6">
              <p className="text-sm text-muted-foreground mb-3">Try one of these:</p>
              <div className="flex flex-wrap gap-2">
                {followUpSuggestions.slice(0, 4).map((suggestion, idx) => (
                  <Button
                    key={idx}
                    variant="outline"
                    size="sm"
                    onClick={() => handleFollowUp(suggestion)}
                    className="text-sm"
                    data-testid={`button-followup-${idx}`}
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
            
            {/* Custom Follow-up Input */}
            <div className="border-t pt-4">
              <p className="text-sm text-muted-foreground mb-3">Or ask a follow-up question:</p>
              <div className="flex gap-2">
                <Textarea
                  value={followUpQuery}
                  onChange={(e) => setFollowUpQuery(e.target.value)}
                  placeholder="e.g., What about ones with more sleeping capacity?"
                  className="min-h-[60px] resize-none flex-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && followUpQuery.trim()) {
                      e.preventDefault();
                      handleFollowUp(followUpQuery);
                    }
                  }}
                  data-testid="input-followup"
                />
                <Button
                  onClick={() => followUpQuery.trim() && handleFollowUp(followUpQuery)}
                  disabled={!followUpQuery.trim()}
                  size="icon"
                  className="h-auto self-end bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 no-default-hover-elevate"
                  data-testid="button-send-followup"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
            
            {/* Start New Search */}
            <div className="mt-6 pt-4 border-t text-center">
              <Button variant="ghost" onClick={handleNewSearch} data-testid="button-new-search">
                <RefreshCw className="w-4 h-4 mr-2" />
                Start a new AI search
              </Button>
            </div>
          </Card>
        </div>
      </div>
      <Footer />
    </>
  );
}
