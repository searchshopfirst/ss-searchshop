import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { and, or, eq, sql, isNull, gte, lte, inArray, desc, type SQL } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";
import { hasValidImages } from "@/lib/filters";
import type { SearchCriteria, VehicleResult, MarketStats } from "@/lib/types/search-insights";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '');
    cleaned = cleaned.replace(/\n?```$/, '');
  }
  return cleaned.trim();
}

async function getVehiclesForAIAnalysis(searchCriteria: SearchCriteria, vertical: string, sampleSize: number = 500) {
  const conditions: (SQL<unknown> | undefined)[] = [];
  
  conditions.push(eq(vehicles.vertical, vertical));
  conditions.push(hasValidImages());
  conditions.push(eq(vehicles.isActive, true));
  
  conditions.push(
    or(
      sql`${vehicles.advertisedPrice}::numeric > 0`,
      sql`${vehicles.retailPrice}::numeric > 0`
    )
  );
  
  conditions.push(
    or(
      eq(vehicles.status, 'In Stock'),
      isNull(vehicles.status),
      and(
        eq(vehicles.status, 'Sold'),
        sql`${vehicles.soldDate} >= NOW() - INTERVAL '10 days'`
      )
    )
  );

  const effectiveVertical = vertical.toLowerCase();
  if (effectiveVertical === 'rv') {
    conditions.push(sql`${vehicles.rvTypeId} IS NOT NULL`);
    conditions.push(sql`${vehicles.rvFloorplanId} IS NOT NULL`);
  } else if (effectiveVertical === 'boat') {
    conditions.push(sql`${vehicles.boatTypeId} IS NOT NULL`);
  } else if (effectiveVertical === 'auto') {
    conditions.push(sql`${vehicles.autoTypeId} IS NOT NULL`);
  } else if (effectiveVertical === 'cycle') {
    conditions.push(sql`${vehicles.cycleTypeId} IS NOT NULL`);
  } else if (effectiveVertical === 'atv') {
    conditions.push(sql`${vehicles.atvTypeId} IS NOT NULL`);
  } else if (effectiveVertical === 'snowmobile') {
    conditions.push(sql`${vehicles.snowmobileTypeId} IS NOT NULL`);
  }

  if (searchCriteria?.vehicleTypes && searchCriteria.vehicleTypes.length > 0) {
    const typeColumn = effectiveVertical === 'rv' ? vehicles.rvTypeId :
                       effectiveVertical === 'boat' ? vehicles.boatTypeId :
                       effectiveVertical === 'auto' ? vehicles.autoTypeId :
                       effectiveVertical === 'cycle' ? vehicles.cycleTypeId :
                       effectiveVertical === 'atv' ? vehicles.atvTypeId :
                       effectiveVertical === 'snowmobile' ? vehicles.snowmobileTypeId :
                       vehicles.rvTypeId;
    conditions.push(inArray(typeColumn, searchCriteria.vehicleTypes));
  }
  
  if (searchCriteria?.makes && searchCriteria.makes.length > 0) {
    const makeColumn = effectiveVertical === 'rv' ? vehicles.rvMakeId :
                       effectiveVertical === 'boat' ? vehicles.boatMakeId :
                       effectiveVertical === 'auto' ? vehicles.autoMakeId :
                       effectiveVertical === 'cycle' ? vehicles.cycleMakeId :
                       effectiveVertical === 'atv' ? vehicles.atvMakeId :
                       effectiveVertical === 'snowmobile' ? vehicles.snowmobileMakeId :
                       vehicles.rvMakeId;
    conditions.push(inArray(makeColumn, searchCriteria.makes));
  }
  
  if (searchCriteria?.priceRange) {
    const [minPrice, maxPrice] = searchCriteria.priceRange;
    if (minPrice > 0) {
      // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
      conditions.push(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)) >= ${minPrice}`);
    }
    if (maxPrice < 500000) {
      // Use NULLIF to treat 0 as NULL, so zero prices are ignored in budget filters
      conditions.push(sql`COALESCE(NULLIF(${vehicles.advertisedPrice}::numeric, 0), NULLIF(${vehicles.retailPrice}::numeric, 0)) <= ${maxPrice}`);
    }
  }
  
  if (searchCriteria?.yearRange) {
    const [minYear, maxYear] = searchCriteria.yearRange;
    if (minYear > 2015) conditions.push(gte(vehicles.year, minYear));
    if (maxYear < 2024) conditions.push(lte(vehicles.year, maxYear));
  }
  
  if (searchCriteria?.condition && searchCriteria.condition.length > 0) {
    conditions.push(inArray(vehicles.condition, searchCriteria.condition));
  }

  // First, get all IDs matching the criteria (ordered by percentBelowMarket for consistent sampling)
  const allIds = await db
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(and(...conditions))
    .orderBy(desc(vehicles.percentBelowMarket), vehicles.id);
  
  const totalCount = allIds.length;
  
  // If total count is less than or equal to sample size, fetch all records
  if (totalCount <= sampleSize) {
    const results = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        condition: vehicles.condition,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        features: vehicles.features,
        percentBelowMarket: vehicles.percentBelowMarket,
        dealTier: vehicles.dealTier,
        createdAt: vehicles.createdAt,
        vehicleType: vehicles.type,
      })
      .from(vehicles)
      .where(and(...conditions))
      .orderBy(desc(vehicles.percentBelowMarket));
    
    return results;
  }
  
  // Calculate step size for even sampling across results
  // E.g., if 6000 results and sampleSize=500, step = 12, so we take every 12th record
  const step = totalCount / sampleSize;
  
  // Select evenly spaced IDs from the full result set
  const sampledIds: string[] = [];
  for (let i = 0; i < sampleSize && i * step < totalCount; i++) {
    const index = Math.floor(i * step);
    sampledIds.push(allIds[index].id);
  }
  
  // Fetch full vehicle data for the sampled IDs
  const results = await db
    .select({
      id: vehicles.id,
      title: vehicles.title,
      year: vehicles.year,
      make: vehicles.make,
      model: vehicles.model,
      advertisedPrice: vehicles.advertisedPrice,
      retailPrice: vehicles.retailPrice,
      condition: vehicles.condition,
      mileage: vehicles.mileage,
      imageUrls: vehicles.imageUrls,
      features: vehicles.features,
      percentBelowMarket: vehicles.percentBelowMarket,
      dealTier: vehicles.dealTier,
      createdAt: vehicles.createdAt,
      vehicleType: vehicles.type,
    })
    .from(vehicles)
    .where(inArray(vehicles.id, sampledIds))
    .orderBy(desc(vehicles.percentBelowMarket));

  return results;
}

async function generateAIRecommendations(
  searchCriteria: SearchCriteria,
  results: VehicleResult[],
  vertical: string
): Promise<{ refinements: string[]; alternatives: string[]; insights: string[] }> {
  try {
    const avgPrice = results.length > 0 
      ? Math.round(results.reduce((sum, v) => sum + parseFloat(v.advertisedPrice || v.retailPrice || "0"), 0) / results.length) 
      : 0;

    const prompt = `You are a vehicle search advisor. Based on this search:

SEARCH CRITERIA: ${JSON.stringify(searchCriteria)}
RESULTS: ${results.length} ${vertical}s found
AVERAGE PRICE: $${avgPrice}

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
      model: "gemini-2.5-flash",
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

async function generateContextualInsight(
  searchCriteria: SearchCriteria,
  results: VehicleResult[],
  vertical: string,
  originalQuery?: string,
  stats?: MarketStats
) {
  if (!originalQuery && !searchCriteria?.q && results.length === 0) {
    return undefined;
  }

  try {
    const topMakes = new Map<string, number>();
    const years = results.map(v => v.year || 0).filter(y => y > 0);
    const avgYear = years.length > 0 ? Math.round(years.reduce((a, b) => a + b, 0) / years.length) : 0;
    
    results.forEach(v => {
      if (v.make) topMakes.set(v.make, (topMakes.get(v.make) || 0) + 1);
    });

    const topMakesList = Array.from(topMakes.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);

    const prompt = `Generate a helpful market insight for someone searching for ${vertical}s.

SEARCH: ${originalQuery || searchCriteria?.q || 'general search'}
RESULTS: ${results.length} vehicles found
PRICE RANGE: $${stats?.minPrice?.toLocaleString() || 0} - $${stats?.maxPrice?.toLocaleString() || 0}
AVERAGE PRICE: $${stats?.avgPrice?.toLocaleString() || 0}
TOP MAKES: ${topMakesList.map(([m, c]) => `${m} (${c})`).join(', ') || 'Various'}
AVERAGE YEAR: ${avgYear || 'Mixed'}
DEALS FOUND: ${stats?.totalDeals || 0}
FRESH LISTINGS: ${stats?.freshInventoryCount || 0}

Return JSON with:
{
  "narrative": "2-3 sentence personalized summary of what they're looking at",
  "keySpecs": [{"label": "spec name", "value": "spec value", "highlight": true/false}],
  "buyingTips": ["tip 1", "tip 2"],
  "marketContext": "1 sentence about current market conditions"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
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
    return JSON.parse(cleanedText);
  } catch (error) {
    console.error("[CONTEXTUAL INSIGHT] Error:", error);
    return {
      narrative: `Found ${results.length} ${vertical}s matching your search. Prices range from $${stats?.minPrice?.toLocaleString() || 0} to $${stats?.maxPrice?.toLocaleString() || 0}.`,
      keySpecs: [
        { label: "Results", value: `${results.length} vehicles`, highlight: true },
        { label: "Avg Price", value: `$${stats?.avgPrice?.toLocaleString() || 0}`, highlight: false }
      ],
      buyingTips: ["Compare prices across multiple dealers", "Check for recent price drops"],
      marketContext: "Active inventory with regular new listings."
    };
  }
}

function getRelatedContent(searchCriteria: SearchCriteria, results: VehicleResult[], vertical: string) {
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

  const buyersGuides: Array<{ title: string; url: string }> = [];
  
  if (vertical === "rv") {
    buyersGuides.push(
      { title: "RV Buyer's Guide", url: "/rv/buyers-guide" },
      { title: "Understanding RV Types", url: "/rv/explore" },
      { title: "Pricing Tools", url: "/pricing-tools?vertical=rv" }
    );
  } else if (vertical === "boat") {
    buyersGuides.push(
      { title: "Boat Buyer's Guide", url: "/boat/buyers-guide" },
      { title: "Explore Boat Types", url: "/boat/explore" },
      { title: "Pricing Tools", url: "/pricing-tools?vertical=boat" }
    );
  } else if (vertical === "cycle") {
    buyersGuides.push(
      { title: "Motorcycle Buyer's Guide", url: "/cycle/buyers-guide" },
      { title: "Explore Motorcycle Types", url: "/cycle/explore" },
      { title: "Pricing Tools", url: "/pricing-tools?vertical=cycle" }
    );
  }

  return { buyersGuides, manufacturers };
}

export async function POST(request: Request) {
  try {
    const { searchCriteria, results, vertical, fetchFromDb, totalCount, originalQuery } = await request.json();
    
    if (!vertical) {
      return NextResponse.json({ error: "Vertical is required" }, { status: 400 });
    }

    let vehiclesToAnalyze = results || [];

    if (fetchFromDb && searchCriteria) {
      vehiclesToAnalyze = await getVehiclesForAIAnalysis(searchCriteria, vertical, 500);
    }

    if (!vehiclesToAnalyze || vehiclesToAnalyze.length === 0) {
      return NextResponse.json({ error: "No vehicles to analyze" }, { status: 400 });
    }

    const prices = vehiclesToAnalyze.map((v: VehicleResult) => parseFloat(v.advertisedPrice || v.retailPrice || "0")).filter((p: number) => p > 0);
    const avgPrice = prices.length > 0 ? prices.reduce((a: number, b: number) => a + b, 0) / prices.length : 0;
    const sortedPrices = [...prices].sort((a, b) => a - b);
    const medianPrice = sortedPrices.length > 0 ? sortedPrices[Math.floor(sortedPrices.length / 2)] : 0;
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

    const dealBreakdown = {
      exceptional: vehiclesToAnalyze.filter((v: VehicleResult) => v.dealTier === "exceptional").length,
      great: vehiclesToAnalyze.filter((v: VehicleResult) => v.dealTier === "great").length,
      good: vehiclesToAnalyze.filter((v: VehicleResult) => v.dealTier === "good").length,
    };

    const topDeals = vehiclesToAnalyze
      .filter((v: VehicleResult) => v.percentBelowMarket && v.percentBelowMarket > 0)
      .sort((a: VehicleResult, b: VehicleResult) => (b.percentBelowMarket || 0) - (a.percentBelowMarket || 0))
      .slice(0, 20)
      .map((v: VehicleResult) => ({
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

    const significantDealsCount = vehiclesToAnalyze.filter((v: VehicleResult) => v.percentBelowMarket && v.percentBelowMarket >= 15).length;
    const vehiclesWithSavings = vehiclesToAnalyze.filter((v: VehicleResult) => v.percentBelowMarket && v.percentBelowMarket > 0);
    const avgPercentBelowMarket = vehiclesWithSavings.length > 0
      ? vehiclesWithSavings.reduce((sum: number, v: VehicleResult) => sum + (v.percentBelowMarket || 0), 0) / vehiclesWithSavings.length
      : 0;

    const featureCount = new Map<string, number>();
    vehiclesToAnalyze.forEach((vehicle: VehicleResult) => {
      const features = [
        ...(vehicle.features || []),
        ...(vehicle.standardFeatures || []),
        ...(vehicle.optionalFeatures || [])
      ];
      features.forEach((feature: string) => {
        if (typeof feature === 'string' && feature.trim()) {
          let featureName = feature.trim();
          if (featureName.startsWith('{') && featureName.includes(':')) {
            try {
              const parsed = JSON.parse(featureName);
              const values = Object.values(parsed);
              if (values.length > 0 && typeof values[0] === 'string') {
                featureName = values[0] as string;
              }
            } catch {
              return;
            }
          }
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
        percentage: Math.round((count / vehiclesToAnalyze.length) * 100)
      }));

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
      count: prices.filter((p: number) => p >= min && p < max).length
    }));

    const now = new Date();
    const daysListed = vehiclesToAnalyze
      .filter((v: VehicleResult) => v.createdAt)
      .map((v: VehicleResult) => {
        const created = new Date(v.createdAt!);
        return Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
      });
    const avgDaysListed = daysListed.length > 0
      ? Math.round(daysListed.reduce((a: number, b: number) => a + b, 0) / daysListed.length)
      : 0;
    const freshInventoryCount = daysListed.filter((days: number) => days <= 14).length;

    const recommendations = await generateAIRecommendations(searchCriteria, vehiclesToAnalyze, vertical);
    const relatedContent = getRelatedContent(searchCriteria, vehiclesToAnalyze, vertical);
    const contextualInsight = await generateContextualInsight(
      searchCriteria,
      vehiclesToAnalyze,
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

    const insights = {
      summary: {
        totalResults: totalCount || vehiclesToAnalyze.length,
        analyzedCount: vehiclesToAnalyze.length,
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

    return NextResponse.json({ insights });
  } catch (error) {
    console.error("Search insights error:", error);
    return NextResponse.json({ 
      error: "Failed to generate insights",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
