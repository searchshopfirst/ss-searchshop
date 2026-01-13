import { db } from "./db.js";
import { vehicles } from "../shared/schema.js";
import { and, sql, isNotNull, gte, lte, eq, or, desc } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

// Helper function to clean JSON from markdown code blocks
function cleanJsonResponse(text: string): string {
  // Remove markdown code blocks if present
  let cleaned = text.trim();
  
  // Check for ```json or ``` code blocks
  if (cleaned.startsWith('```')) {
    // Remove opening code block marker (```json or ```)
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '');
    // Remove closing code block marker
    cleaned = cleaned.replace(/\n?```$/, '');
  }
  
  return cleaned.trim();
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

interface SearchInsights {
  summary: {
    totalResults: number;
    analyzedCount: number;
    averagePrice: number;
    medianPrice: number;
    priceRange: { min: number; max: number };
    percentBelowMarket: number;
    significantDealsCount: number;
    topDeals: TopDeal[];
    topFeatures: Array<{ feature: string; count: number; percentage: number }>;
    dealBreakdown: {
      exceptional: number;
      great: number;
      good: number;
    };
  };
  marketTrends: {
    priceDistribution: Array<{ range: string; count: number }>;
    averageDaysListed: number;
    inventoryTrend: string; // "increasing" | "stable" | "decreasing"
    freshInventoryCount: number;
  };
  recommendations: {
    refinements: string[];
    alternatives: string[];
    insights: string[];
  };
  relatedContent: {
    buyersGuides: Array<{ title: string; url: string }>;
    manufacturers: Array<{ name: string; count: number; url: string }>;
  };
  contextualInsight?: {
    narrative: string;
    keySpecs: Array<{ label: string; value: string; highlight?: boolean }>;
    buyingTips: string[];
    marketContext: string;
  };
}

export async function generateSearchInsights(
  searchCriteria: any,
  results: any[],
  vertical: string,
  actualTotalCount?: number,
  originalQuery?: string
): Promise<SearchInsights> {
  // Calculate basic statistics
  const prices = results.map(v => parseFloat(v.advertisedPrice || v.retailPrice || "0")).filter(p => p > 0);
  const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
  const sortedPrices = [...prices].sort((a, b) => a - b);
  const medianPrice = sortedPrices.length > 0 ? sortedPrices[Math.floor(sortedPrices.length / 2)] : 0;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  // Calculate deal breakdown
  const dealBreakdown = {
    exceptional: results.filter(v => v.dealTier === "exceptional").length,
    great: results.filter(v => v.dealTier === "great").length,
    good: results.filter(v => v.dealTier === "good").length,
  };

  // Get top 20 deals sorted by percentBelowMarket (biggest discounts first)
  const topDeals = results
    .filter(v => v.percentBelowMarket && v.percentBelowMarket > 0)
    .sort((a, b) => (b.percentBelowMarket || 0) - (a.percentBelowMarket || 0))
    .slice(0, 20)
    .map(v => ({
      id: v.id,
      title: v.title || `${v.year} ${v.make} ${v.model}`,
      year: v.year,
      make: v.make,
      model: v.model,
      price: parseFloat(v.advertisedPrice || v.retailPrice || "0"),
      percentBelowMarket: Math.round(v.percentBelowMarket || 0),
      imageUrl: v.imageUrls?.[0] || null,
      dealerName: v.dealerName || null,
      city: v.city || null,
      state: v.state || null,
    }));
  
  // Keep count for backward compatibility
  const significantDealsCount = results.filter(v => v.percentBelowMarket && v.percentBelowMarket >= 15).length;
  
  // Keep avgPercentBelowMarket for backward compatibility but it's less prominent now
  const vehiclesWithSavings = results.filter(v => v.percentBelowMarket && v.percentBelowMarket > 0);
  const avgPercentBelowMarket = vehiclesWithSavings.length > 0
    ? vehiclesWithSavings.reduce((sum, v) => sum + (v.percentBelowMarket || 0), 0) / vehiclesWithSavings.length
    : 0;

  // Extract top features
  const featureCount = new Map<string, number>();
  results.forEach(vehicle => {
    const features = [
      ...(vehicle.features || []),
      ...(vehicle.standardFeatures || []),
      ...(vehicle.optionalFeatures || [])
    ];
    features.forEach(feature => {
      if (typeof feature === 'string' && feature.trim()) {
        let featureName = feature.trim();
        
        // Handle JSON string features like '{"specification-name": "value"}'
        if (featureName.startsWith('{') && featureName.includes(':')) {
          try {
            const parsed = JSON.parse(featureName);
            // Extract the value from the first key-value pair
            const values = Object.values(parsed);
            if (values.length > 0 && typeof values[0] === 'string') {
              featureName = values[0] as string;
            }
          } catch {
            // Not valid JSON, skip this feature
            return;
          }
        }
        
        // Skip empty or invalid features
        if (!featureName || featureName.length < 2) return;
        
        featureCount.set(featureName, (featureCount.get(featureName) || 0) + 1);
      }
    });
  });

  const topFeatures = Array.from(featureCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([feature, count]) => ({
      feature,
      count,
      percentage: Math.round((count / results.length) * 100)
    }));

  // Calculate price distribution
  const priceRanges = [
    { range: "Under $25k", min: 0, max: 25000 },
    { range: "$25k-$50k", min: 25000, max: 50000 },
    { range: "$50k-$75k", min: 50000, max: 75000 },
    { range: "$75k-$100k", min: 75000, max: 100000 },
    { range: "$100k-$150k", min: 100000, max: 150000 },
    { range: "$150k+", min: 150000, max: Infinity }
  ];

  const priceDistribution = priceRanges.map(({ range, min, max }) => ({
    range,
    count: prices.filter(p => p >= min && p < max).length
  }));

  // Calculate average days listed (approximate based on created dates)
  const now = new Date();
  const daysListed = results
    .filter(v => v.createdAt)
    .map(v => {
      const created = new Date(v.createdAt);
      return Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
    });
  const avgDaysListed = daysListed.length > 0
    ? Math.round(daysListed.reduce((a, b) => a + b, 0) / daysListed.length)
    : 0;

  // Count fresh inventory (listings 14 days old or less)
  const freshInventoryCount = daysListed.filter(days => days <= 14).length;

  // Generate AI-powered recommendations
  const recommendations = await generateAIRecommendations(searchCriteria, results, vertical);

  // Get related content
  const relatedContent = getRelatedContent(searchCriteria, results, vertical);

  // Generate contextual insight if there's a query or meaningful search
  const contextualInsight = await generateContextualInsight(
    searchCriteria, 
    results, 
    vertical, 
    originalQuery,
    {
      avgPrice: Math.round(avgPrice),
      medianPrice: Math.round(medianPrice),
      minPrice: Math.round(minPrice),
      maxPrice: Math.round(maxPrice),
      totalDeals: dealBreakdown.exceptional + dealBreakdown.great + dealBreakdown.good,
      freshInventoryCount
    }
  );

  return {
    summary: {
      totalResults: actualTotalCount || results.length,
      analyzedCount: results.length,
      averagePrice: Math.round(avgPrice),
      medianPrice: Math.round(medianPrice),
      priceRange: { min: Math.round(minPrice), max: Math.round(maxPrice) },
      percentBelowMarket: Math.round(avgPercentBelowMarket),
      significantDealsCount,
      topDeals,
      topFeatures,
      dealBreakdown
    },
    marketTrends: {
      priceDistribution,
      averageDaysListed: avgDaysListed,
      inventoryTrend: avgDaysListed < 30 ? "increasing" : avgDaysListed > 60 ? "stable" : "decreasing",
      freshInventoryCount
    },
    recommendations,
    relatedContent,
    contextualInsight
  };
}

async function generateAIRecommendations(
  searchCriteria: any,
  results: any[],
  vertical: string
): Promise<{ refinements: string[]; alternatives: string[]; insights: string[] }> {
  try {
    const prompt = `You are a vehicle search advisor. Based on this search:

SEARCH CRITERIA: ${JSON.stringify(searchCriteria)}
RESULTS: ${results.length} ${vertical}s found
AVERAGE PRICE: $${results.length > 0 ? Math.round(results.reduce((sum, v) => sum + parseFloat(v.advertisedPrice || v.retailPrice || "0"), 0) / results.length) : 0}

Provide:
1. 3 specific refinements to improve the search (e.g., "Add diesel engine filter for better towing")
2. 2 alternative searches the user might be interested in
3. 2 key insights about these results (market trends, pricing, features)

Return JSON:
{
  "refinements": ["suggestion 1", "suggestion 2", "suggestion 3"],
  "alternatives": ["alternative 1", "alternative 2"],
  "insights": ["insight 1", "insight 2"]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      config: {
        temperature: 0.7,
        maxOutputTokens: 500,
      }
    });

    const text = response.text || "";
    const cleanedText = cleanJsonResponse(text);
    const parsed = JSON.parse(cleanedText);
    
    return {
      refinements: parsed.refinements || [],
      alternatives: parsed.alternatives || [],
      insights: parsed.insights || []
    };
  } catch (error) {
    console.error("[AI RECOMMENDATIONS] Error:", error);
    return {
      refinements: [
        "Try adjusting your price range to see more options",
        "Consider expanding your search radius for better selection"
      ],
      alternatives: [
        "Browse similar vehicles in nearby categories"
      ],
      insights: [
        `Found ${results.length} matching vehicles in current inventory`
      ]
    };
  }
}

function getRelatedContent(
  searchCriteria: any,
  results: any[],
  vertical: string
): { buyersGuides: Array<{ title: string; url: string }>; manufacturers: Array<{ name: string; count: number; url: string }> } {
  // Get top manufacturers from results
  const makeCount = new Map<string, number>();
  results.forEach(v => {
    if (v.make) {
      makeCount.set(v.make, (makeCount.get(v.make) || 0) + 1);
    }
  });

  const manufacturers = Array.from(makeCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({
      name,
      count,
      url: `/${vertical}/manufacturer/${encodeURIComponent(name.toLowerCase())}`
    }));

  // Generate buyer's guide suggestions based on vertical
  const buyersGuides: Array<{ title: string; url: string }> = [];
  
  if (vertical === "rv") {
    buyersGuides.push(
      { title: "RV Buyer's Guide", url: "/rv/buyers-guide" },
      { title: "Understanding RV Types", url: "/rv/explore" },
      { title: "RV Pricing Tools", url: "/rv/pricing-tools" }
    );
  } else if (vertical === "boat") {
    buyersGuides.push(
      { title: "Boat Buyer's Guide", url: "/boat/buyers-guide" },
      { title: "Explore Boat Types", url: "/boat/explore" }
    );
  } else if (vertical === "cycle") {
    buyersGuides.push(
      { title: "Motorcycle Buyer's Guide", url: "/cycle/buyers-guide" },
      { title: "Explore Motorcycle Types", url: "/cycle/explore" }
    );
  }

  return { buyersGuides, manufacturers };
}

async function generateContextualInsight(
  searchCriteria: any,
  results: any[],
  vertical: string,
  originalQuery?: string,
  stats?: {
    avgPrice: number;
    medianPrice: number;
    minPrice: number;
    maxPrice: number;
    totalDeals: number;
    freshInventoryCount: number;
  }
): Promise<{
  narrative: string;
  keySpecs: Array<{ label: string; value: string; highlight?: boolean }>;
  buyingTips: string[];
  marketContext: string;
} | undefined> {
  // Only generate if there's a meaningful query or filter
  if (!originalQuery && !searchCriteria?.q && results.length === 0) {
    return undefined;
  }

  try {
    // Extract key data from results for context
    const topMakes = new Map<string, number>();
    const topTypes = new Map<string, number>();
    const years = results.map(v => parseInt(v.year) || 0).filter(y => y > 0);
    const avgYear = years.length > 0 ? Math.round(years.reduce((a, b) => a + b, 0) / years.length) : 0;
    
    results.forEach(v => {
      if (v.make) topMakes.set(v.make, (topMakes.get(v.make) || 0) + 1);
      if (v.vehicleType) topTypes.set(v.vehicleType, (topTypes.get(v.vehicleType) || 0) + 1);
    });

    const topMakesList = Array.from(topMakes.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const topTypesList = Array.from(topTypes.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);

    const verticalNames: Record<string, string> = {
      rv: "RVs",
      boat: "boats", 
      cycle: "motorcycles",
      atv: "ATVs",
      auto: "vehicles",
      snowmobile: "snowmobiles"
    };

    const prompt = `You are an expert vehicle advisor helping a buyer understand their search results.

USER'S SEARCH: "${originalQuery || searchCriteria?.q || 'browsing ' + verticalNames[vertical]}"
VEHICLE TYPE: ${verticalNames[vertical] || vertical}
RESULTS FOUND: ${results.length}
PRICE RANGE: $${stats?.minPrice?.toLocaleString() || 0} - $${stats?.maxPrice?.toLocaleString() || 0}
AVERAGE PRICE: $${stats?.avgPrice?.toLocaleString() || 0}
MEDIAN PRICE: $${stats?.medianPrice?.toLocaleString() || 0}
AVERAGE YEAR: ${avgYear || 'Various'}
TOP BRANDS: ${topMakesList.map(([make, count]) => `${make} (${count})`).join(', ') || 'Various'}
TOP TYPES: ${topTypesList.map(([type, count]) => `${type} (${count})`).join(', ') || 'Various'}
GREAT DEALS: ${stats?.totalDeals || 0}
NEW LISTINGS: ${stats?.freshInventoryCount || 0}

Based on this search, provide helpful context for the buyer. Return JSON:
{
  "narrative": "A 2-3 sentence helpful overview explaining what they're looking at, mentioning price expectations, popular options, and any notable findings. Be conversational and helpful.",
  "keySpecs": [
    {"label": "Price Range", "value": "formatted range", "highlight": false},
    {"label": "Most Common", "value": "top brand/type", "highlight": false},
    {"label": "Best Value", "value": "insight about deals", "highlight": true},
    {"label": "Avg Year", "value": "year info", "highlight": false}
  ],
  "buyingTips": [
    "One specific buying tip relevant to this search",
    "Another helpful tip based on what they're looking for"
  ],
  "marketContext": "One sentence about current market conditions for these vehicles"
}

Keep it concise, helpful, and specific to their search. Do not be generic.`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      config: {
        temperature: 0.7,
        maxOutputTokens: 800,
      }
    });

    const text = response.text || "";
    const cleanedText = cleanJsonResponse(text);
    const parsed = JSON.parse(cleanedText);
    
    // Validate and sanitize the response
    const narrative = typeof parsed.narrative === 'string' ? parsed.narrative.trim() : "";
    const marketContext = typeof parsed.marketContext === 'string' ? parsed.marketContext.trim() : "";
    
    // Filter keySpecs to only include valid entries with label and value
    const keySpecs = Array.isArray(parsed.keySpecs) 
      ? parsed.keySpecs
          .filter((spec: any) => spec && typeof spec.label === 'string' && typeof spec.value === 'string')
          .map((spec: any) => ({
            label: spec.label.trim(),
            value: spec.value.trim(),
            highlight: Boolean(spec.highlight)
          }))
          .filter((spec: any) => spec.label && spec.value)
      : [];
    
    // Filter buyingTips to only include non-empty strings
    const buyingTips = Array.isArray(parsed.buyingTips)
      ? parsed.buyingTips
          .filter((tip: any) => typeof tip === 'string' && tip.trim())
          .map((tip: string) => tip.trim())
      : [];
    
    // Only return if we have meaningful content
    if (!narrative && keySpecs.length === 0 && buyingTips.length === 0) {
      return undefined;
    }
    
    return {
      narrative,
      keySpecs,
      buyingTips,
      marketContext
    };
  } catch (error) {
    console.error("[CONTEXTUAL INSIGHT] Error:", error);
    return undefined;
  }
}

// Structured insights for informational queries (rankings, comparisons)
export interface RankingItem {
  rank: number;
  name: string;
  highlight: string;
  whyNotable: string;
  priceRange?: string;
}

// Comparison table for vs-style queries
export interface ComparisonTable {
  title: string;
  items: string[]; // Items being compared (e.g., ["Class A", "Class C"])
  categories: Array<{
    category: string;
    values: Record<string, string>; // { "Class A": "Large", "Class C": "Medium" }
  }>;
  verdict?: string;
}

// Budget tier breakdown
export interface BudgetBreakdown {
  title: string;
  tiers: Array<{
    tier: string; // e.g., "Budget", "Mid-Range", "Premium"
    priceRange: string;
    whatToExpect: string[];
    recommendedTypes: string[];
  }>;
  valuePicks?: string[];
}

// Use case guide
export interface UseCaseGuide {
  title: string;
  useCase: string;
  essentialFeatures: Array<{ feature: string; why: string }>;
  recommendedTypes: string[];
  thingsToConsider: string[];
  avoidIf?: string[];
}

// Brand profile
export interface BrandProfile {
  name: string;
  overview: string;
  founded?: string;
  headquarters?: string;
  reputation: string;
  pricePositioning: string;
  popularModels: Array<{ model: string; description: string }>;
  prosAndCons: { pros: string[]; cons: string[] };
}

// Beginner's guide
export interface BeginnerGuide {
  title: string;
  introduction: string;
  whatToLookFor: Array<{ item: string; explanation: string }>;
  commonMistakes: string[];
  recommendedStartingPoints: Array<{ type: string; why: string; priceRange: string }>;
  nextSteps: string[];
}

// Feature guide
export interface FeatureGuide {
  feature: string;
  whyItMatters: string;
  typesWithFeature: string[];
  priceImpact: string;
  alternatives?: string[];
  considerations: string[];
}

// Size/capacity guide
export interface SizeGuide {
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

// Market trends
export interface MarketTrends {
  title: string;
  currentState: string;
  pricingTrend: 'rising' | 'falling' | 'stable';
  seasonalTips: string[];
  forecast: string;
  buyingAdvice: string;
}

// Educational/How-to guide
export interface EducationalGuide {
  title: string;
  introduction: string;
  steps: Array<{ step: number; title: string; details: string }>;
  checklist: string[];
  proTips: string[];
}

// Problem-solving guide
export interface ProblemSolvingGuide {
  problem: string;
  solutions: Array<{
    solution: string;
    howItHelps: string;
    recommendedSpecs?: string;
    exampleTypes: string[];
  }>;
  whatToAvoid: string[];
}

// Climate/location guide
export interface ClimateGuide {
  climate: string;
  essentialFeatures: Array<{ feature: string; why: string }>;
  recommendedTypes: string[];
  maintenanceTips: string[];
  warnings?: string[];
}

// Seasonal/activity guide
export interface ActivityGuide {
  activity: string;
  requirements: Array<{ requirement: string; explanation: string }>;
  recommendedTypes: string[];
  seasonalConsiderations?: string[];
  gearTips?: string[];
}

export type QueryType = 
  | 'ranking' | 'comparison' | 'budget' | 'useCase' | 'beginner'
  | 'brand' | 'model' | 'feature' | 'size' | 'market'
  | 'problemSolving' | 'location' | 'educational' | 'family' | 'seasonal' | 'general';

export interface StructuredInsights {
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

export async function buildStructuredInsights(
  query: string,
  filters: {
    wantsRanking?: boolean;
    wantsComparison?: boolean;
    timeframe?: string;
    vertical?: string;
    vehicleTypes?: string[];
    queryType?: QueryType;
    comparisonItems?: string[];
    comparisonType?: 'types' | 'brands' | 'models' | 'features';
    brandFocus?: string;
    modelFocus?: string;
    groupSize?: number;
    problemToSolve?: string;
    desiredCapability?: string;
    climateType?: string;
    activityType?: string;
    useCase?: string;
    features?: string[];
    minSleeps?: number;
    maxSleeps?: number;
    minPrice?: number;
    maxPrice?: number;
  },
  inventoryStats: {
    totalCount: number;
    avgPrice: number;
    topMakes: Array<{ name: string; count: number }>;
    topTypes: Array<{ name: string; count: number }>;
    priceRange: { min: number; max: number };
  }
): Promise<StructuredInsights | undefined> {
  
  const queryType = filters.queryType || 'general';
  
  // Only generate for informational query types
  const informationalTypes: QueryType[] = [
    'ranking', 'comparison', 'budget', 'useCase', 'beginner', 
    'brand', 'model', 'feature', 'size', 'market',
    'problemSolving', 'location', 'educational', 'family', 'seasonal'
  ];
  
  if (!informationalTypes.includes(queryType) && !filters.wantsRanking && !filters.wantsComparison) {
    return undefined;
  }

  const verticalNames: Record<string, string> = {
    rv: "RVs",
    boat: "boats",
    cycle: "motorcycles",
    atv: "ATVs",
    auto: "vehicles",
    snowmobile: "snowmobiles"
  };

  const verticalSingular: Record<string, string> = {
    rv: "RV",
    boat: "boat",
    cycle: "motorcycle",
    atv: "ATV",
    auto: "vehicle",
    snowmobile: "snowmobile"
  };

  const vertical = filters.vertical || 'rv';
  const vehicleLabel = verticalNames[vertical] || 'vehicles';
  const vehicleSingular = verticalSingular[vertical] || 'vehicle';
  const timeframe = filters.timeframe || new Date().getFullYear().toString();
  const vehicleTypes = filters.vehicleTypes?.join(', ') || vehicleLabel;

  try {
    // Generate the appropriate prompt based on query type
    const prompt = generateQueryTypePrompt(
      queryType, 
      query, 
      filters, 
      inventoryStats, 
      vertical, 
      vehicleLabel, 
      vehicleSingular, 
      timeframe, 
      vehicleTypes
    );

    console.log('[STRUCTURED INSIGHTS] Generating for query type:', queryType, 'query:', query);

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      config: {
        temperature: 0.7,
        maxOutputTokens: 3000,
      }
    });

    const text = response.text || "";
    let cleaned = cleanJsonResponse(text);
    
    // Try to find JSON object if wrapped in other text
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleaned = jsonMatch[0];
    }
    
    // Fix common JSON issues
    cleaned = repairJson(cleaned);
    
    console.log('[STRUCTURED INSIGHTS] Cleaned JSON length:', cleaned.length);
    const parsed = JSON.parse(cleaned);

    console.log('[STRUCTURED INSIGHTS] Generated successfully for type:', queryType);

    // Parse response based on query type
    return parseQueryTypeResponse(queryType, parsed, vehicleTypes, timeframe);

  } catch (error) {
    console.error('[STRUCTURED INSIGHTS] AI parsing error, generating fallback:', error);
    
    // Fallback: Generate ranking from inventory stats when AI fails
    return generateFallbackInsights(filters, inventoryStats, timeframe, vehicleLabel);
  }
}

// Repair malformed JSON from AI responses
function repairJson(json: string): string {
  let cleaned = json;
  
  // Close unclosed strings
  const quotes = (cleaned.match(/"/g) || []).length;
  if (quotes % 2 !== 0) {
    cleaned += '"';
  }
  
  // Remove trailing commas
  cleaned = cleaned.replace(/,\s*\]/g, ']');
  cleaned = cleaned.replace(/,\s*\}/g, '}');
  
  // Close any open arrays
  const openBrackets = (cleaned.match(/\[/g) || []).length;
  const closeBrackets = (cleaned.match(/\]/g) || []).length;
  for (let i = 0; i < openBrackets - closeBrackets; i++) {
    cleaned += ']';
  }
  
  // Close any open braces
  const openBraces = (cleaned.match(/\{/g) || []).length;
  const closeBraces = (cleaned.match(/\}/g) || []).length;
  for (let i = 0; i < openBraces - closeBraces; i++) {
    cleaned += '}';
  }
  
  return cleaned;
}

// Generate query-type-specific prompts
function generateQueryTypePrompt(
  queryType: QueryType,
  query: string,
  filters: any,
  inventoryStats: any,
  vertical: string,
  vehicleLabel: string,
  vehicleSingular: string,
  timeframe: string,
  vehicleTypes: string
): string {
  const inventoryContext = `
INVENTORY CONTEXT:
- Total matching: ${inventoryStats.totalCount}
- Price range: $${inventoryStats.priceRange.min.toLocaleString()} - $${inventoryStats.priceRange.max.toLocaleString()}
- Average price: $${inventoryStats.avgPrice.toLocaleString()}
- Top brands: ${inventoryStats.topMakes.map((m: any) => `${m.name} (${m.count})`).join(', ') || 'Various'}
- Types: ${inventoryStats.topTypes.map((t: any) => `${t.name} (${t.count})`).join(', ') || vehicleTypes}`;

  switch (queryType) {
    case 'comparison':
      return generateComparisonPrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'budget':
      return generateBudgetPrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'useCase':
    case 'family':
      return generateUseCasePrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'beginner':
      return generateBeginnerPrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'brand':
      return generateBrandPrompt(query, filters, inventoryContext, vehicleSingular);
    case 'feature':
      return generateFeaturePrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'size':
      return generateSizePrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'market':
      return generateMarketPrompt(query, inventoryContext, vehicleLabel, timeframe);
    case 'problemSolving':
      return generateProblemSolvingPrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel);
    case 'location':
    case 'seasonal':
      return generateClimateActivityPrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel, queryType);
    case 'educational':
      return generateEducationalPrompt(query, inventoryContext, vehicleSingular, vehicleLabel);
    case 'ranking':
    default:
      return generateRankingPrompt(query, filters, inventoryContext, vehicleSingular, vehicleLabel, timeframe, vehicleTypes);
  }
}

// Comparison prompt (Class A vs Class C, Thor vs Winnebago)
function generateComparisonPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  const items = filters.comparisonItems?.join(' vs ') || 'the items';
  return `You are an expert ${vehicleSingular} advisor. Compare: "${query}"
${inventoryContext}

Generate a detailed side-by-side comparison. Return JSON:
{
  "comparisonTable": {
    "title": "Comparing ${items}",
    "items": ${JSON.stringify(filters.comparisonItems || ['Option A', 'Option B'])},
    "categories": [
      {"category": "Size/Space", "values": {"${filters.comparisonItems?.[0] || 'Option A'}": "value", "${filters.comparisonItems?.[1] || 'Option B'}": "value"}},
      {"category": "Price Range", "values": {}},
      {"category": "Best For", "values": {}},
      {"category": "Driving/Handling", "values": {}},
      {"category": "Features", "values": {}},
      {"category": "Maintenance", "values": {}}
    ],
    "verdict": "Summary of which is better for different use cases"
  },
  "highlights": ["Key difference 1", "Key difference 2"],
  "marketNarrative": "Brief market context"
}`;
}

// Budget prompt (best rv under 50k)
function generateBudgetPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  const budget = filters.maxPrice ? `$${filters.maxPrice.toLocaleString()}` : 'budget';
  return `You are an expert ${vehicleSingular} advisor helping someone find ${vehicleLabel} within their budget.
Query: "${query}"
${inventoryContext}

Generate a budget tier breakdown. Return JSON:
{
  "budgetBreakdown": {
    "title": "What to Expect at Different Price Points",
    "tiers": [
      {
        "tier": "Entry Level",
        "priceRange": "$X - $X",
        "whatToExpect": ["Feature 1", "Typical age/condition", "Common brands"],
        "recommendedTypes": ["Type 1", "Type 2"]
      },
      {
        "tier": "Mid-Range",
        "priceRange": "$X - $X",
        "whatToExpect": [],
        "recommendedTypes": []
      },
      {
        "tier": "Premium",
        "priceRange": "$X+",
        "whatToExpect": [],
        "recommendedTypes": []
      }
    ],
    "valuePicks": ["Specific recommendation 1", "Good deal to look for"]
  },
  "highlights": ["Budget insight 1", "Smart buying tip"],
  "marketNarrative": "Current market conditions for budget buyers"
}`;
}

// Use case / Family prompt
function generateUseCasePrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  const useCase = filters.useCase || filters.activityType || 'your needs';
  const groupSize = filters.groupSize ? `for ${filters.groupSize} people` : '';
  return `You are an expert ${vehicleSingular} advisor helping someone find ${vehicleLabel} for ${useCase} ${groupSize}.
Query: "${query}"
${inventoryContext}

Generate a use-case guide. Return JSON:
{
  "useCaseGuide": {
    "title": "Best ${vehicleLabel} for ${useCase}",
    "useCase": "${useCase}",
    "essentialFeatures": [
      {"feature": "Feature name", "why": "Why it matters for this use case"}
    ],
    "recommendedTypes": ["Type 1", "Type 2"],
    "thingsToConsider": ["Consideration 1", "Consideration 2"],
    "avoidIf": ["Scenario where this isn't ideal"]
  },
  "highlights": ["Key insight"],
  "marketNarrative": "Market context"
}`;
}

// Beginner prompt
function generateBeginnerPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  return `You are an expert ${vehicleSingular} advisor helping a first-time buyer.
Query: "${query}"
${inventoryContext}

Generate a beginner's guide. Return JSON:
{
  "beginnerGuide": {
    "title": "First-Timer's Guide to ${vehicleLabel}",
    "introduction": "Brief encouraging intro for beginners",
    "whatToLookFor": [
      {"item": "Important thing", "explanation": "Why it matters"}
    ],
    "commonMistakes": ["Mistake beginners make"],
    "recommendedStartingPoints": [
      {"type": "Good starter type", "why": "Why it's good for beginners", "priceRange": "$X-$X"}
    ],
    "nextSteps": ["Step 1", "Step 2"]
  },
  "highlights": ["Encouragement or key tip"],
  "marketNarrative": "Current market for beginners"
}`;
}

// Brand prompt
function generateBrandPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string): string {
  const brand = filters.brandFocus || 'this brand';
  return `You are an expert ${vehicleSingular} advisor providing information about ${brand}.
Query: "${query}"
${inventoryContext}

Generate a brand profile. Return JSON:
{
  "brandProfile": {
    "name": "${brand}",
    "overview": "Brief company overview and history",
    "reputation": "Quality and reliability reputation",
    "pricePositioning": "Budget/mid-range/premium positioning",
    "popularModels": [
      {"model": "Model name", "description": "Brief description"}
    ],
    "prosAndCons": {
      "pros": ["Strength 1", "Strength 2"],
      "cons": ["Weakness 1", "Weakness 2"]
    }
  },
  "highlights": ["Key brand insight"],
  "marketNarrative": "Market context for this brand"
}`;
}

// Feature prompt
function generateFeaturePrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  const feature = filters.features?.[0] || filters.desiredCapability || 'this feature';
  return `You are an expert ${vehicleSingular} advisor helping someone find ${vehicleLabel} with ${feature}.
Query: "${query}"
${inventoryContext}

Generate a feature guide. Return JSON:
{
  "featureGuide": {
    "feature": "${feature}",
    "whyItMatters": "Why this feature is important",
    "typesWithFeature": ["Type 1", "Type 2"],
    "priceImpact": "How this feature affects price",
    "alternatives": ["Alternative if this isn't available"],
    "considerations": ["Thing to consider 1", "Thing to consider 2"]
  },
  "highlights": ["Key feature insight"],
  "marketNarrative": "Market availability"
}`;
}

// Size prompt
function generateSizePrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  const sleeps = filters.minSleeps || filters.maxSleeps || filters.groupSize;
  return `You are an expert ${vehicleSingular} advisor helping someone find the right size ${vehicleSingular}.
Query: "${query}"
${inventoryContext}

Generate a size guide. Return JSON:
{
  "sizeGuide": {
    "title": "Size & Capacity Guide for ${vehicleLabel}",
    "sizeCategories": [
      {
        "category": "Compact",
        "dimensions": "Length range",
        "sleeps": "X-X people",
        "tradeoffs": ["Pro/con"],
        "bestFor": ["Use case"]
      },
      {
        "category": "Mid-Size",
        "dimensions": "",
        "sleeps": "",
        "tradeoffs": [],
        "bestFor": []
      },
      {
        "category": "Large",
        "dimensions": "",
        "sleeps": "",
        "tradeoffs": [],
        "bestFor": []
      }
    ],
    "recommendation": "Based on ${sleeps ? sleeps + ' people' : 'your needs'}, we recommend..."
  },
  "highlights": ["Size insight"],
  "marketNarrative": "Market context"
}`;
}

// Market trends prompt
function generateMarketPrompt(query: string, inventoryContext: string, vehicleLabel: string, timeframe: string): string {
  return `You are an expert market analyst for ${vehicleLabel}.
Query: "${query}"
${inventoryContext}

Generate market analysis. Return JSON:
{
  "marketTrends": {
    "title": "${vehicleLabel} Market Analysis ${timeframe}",
    "currentState": "Current market conditions summary",
    "pricingTrend": "rising" or "falling" or "stable",
    "seasonalTips": ["Best time to buy", "Seasonal consideration"],
    "forecast": "Short-term market outlook",
    "buyingAdvice": "Strategic advice for buyers"
  },
  "highlights": ["Key market insight"],
  "marketNarrative": "Detailed market context"
}`;
}

// Problem-solving prompt
function generateProblemSolvingPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  const problem = filters.problemToSolve || filters.desiredCapability || 'your needs';
  return `You are an expert ${vehicleSingular} advisor helping solve: ${problem}.
Query: "${query}"
${inventoryContext}

Generate problem-solving guide. Return JSON:
{
  "problemSolvingGuide": {
    "problem": "${problem}",
    "solutions": [
      {
        "solution": "Solution approach",
        "howItHelps": "How this solves the problem",
        "recommendedSpecs": "Specific specs to look for",
        "exampleTypes": ["Type that has this"]
      }
    ],
    "whatToAvoid": ["Thing that won't solve the problem"]
  },
  "highlights": ["Key solution insight"],
  "marketNarrative": "Market context"
}`;
}

// Climate/Activity prompt
function generateClimateActivityPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string, type: string): string {
  const focus = type === 'location' ? (filters.climateType || 'this climate') : (filters.activityType || 'this activity');
  const guideType = type === 'location' ? 'climateGuide' : 'activityGuide';
  
  if (type === 'location') {
    return `You are an expert ${vehicleSingular} advisor for ${focus} conditions.
Query: "${query}"
${inventoryContext}

Generate climate guide. Return JSON:
{
  "climateGuide": {
    "climate": "${focus}",
    "essentialFeatures": [{"feature": "Feature", "why": "Why needed"}],
    "recommendedTypes": ["Type 1"],
    "maintenanceTips": ["Maintenance tip"],
    "warnings": ["Warning about this climate"]
  },
  "highlights": ["Climate insight"],
  "marketNarrative": "Market context"
}`;
  }
  
  return `You are an expert ${vehicleSingular} advisor for ${focus}.
Query: "${query}"
${inventoryContext}

Generate activity guide. Return JSON:
{
  "activityGuide": {
    "activity": "${focus}",
    "requirements": [{"requirement": "Requirement", "explanation": "Why needed"}],
    "recommendedTypes": ["Type 1"],
    "seasonalConsiderations": ["Season tip"],
    "gearTips": ["Gear recommendation"]
  },
  "highlights": ["Activity insight"],
  "marketNarrative": "Market context"
}`;
}

// Educational prompt
function generateEducationalPrompt(query: string, inventoryContext: string, vehicleSingular: string, vehicleLabel: string): string {
  return `You are an expert ${vehicleSingular} educator.
Query: "${query}"
${inventoryContext}

Generate educational guide. Return JSON:
{
  "educationalGuide": {
    "title": "How to Choose the Right ${vehicleSingular}",
    "introduction": "Brief intro to the topic",
    "steps": [
      {"step": 1, "title": "Step title", "details": "Step explanation"}
    ],
    "checklist": ["Checklist item 1", "Checklist item 2"],
    "proTips": ["Pro tip 1"]
  },
  "highlights": ["Key learning"],
  "marketNarrative": "Market context"
}`;
}

// Default ranking prompt
function generateRankingPrompt(query: string, filters: any, inventoryContext: string, vehicleSingular: string, vehicleLabel: string, timeframe: string, vehicleTypes: string): string {
  return `You are an expert ${vehicleSingular} advisor. The user is searching for: "${query}"
${inventoryContext}

Generate helpful rankings. Return JSON:
{
  "rankingTable": {
    "title": "Top ${vehicleTypes} for ${timeframe}",
    "items": [
      {
        "rank": 1,
        "name": "Brand Model Name",
        "highlight": "Key feature or spec",
        "whyNotable": "Brief reason why it's recommended",
        "priceRange": "$XXk - $XXXk typical"
      }
    ]
  },
  "highlights": ["Key market insight", "Important consideration"],
  "marketNarrative": "2-3 sentences about current market conditions."
}

RULES: Include 5-7 items max, use real brands/models, be specific.`;
}

// Parse response based on query type
function parseQueryTypeResponse(queryType: QueryType, parsed: any, vehicleTypes: string, timeframe: string): StructuredInsights {
  const result: StructuredInsights = { queryType };

  // Parse ranking table (used by multiple types)
  if (parsed.rankingTable && Array.isArray(parsed.rankingTable.items)) {
    result.rankingTable = {
      title: parsed.rankingTable.title || `Top ${vehicleTypes} for ${timeframe}`,
      items: parsed.rankingTable.items
        .filter((item: any) => item.name && item.whyNotable)
        .slice(0, 7)
        .map((item: any, idx: number) => ({
          rank: item.rank || idx + 1,
          name: item.name,
          highlight: item.highlight || '',
          whyNotable: item.whyNotable,
          priceRange: item.priceRange || ''
        }))
    };
  }

  // Parse comparison table
  if (parsed.comparisonTable) {
    result.comparisonTable = {
      title: parsed.comparisonTable.title || 'Comparison',
      items: parsed.comparisonTable.items || [],
      categories: (parsed.comparisonTable.categories || []).map((c: any) => ({
        category: c.category,
        values: c.values || {}
      })),
      verdict: parsed.comparisonTable.verdict
    };
  }

  // Parse budget breakdown
  if (parsed.budgetBreakdown) {
    result.budgetBreakdown = {
      title: parsed.budgetBreakdown.title || 'Budget Guide',
      tiers: (parsed.budgetBreakdown.tiers || []).map((t: any) => ({
        tier: t.tier,
        priceRange: t.priceRange || '',
        whatToExpect: t.whatToExpect || [],
        recommendedTypes: t.recommendedTypes || []
      })),
      valuePicks: parsed.budgetBreakdown.valuePicks
    };
  }

  // Parse use case guide
  if (parsed.useCaseGuide) {
    result.useCaseGuide = {
      title: parsed.useCaseGuide.title || 'Use Case Guide',
      useCase: parsed.useCaseGuide.useCase || '',
      essentialFeatures: (parsed.useCaseGuide.essentialFeatures || []).map((f: any) => ({
        feature: f.feature,
        why: f.why
      })),
      recommendedTypes: parsed.useCaseGuide.recommendedTypes || [],
      thingsToConsider: parsed.useCaseGuide.thingsToConsider || [],
      avoidIf: parsed.useCaseGuide.avoidIf
    };
  }

  // Parse brand profile
  if (parsed.brandProfile) {
    result.brandProfile = {
      name: parsed.brandProfile.name || '',
      overview: parsed.brandProfile.overview || '',
      founded: parsed.brandProfile.founded,
      headquarters: parsed.brandProfile.headquarters,
      reputation: parsed.brandProfile.reputation || '',
      pricePositioning: parsed.brandProfile.pricePositioning || '',
      popularModels: (parsed.brandProfile.popularModels || []).map((m: any) => ({
        model: m.model,
        description: m.description
      })),
      prosAndCons: {
        pros: parsed.brandProfile.prosAndCons?.pros || [],
        cons: parsed.brandProfile.prosAndCons?.cons || []
      }
    };
  }

  // Parse beginner guide
  if (parsed.beginnerGuide) {
    result.beginnerGuide = {
      title: parsed.beginnerGuide.title || "Beginner's Guide",
      introduction: parsed.beginnerGuide.introduction || '',
      whatToLookFor: (parsed.beginnerGuide.whatToLookFor || []).map((w: any) => ({
        item: w.item,
        explanation: w.explanation
      })),
      commonMistakes: parsed.beginnerGuide.commonMistakes || [],
      recommendedStartingPoints: (parsed.beginnerGuide.recommendedStartingPoints || []).map((r: any) => ({
        type: r.type,
        why: r.why,
        priceRange: r.priceRange || ''
      })),
      nextSteps: parsed.beginnerGuide.nextSteps || []
    };
  }

  // Parse feature guide
  if (parsed.featureGuide) {
    result.featureGuide = {
      feature: parsed.featureGuide.feature || '',
      whyItMatters: parsed.featureGuide.whyItMatters || '',
      typesWithFeature: parsed.featureGuide.typesWithFeature || [],
      priceImpact: parsed.featureGuide.priceImpact || '',
      alternatives: parsed.featureGuide.alternatives,
      considerations: parsed.featureGuide.considerations || []
    };
  }

  // Parse size guide
  if (parsed.sizeGuide) {
    result.sizeGuide = {
      title: parsed.sizeGuide.title || 'Size Guide',
      sizeCategories: (parsed.sizeGuide.sizeCategories || []).map((s: any) => ({
        category: s.category,
        dimensions: s.dimensions,
        sleeps: s.sleeps,
        tradeoffs: s.tradeoffs || [],
        bestFor: s.bestFor || []
      })),
      recommendation: parsed.sizeGuide.recommendation
    };
  }

  // Parse market trends
  if (parsed.marketTrends) {
    result.marketTrends = {
      title: parsed.marketTrends.title || 'Market Trends',
      currentState: parsed.marketTrends.currentState || '',
      pricingTrend: parsed.marketTrends.pricingTrend || 'stable',
      seasonalTips: parsed.marketTrends.seasonalTips || [],
      forecast: parsed.marketTrends.forecast || '',
      buyingAdvice: parsed.marketTrends.buyingAdvice || ''
    };
  }

  // Parse educational guide
  if (parsed.educationalGuide) {
    result.educationalGuide = {
      title: parsed.educationalGuide.title || 'Guide',
      introduction: parsed.educationalGuide.introduction || '',
      steps: (parsed.educationalGuide.steps || []).map((s: any) => ({
        step: s.step,
        title: s.title,
        details: s.details
      })),
      checklist: parsed.educationalGuide.checklist || [],
      proTips: parsed.educationalGuide.proTips || []
    };
  }

  // Parse problem-solving guide
  if (parsed.problemSolvingGuide) {
    result.problemSolvingGuide = {
      problem: parsed.problemSolvingGuide.problem || '',
      solutions: (parsed.problemSolvingGuide.solutions || []).map((s: any) => ({
        solution: s.solution,
        howItHelps: s.howItHelps,
        recommendedSpecs: s.recommendedSpecs,
        exampleTypes: s.exampleTypes || []
      })),
      whatToAvoid: parsed.problemSolvingGuide.whatToAvoid || []
    };
  }

  // Parse climate guide
  if (parsed.climateGuide) {
    result.climateGuide = {
      climate: parsed.climateGuide.climate || '',
      essentialFeatures: (parsed.climateGuide.essentialFeatures || []).map((f: any) => ({
        feature: f.feature,
        why: f.why
      })),
      recommendedTypes: parsed.climateGuide.recommendedTypes || [],
      maintenanceTips: parsed.climateGuide.maintenanceTips || [],
      warnings: parsed.climateGuide.warnings
    };
  }

  // Parse activity guide
  if (parsed.activityGuide) {
    result.activityGuide = {
      activity: parsed.activityGuide.activity || '',
      requirements: (parsed.activityGuide.requirements || []).map((r: any) => ({
        requirement: r.requirement,
        explanation: r.explanation
      })),
      recommendedTypes: parsed.activityGuide.recommendedTypes || [],
      seasonalConsiderations: parsed.activityGuide.seasonalConsiderations,
      gearTips: parsed.activityGuide.gearTips
    };
  }

  // Common fields
  if (Array.isArray(parsed.highlights)) {
    result.highlights = parsed.highlights
      .filter((h: any) => typeof h === 'string' && h.trim())
      .slice(0, 3)
      .map((h: string) => h.trim());
  }

  if (typeof parsed.marketNarrative === 'string') {
    result.marketNarrative = parsed.marketNarrative.trim();
  }

  return result;
}

// Generate fallback insights from inventory data when AI fails
function generateFallbackInsights(
  filters: {
    wantsRanking?: boolean;
    wantsComparison?: boolean;
    timeframe?: string;
    vertical?: string;
    vehicleTypes?: string[];
  },
  inventoryStats: {
    totalCount: number;
    avgPrice: number;
    topMakes: Array<{ name: string; count: number }>;
    topTypes: Array<{ name: string; count: number }>;
    priceRange: { min: number; max: number };
  },
  timeframe: string,
  vehicleLabel: string
): StructuredInsights {
  const verticalSingular: Record<string, string> = {
    rv: "RV",
    boat: "boat",
    cycle: "motorcycle",
    atv: "ATV",
    auto: "vehicle",
    snowmobile: "snowmobile"
  };
  
  const vertical = filters.vertical || 'rv';
  const vehicleSingular = verticalSingular[vertical] || 'vehicle';
  
  // Generate ranking from top makes in inventory
  const rankingItems: RankingItem[] = inventoryStats.topMakes.slice(0, 5).map((make, idx) => ({
    rank: idx + 1,
    name: make.name,
    highlight: `${make.count} available in inventory`,
    whyNotable: `Popular choice among ${vehicleSingular} buyers with strong resale value`,
    priceRange: `$${Math.round(inventoryStats.priceRange.min / 1000)}k - $${Math.round(inventoryStats.priceRange.max / 1000)}k`
  }));

  const result: StructuredInsights = {
    rankingTable: {
      title: `Top ${vehicleLabel} Brands for ${timeframe}`,
      items: rankingItems
    },
    highlights: [
      `${inventoryStats.totalCount} ${vehicleLabel} available in our inventory`,
      `Prices range from $${inventoryStats.priceRange.min.toLocaleString()} to $${inventoryStats.priceRange.max.toLocaleString()}`
    ],
    marketNarrative: `Based on our current inventory of ${inventoryStats.totalCount} ${vehicleLabel}, ${inventoryStats.topMakes[0]?.name || 'leading brands'} remains a popular choice among buyers. The average price point is around $${inventoryStats.avgPrice.toLocaleString()}.`
  };

  console.log('[STRUCTURED INSIGHTS] Generated fallback ranking from inventory stats');
  return result;
}
