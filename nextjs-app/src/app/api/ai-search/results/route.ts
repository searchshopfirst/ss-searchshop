import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, rvTypes, rvMakes, boatTypes, boatMakes, cycleTypes, cycleMakes, autoTypes, autoMakes, atvTypes, atvMakes, snowmobileTypes, snowmobileMakes } from "@/lib/db/schema";
import { eq, sql, desc, and, inArray, gte, lte, or, ilike } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

interface ParsedFilters {
  vertical?: string;
  vehicleTypes?: string[];
  makes?: string[];
  models?: string[];
  condition?: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minSleeps?: number;
  maxSleeps?: number;
  features?: string[];
  useCase?: string;
  confidence: number;
  intent?: string;
  wantsRanking?: boolean;
  wantsComparison?: boolean;
}

async function parseNaturalLanguageQuery(query: string): Promise<ParsedFilters> {
  try {
    const prompt = `You are a vehicle search assistant. Extract structured filters from natural language.

QUERY: "${query}"

STEP 1 - DETECT VERTICAL:
- rv, boat, cycle, atv, auto, snowmobile

STEP 2 - EXTRACT FILTERS:
- vehicleTypes: Specific types (e.g., "Class A", "travel trailer", "pontoon")
- makes: Brand names (e.g., "Winnebago", "Thor", "Jayco", "Forest River")
- condition: "new" or "used"
- minPrice, maxPrice: Price range in dollars (e.g., "under 100k" = maxPrice: 100000)
- minYear, maxYear: Year range
- minSleeps, maxSleeps: Sleeping capacity
- features: Desired features (e.g., "slide-out", "bunk beds", "diesel")
- useCase: Purpose (e.g., "full-time living", "weekend camping")

STEP 3 - SET INTENT:
- intent: "informational" (wants info), "transactional" (wants to buy), or "hybrid"
- wantsRanking: true if asking for "best", "top", "recommended"
- wantsComparison: true if comparing things
- confidence: 0-100

Return ONLY valid JSON:
{
  "vertical": "rv",
  "vehicleTypes": ["Class A"],
  "maxPrice": 100000,
  "features": ["slide-out"],
  "intent": "transactional",
  "confidence": 85
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { temperature: 0.2, maxOutputTokens: 1024 }
    });

    const text = response.text || "";
    let jsonStr = text.trim();
    
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (codeBlockMatch?.[1]) {
      jsonStr = codeBlockMatch[1].trim();
    } else {
      const jsonObjectMatch = text.match(/\{[\s\S]*\}/);
      if (jsonObjectMatch) {
        jsonStr = jsonObjectMatch[0];
      }
    }
    
    jsonStr = jsonStr.replace(/^```json?\s*/i, '').replace(/```\s*$/i, '').trim();

    const parsed = JSON.parse(jsonStr);
    return {
      ...parsed,
      confidence: parsed.confidence || 50,
      intent: parsed.intent || 'transactional',
    };
  } catch {
    return { confidence: 0 };
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim();
    const vertical = searchParams.get("vertical") || "rv";
    const zipcode = searchParams.get("zipcode");

    if (!query) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    const filters = await parseNaturalLanguageQuery(query);
    const detectedVertical = filters.vertical || vertical;

    const searchParamsResult: Record<string, string> = {};
    if (filters.vehicleTypes?.length) searchParamsResult.vehicleTypes = filters.vehicleTypes.join(",");
    if (filters.makes?.length) searchParamsResult.makes = filters.makes.join(",");
    if (filters.condition) searchParamsResult.condition = filters.condition;
    if (filters.minPrice) searchParamsResult.minPrice = String(filters.minPrice);
    if (filters.maxPrice) searchParamsResult.maxPrice = String(filters.maxPrice);
    if (filters.minYear) searchParamsResult.minYear = String(filters.minYear);
    if (filters.maxYear) searchParamsResult.maxYear = String(filters.maxYear);
    if (zipcode) searchParamsResult.zipcode = zipcode;

    let resolvedTypeIds: string[] = [];
    let resolvedMakeIds: string[] = [];

    if (filters.vehicleTypes?.length) {
      const normalizeTypeName = (name: string) => 
        name.toLowerCase().replace(/\s+/g, ' ').trim().replace(/s$/, '');
      
      const typeNames = filters.vehicleTypes.map(t => normalizeTypeName(t));
      const typeTableMap: Record<string, any> = {
        'rv': rvTypes, 'boat': boatTypes, 'cycle': cycleTypes,
        'auto': autoTypes, 'atv': atvTypes, 'snowmobile': snowmobileTypes
      };
      const typeTable = typeTableMap[detectedVertical] || rvTypes;
      const allTypes = await db.select().from(typeTable);
      resolvedTypeIds = allTypes
        .filter((t: any) => {
          const standardNorm = normalizeTypeName(t.standardName || '');
          const displayNorm = normalizeTypeName(t.displayName || '');
          return typeNames.some(name => 
            standardNorm.includes(name) || displayNorm.includes(name) ||
            name.includes(standardNorm) || name.includes(displayNorm)
          );
        })
        .map((t: any) => t.id);
    }

    if (filters.makes?.length) {
      const makeNames = filters.makes.map(m => m.toLowerCase());
      const makeTableMap: Record<string, any> = {
        'rv': rvMakes, 'boat': boatMakes, 'cycle': cycleMakes,
        'auto': autoMakes, 'atv': atvMakes, 'snowmobile': snowmobileMakes
      };
      const makeTable = makeTableMap[detectedVertical] || rvMakes;
      const allMakes = await db.select().from(makeTable);
      resolvedMakeIds = allMakes
        .filter((m: any) => 
          makeNames.some(name => 
            m.standardName?.toLowerCase() === name || 
            m.displayName?.toLowerCase() === name
          )
        )
        .map((m: any) => m.id);
    }

    if (resolvedTypeIds.length) searchParamsResult.vehicleTypes = resolvedTypeIds.join(",");
    if (resolvedMakeIds.length) searchParamsResult.makes = resolvedMakeIds.join(",");

    const conditions: any[] = [
      eq(vehicles.isActive, true),
      sql`array_length(${vehicles.imageUrls}, 1) > 1`,
      eq(vehicles.vertical, detectedVertical),
    ];

    if (resolvedTypeIds.length) {
      const typeIdCol = detectedVertical === 'boat' ? vehicles.boatTypeId :
                        detectedVertical === 'cycle' ? vehicles.cycleTypeId :
                        detectedVertical === 'auto' ? vehicles.autoTypeId :
                        detectedVertical === 'atv' ? vehicles.atvTypeId :
                        detectedVertical === 'snowmobile' ? vehicles.snowmobileTypeId :
                        vehicles.rvTypeId;
      conditions.push(inArray(typeIdCol, resolvedTypeIds));
    }

    if (resolvedMakeIds.length) {
      const makeIdCol = detectedVertical === 'boat' ? vehicles.boatMakeId :
                        detectedVertical === 'cycle' ? vehicles.cycleMakeId :
                        detectedVertical === 'auto' ? vehicles.autoMakeId :
                        detectedVertical === 'atv' ? vehicles.atvMakeId :
                        detectedVertical === 'snowmobile' ? vehicles.snowmobileMakeId :
                        vehicles.rvMakeId;
      conditions.push(inArray(makeIdCol, resolvedMakeIds));
    }

    if (filters.minPrice) {
      conditions.push(or(
        gte(vehicles.advertisedPrice, String(filters.minPrice)),
        gte(vehicles.retailPrice, String(filters.minPrice))
      ));
    }
    if (filters.maxPrice) {
      conditions.push(or(
        lte(vehicles.advertisedPrice, String(filters.maxPrice)),
        lte(vehicles.retailPrice, String(filters.maxPrice))
      ));
    }
    if (filters.minYear) conditions.push(gte(vehicles.year, filters.minYear));
    if (filters.maxYear) conditions.push(lte(vehicles.year, filters.maxYear));
    if (filters.condition) {
      conditions.push(eq(vehicles.condition, filters.condition === 'new' ? 'New' : 'Used'));
    }

    const allVehicles = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        imageUrls: vehicles.imageUrls,
        condition: vehicles.condition,
        mileage: vehicles.mileage,
        percentBelowMarket: vehicles.percentBelowMarket,
        vertical: vehicles.vertical,
        city: dealers.city,
        state: dealers.state,
        dealerName: dealers.name,
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .orderBy(desc(vehicles.createdAt))
      .limit(500);

    const vehiclesToShow = allVehicles.slice(0, 20);
    const totalCount = allVehicles.length;

    const prices = vehiclesToShow
      .map(v => parseFloat(v.advertisedPrice || v.retailPrice || "0"))
      .filter(p => p > 0);
    const avgPrice = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;
    const dealsCount = vehiclesToShow.filter(v => v.percentBelowMarket && Number(v.percentBelowMarket) >= 10).length;

    const verticalNames: Record<string, string> = {
      rv: "RVs", boat: "boats", cycle: "motorcycles",
      atv: "ATVs", auto: "vehicles", snowmobile: "snowmobiles"
    };

    let context = {
      summary: `I found ${totalCount} ${verticalNames[detectedVertical] || "vehicles"} matching your search. Prices range from $${minPrice.toLocaleString()} to $${maxPrice.toLocaleString()}, with an average of $${avgPrice.toLocaleString()}.`,
      keyPoints: [] as string[],
      priceInsight: "",
      recommendation: ""
    };

    try {
      const contextPrompt = `You are a helpful vehicle search assistant. The user searched for: "${query}"

SEARCH RESULTS:
- Found: ${totalCount} ${verticalNames[detectedVertical] || "vehicles"}
- Price Range: $${minPrice.toLocaleString()} - $${maxPrice.toLocaleString()}
- Average Price: $${avgPrice.toLocaleString()}
- Great Deals (10%+ below market): ${dealsCount}

Provide a helpful, conversational response. Return JSON:
{
  "summary": "A 2-3 sentence friendly overview of what was found",
  "keyPoints": ["One insight", "Another observation"],
  "priceInsight": "One sentence about pricing",
  "recommendation": "One actionable recommendation"
}

Be conversational and specific to their search.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: contextPrompt }] }],
        config: { temperature: 0.7, maxOutputTokens: 1000 }
      });

      const text = response.text || "";
      let cleaned = text.trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) cleaned = jsonMatch[0];

      const parsed = JSON.parse(cleaned);
      context = {
        summary: typeof parsed.summary === 'string' ? parsed.summary : context.summary,
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.filter((p: any) => typeof p === 'string') : [],
        priceInsight: typeof parsed.priceInsight === 'string' ? parsed.priceInsight : "",
        recommendation: typeof parsed.recommendation === 'string' ? parsed.recommendation : ""
      };
    } catch {
    }

    return NextResponse.json({
      context,
      vehicles: vehiclesToShow,
      totalCount,
      searchParams: searchParamsResult,
      vertical: detectedVertical,
      confidence: filters.confidence || 0,
      originalQuery: query,
      intent: filters.intent || 'transactional',
    });
  } catch (error) {
    return NextResponse.json({
      error: "Failed to process AI search",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const body = await request.json();
  const url = new URL(request.url);
  url.searchParams.set("q", body.query || "");
  url.searchParams.set("vertical", body.vertical || "rv");
  if (body.zipcode) url.searchParams.set("zipcode", body.zipcode);
  
  const newRequest = new Request(url.toString(), { method: "GET" });
  return GET(newRequest);
}
