import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

// Helper function to get proper capitalized and plural form of vertical
function getVerticalDisplay(vertical: string, plural: boolean = true): string {
  const singularMap: Record<string, string> = {
    'rv': 'RV',
    'boat': 'boat',
    'cycle': 'motorcycle',
    'atv': 'ATV',
    'auto': 'vehicle',
    'snowmobile': 'snowmobile',
  };
  
  const pluralMap: Record<string, string> = {
    'rv': 'RVs',
    'boat': 'boats',
    'cycle': 'motorcycles',
    'atv': 'ATVs',
    'auto': 'vehicles',
    'snowmobile': 'snowmobiles',
  };
  
  if (plural) {
    return pluralMap[vertical] || `${vertical}s`;
  }
  return singularMap[vertical] || vertical;
}

interface SearchSummary {
  overview: string;
  highlights: string[];
  priceInsight: string;
  recommendation: string;
  vehicleBreakdown?: {
    byType?: Array<{ type: string; count: number }>;
    byCondition?: Array<{ condition: string; count: number }>;
    byYear?: { oldest: number; newest: number; average: number };
  };
  topDealers?: Array<{
    name: string;
    count: number;
    distance?: number;
    city?: string;
    state?: string;
  }>;
  locationInsights?: {
    totalLocations: number;
    nearestCity?: string;
    nearestDistance?: number;
  };
  dealOpportunities?: string[];
}

export async function generateSearchSummary(
  results: any[],
  vertical: string,
  filters: any = {}
): Promise<SearchSummary> {
  // Calculate basic statistics
  const prices = results.map(v => parseFloat(v.advertisedPrice || v.retailPrice || "0")).filter(p => p > 0);
  const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  // Extract unique makes and models
  const makes = Array.from(new Set(results.map(v => v.make).filter(Boolean)));
  const models = Array.from(new Set(results.map(v => v.model).filter(Boolean)));
  const years = results.map(v => v.year).filter(Boolean);
  const minYear = years.length > 0 ? Math.min(...years) : null;
  const maxYear = years.length > 0 ? Math.max(...years) : null;
  
  // Get condition breakdown
  const conditionCounts = results.reduce((acc, v) => {
    const condition = v.condition || 'unknown';
    acc[condition] = (acc[condition] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Get location breakdown
  const locations = Array.from(new Set(
    results
      .filter(v => v.city && v.state)
      .map(v => `${v.city}, ${v.state}`)
  ));

  // Calculate vehicle type breakdown
  const vehicleTypeCounts = results.reduce((acc, v) => {
    const type = v.vehicleType || 'Unknown';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const vehicleBreakdown = {
    byType: Object.entries(vehicleTypeCounts)
      .map(([type, count]) => ({ type, count: count as number }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    byCondition: Object.entries(conditionCounts)
      .map(([condition, count]) => ({ condition, count: count as number }))
      .sort((a, b) => b.count - a.count),
    byYear: minYear && maxYear ? {
      oldest: minYear,
      newest: maxYear,
      average: Math.round(years.reduce((sum, y) => sum + y, 0) / years.length)
    } : undefined
  };

  // Calculate top dealers
  const dealerCounts = results.reduce((acc, v) => {
    const dealerName = v.dealerName || 'Unknown Dealer';
    if (!acc[dealerName]) {
      acc[dealerName] = {
        name: dealerName,
        count: 0,
        distance: v.distanceMiles || null,
        city: v.city,
        state: v.state
      };
    }
    acc[dealerName].count++;
    // Use the minimum distance if there are multiple vehicles from same dealer
    if (v.distanceMiles && (acc[dealerName].distance === null || v.distanceMiles < acc[dealerName].distance)) {
      acc[dealerName].distance = v.distanceMiles;
    }
    return acc;
  }, {} as Record<string, any>);

  const topDealers = Object.values(dealerCounts)
    .sort((a: any, b: any) => b.count - a.count)
    .slice(0, 5)
    .map((dealer: any) => ({
      name: dealer.name,
      count: dealer.count,
      distance: dealer.distance ? Math.round(dealer.distance) : undefined,
      city: dealer.city,
      state: dealer.state
    }));

  // Calculate location insights
  const vehiclesWithDistance = results.filter(v => v.distanceMiles).sort((a, b) => a.distanceMiles - b.distanceMiles);
  const nearestVehicle = vehiclesWithDistance[0];
  
  const locationInsights = {
    totalLocations: locations.length,
    nearestCity: nearestVehicle?.city,
    nearestDistance: nearestVehicle?.distanceMiles ? Math.round(nearestVehicle.distanceMiles) : undefined
  };

  // Find deal opportunities
  const dealOpportunities: string[] = [];
  const belowMarketCount = results.filter((v: any) => v.percentBelowMarket && v.percentBelowMarket > 0).length;
  if (belowMarketCount > 0) {
    dealOpportunities.push(`${belowMarketCount} vehicles priced below market average`);
  }
  
  const newVehicles = results.filter(v => v.condition === 'new').length;
  if (newVehicles > 0 && newVehicles < results.length * 0.3) {
    dealOpportunities.push(`Limited selection of new ${getVerticalDisplay(vertical, true)} - act fast!`);
  }

  const verticalPlural = getVerticalDisplay(vertical, true);
  
  // Build vehicle type breakdown string for the prompt
  const typeBreakdownStr = vehicleBreakdown.byType
    .map(t => `${t.type}: ${t.count}`)
    .join(', ');
  
  const conditionBreakdownStr = Object.entries(conditionCounts)
    .map(([cond, count]) => `${cond}: ${count}`)
    .join(', ');

  const prompt = `Summarize these ${verticalPlural} search results concisely.

Stats: ${results.length} ${verticalPlural}, ${formatPrice(minPrice)}-${formatPrice(maxPrice)} (avg ${formatPrice(avgPrice)})
Types: ${typeBreakdownStr || 'Various'}
Condition: ${conditionBreakdownStr}
Years: ${minYear || 'N/A'}-${maxYear || 'N/A'}
Makes: ${makes.slice(0, 5).join(', ') || 'Various'}
Locations: ${locations.length} areas

Return JSON only:
{
  "overview": "Start with vehicle type mix (e.g. 'Your search includes X Class A, Y Travel Trailers...'). Then 1-2 sentences on price range and variety.",
  "highlights": ["3-4 short bullet points about standout features"],
  "priceInsight": "1 sentence on pricing",
  "recommendation": "1 sentence suggestion"
}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      config: {
        temperature: 0.5,
        maxOutputTokens: 500,
      }
    });

    const text = response.text;
    
    if (!text) {
      throw new Error("No response text from AI");
    }
    
    // Clean and parse the JSON response
    let cleaned = text.trim();
    
    // Remove markdown code blocks if present
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\n?/, '');
      cleaned = cleaned.replace(/\n?```$/, '');
    }
    
    const summary: SearchSummary = JSON.parse(cleaned.trim());
    
    // Add calculated data to the summary
    summary.vehicleBreakdown = vehicleBreakdown;
    summary.topDealers = topDealers.length > 0 ? topDealers : undefined;
    summary.locationInsights = locationInsights.totalLocations > 0 ? locationInsights : undefined;
    summary.dealOpportunities = dealOpportunities.length > 0 ? dealOpportunities : undefined;
    
    return summary;
  } catch (error) {
    console.error("AI summary generation error:", error);
    
    // Return a fallback summary with vehicle type breakdown
    const typeOverview = vehicleBreakdown.byType.length > 0
      ? `Your search includes ${vehicleBreakdown.byType.map(t => `${t.count} ${t.type}`).join(', ')}. `
      : '';
    
    return {
      overview: `${typeOverview}Found ${results.length} ${verticalPlural} with prices from ${formatPrice(minPrice)} to ${formatPrice(maxPrice)}.`,
      highlights: [
        `${results.length} total ${verticalPlural} available`,
        `Price range: ${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`,
        `${makes.length} different manufacturers`,
        `Average price: ${formatPrice(avgPrice)}`
      ],
      priceInsight: `Average price is ${formatPrice(avgPrice)}, with options at various price points.`,
      recommendation: `Use the filters to narrow down your search based on your needs and budget.`,
      vehicleBreakdown,
      topDealers: topDealers.length > 0 ? topDealers : undefined,
      locationInsights: locationInsights.totalLocations > 0 ? locationInsights : undefined,
      dealOpportunities: dealOpportunities.length > 0 ? dealOpportunities : undefined
    };
  }
}

function formatPrice(price: number): string {
  if (price === 0) return "$0";
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}
