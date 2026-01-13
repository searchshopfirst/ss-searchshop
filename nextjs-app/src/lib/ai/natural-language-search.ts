import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export type QueryIntent = 'informational' | 'transactional' | 'hybrid';

export type QueryType = 
  | 'ranking' | 'comparison' | 'budget' | 'useCase' | 'beginner' 
  | 'brand' | 'model' | 'feature' | 'size' | 'market' 
  | 'problemSolving' | 'location' | 'educational' | 'family' | 'seasonal' | 'general';

export interface ParsedSearchFilters {
  vertical?: 'rv' | 'boat' | 'cycle' | 'atv' | 'auto' | 'snowmobile';
  vehicleTypes?: string[];
  makes?: string[];
  models?: string[];
  condition?: 'new' | 'used';
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minLength?: number;
  maxLength?: number;
  minMileage?: number;
  maxMileage?: number;
  minSleeps?: number;
  maxSleeps?: number;
  features?: string[];
  keywords?: string[];
  useCase?: string;
  confidence: number;
  originalQuery: string;
  intent?: QueryIntent;
  queryType?: QueryType;
  wantsRanking?: boolean;
  wantsComparison?: boolean;
  timeframe?: string;
  comparisonItems?: string[];
  comparisonType?: 'types' | 'brands' | 'models' | 'features';
  brandFocus?: string;
  modelFocus?: string;
  groupSize?: number;
  problemToSolve?: string;
  desiredCapability?: string;
  climateType?: string;
  activityType?: string;
}

function repairTruncatedJson(jsonStr: string): string {
  let repaired = jsonStr.trim();
  
  const openBraces = (repaired.match(/\{/g) || []).length;
  const closeBraces = (repaired.match(/\}/g) || []).length;
  const openBrackets = (repaired.match(/\[/g) || []).length;
  const closeBrackets = (repaired.match(/\]/g) || []).length;
  
  const lastCompleteFieldMatch = repaired.match(/(.*"[^"]*":\s*(?:"[^"]*"|[\d.]+|\[[^\]]*\]|true|false|null)\s*,?)\s*"[^"]*$/s);
  if (lastCompleteFieldMatch) {
    repaired = lastCompleteFieldMatch[1];
  }
  
  repaired = repaired.replace(/,\s*"[^"]*":\s*(?:"[^"]*)?$/s, '');
  repaired = repaired.replace(/,\s*"[^"]*":\s*\[[^\]]*$/s, '');
  repaired = repaired.replace(/,\s*$/s, '');
  
  for (let i = 0; i < openBrackets - closeBrackets; i++) {
    repaired += ']';
  }
  for (let i = 0; i < openBraces - closeBraces; i++) {
    repaired += '}';
  }
  
  return repaired;
}

function extractFieldsFromBrokenJson(jsonStr: string, originalQuery: string): Partial<ParsedSearchFilters> {
  const result: Partial<ParsedSearchFilters> = {
    originalQuery,
    confidence: 30
  };
  
  const queryTypeMatch = jsonStr.match(/"queryType"\s*:\s*"([^"]+)"/);
  if (queryTypeMatch) result.queryType = queryTypeMatch[1] as QueryType;
  
  const verticalMatch = jsonStr.match(/"vertical"\s*:\s*"([^"]+)"/);
  if (verticalMatch) result.vertical = verticalMatch[1] as ParsedSearchFilters['vertical'];
  
  const vehicleTypesMatch = jsonStr.match(/"vehicleTypes"\s*:\s*\[([\s\S]*?)\]/);
  if (vehicleTypesMatch) {
    const typesStr = vehicleTypesMatch[1];
    const types = typesStr.match(/"([^"]+)"/g);
    if (types) result.vehicleTypes = types.map(t => t.replace(/"/g, ''));
  }
  
  const featuresMatch = jsonStr.match(/"features"\s*:\s*\[([\s\S]*?)\]/);
  if (featuresMatch) {
    const featStr = featuresMatch[1];
    const feats = featStr.match(/"([^"]+)"/g);
    if (feats) result.features = feats.map(f => f.replace(/"/g, ''));
  }
  
  const makesMatch = jsonStr.match(/"makes"\s*:\s*\[([\s\S]*?)\]/);
  if (makesMatch) {
    const makesStr = makesMatch[1];
    const makes = makesStr.match(/"([^"]+)"/g);
    if (makes) result.makes = makes.map(m => m.replace(/"/g, ''));
  }
  
  const minPriceMatch = jsonStr.match(/"minPrice"\s*:\s*(\d+)/);
  if (minPriceMatch) result.minPrice = parseInt(minPriceMatch[1]);
  
  const maxPriceMatch = jsonStr.match(/"maxPrice"\s*:\s*(\d+)/);
  if (maxPriceMatch) result.maxPrice = parseInt(maxPriceMatch[1]);
  
  const conditionMatch = jsonStr.match(/"condition"\s*:\s*"([^"]+)"/);
  if (conditionMatch) result.condition = conditionMatch[1] as 'new' | 'used';
  
  const minSleepsMatch = jsonStr.match(/"minSleeps"\s*:\s*(\d+)/);
  if (minSleepsMatch) result.minSleeps = parseInt(minSleepsMatch[1]);
  
  const useCaseMatch = jsonStr.match(/"useCase"\s*:\s*"([^"]+)"/);
  if (useCaseMatch) result.useCase = useCaseMatch[1];
  
  const intentMatch = jsonStr.match(/"intent"\s*:\s*"([^"]+)"/);
  if (intentMatch) result.intent = intentMatch[1] as QueryIntent;
  
  return result;
}

export async function parseNaturalLanguageQuery(query: string): Promise<ParsedSearchFilters> {
  try {
    console.log(`[NL SEARCH] Parsing query: "${query}"`);

    const prompt = `You are a vehicle search assistant. Extract structured filters from natural language.

QUERY: "${query}"

STEP 1 - DETECT QUERY TYPE (choose ONE):
- "ranking": best/top items (e.g., "best rv motorhomes 2025")
- "comparison": comparing types/brands (e.g., "Class A vs Class C")
- "budget": price focused (e.g., "rv under 50k")
- "useCase": lifestyle/purpose (e.g., "rv for full-time living")
- "feature": specific feature (e.g., "rv with bunk beds")
- "size": capacity focused (e.g., "rv that sleeps 8")
- "family": group size (e.g., "rv for family of 5")
- "general": standard search

STEP 2 - EXTRACT FILTERS:
- vertical: rv, boat, cycle, atv, auto, snowmobile
- vehicleTypes: Specific types (e.g., "Class A", "travel trailer")
- makes: Brand names (e.g., "Winnebago", "Thor")
- condition: "new" or "used"
- minPrice, maxPrice: Price range
- minYear, maxYear: Year range
- minSleeps, maxSleeps: Sleeping capacity
- features: Desired features
- useCase: Purpose

STEP 3 - SET INTENT:
- intent: "informational", "transactional", or "hybrid"
- wantsRanking: true if asking for best/top items
- wantsComparison: true if comparing things
- confidence: 0-100

Return ONLY valid JSON:
{
  "queryType": "feature",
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
      config: { temperature: 0.2, maxOutputTokens: 2048 }
    });

    const text = response.text || "";
    let jsonStr = text.trim();
    
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (codeBlockMatch && codeBlockMatch[1]) {
      jsonStr = codeBlockMatch[1].trim();
    } else {
      const jsonObjectMatch = text.match(/\{[\s\S]*\}/);
      if (jsonObjectMatch) {
        jsonStr = jsonObjectMatch[0];
      }
    }
    
    jsonStr = jsonStr.replace(/^```json?\s*/i, '').replace(/```\s*$/i, '').trim();
    jsonStr = repairTruncatedJson(jsonStr);

    let parsed: Partial<ParsedSearchFilters>;
    try {
      parsed = JSON.parse(jsonStr) as Partial<ParsedSearchFilters>;
    } catch {
      parsed = extractFieldsFromBrokenJson(jsonStr, query);
    }

    const result: ParsedSearchFilters = {
      ...parsed,
      originalQuery: query,
      confidence: parsed.confidence || 50,
      intent: parsed.intent || 'transactional',
      queryType: parsed.queryType || 'general',
      wantsRanking: parsed.wantsRanking || parsed.queryType === 'ranking',
      wantsComparison: parsed.wantsComparison || parsed.queryType === 'comparison',
    };

    console.log('[NL SEARCH] Parsed filters:', JSON.stringify(result, null, 2));
    return result;

  } catch (error) {
    console.error('[NL SEARCH] Parsing error:', error);
    return {
      keywords: [query],
      originalQuery: query,
      confidence: 0
    };
  }
}
