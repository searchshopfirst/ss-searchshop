import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export type QueryIntent = 'informational' | 'transactional' | 'hybrid';

// Query type categories for specialized responses
export type QueryType = 
  | 'ranking'           // "best rv motorhomes 2025"
  | 'comparison'        // "Class A vs Class C"
  | 'budget'            // "best rv under 50k"
  | 'useCase'           // "best rv for full-time living"
  | 'beginner'          // "first rv for beginners"
  | 'brand'             // "tell me about Newmar"
  | 'model'             // "Winnebago View specs"
  | 'feature'           // "rv with bunk beds"
  | 'size'              // "rv that sleeps 8"
  | 'market'            // "rv market trends 2025"
  | 'problemSolving'    // "fuel efficient motorhome"
  | 'location'          // "rv for cold weather"
  | 'educational'       // "how to choose an rv"
  | 'family'            // "rv for family of 5"
  | 'seasonal'          // "snowmobile for deep powder"
  | 'general';          // default transactional search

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
  confidence: number; // 0-100, how confident the AI is in the parsing
  originalQuery: string;
  // Intent detection fields
  intent?: QueryIntent;
  queryType?: QueryType;
  wantsRanking?: boolean;
  wantsComparison?: boolean;
  timeframe?: string; // e.g., "2025", "this year"
  // Comparison-specific fields
  comparisonItems?: string[]; // e.g., ["Class A", "Class C"] or ["Thor", "Winnebago"]
  comparisonType?: 'types' | 'brands' | 'models' | 'features'; // what is being compared
  // Brand/model research fields
  brandFocus?: string; // e.g., "Newmar", "Thor"
  modelFocus?: string; // e.g., "Winnebago View"
  // Family/group fields
  groupSize?: number; // e.g., 5 for "family of 5"
  // Problem/feature fields
  problemToSolve?: string; // e.g., "fuel efficiency", "easy to drive"
  desiredCapability?: string; // e.g., "towing", "off-grid"
  // Location/climate fields
  climateType?: string; // e.g., "cold weather", "desert", "saltwater"
  // Activity fields
  activityType?: string; // e.g., "fishing", "camping", "commuting"
}

// Helper function to repair truncated JSON
function repairTruncatedJson(jsonStr: string): string {
  let repaired = jsonStr.trim();
  
  // Count unclosed brackets
  const openBraces = (repaired.match(/\{/g) || []).length;
  const closeBraces = (repaired.match(/\}/g) || []).length;
  const openBrackets = (repaired.match(/\[/g) || []).length;
  const closeBrackets = (repaired.match(/\]/g) || []).length;
  
  // Handle truncated strings - look for odd number of quotes after last complete field
  const lastCompleteFieldMatch = repaired.match(/(.*"[^"]*":\s*(?:"[^"]*"|[\d.]+|\[[^\]]*\]|true|false|null)\s*,?)\s*"[^"]*$/s);
  if (lastCompleteFieldMatch) {
    repaired = lastCompleteFieldMatch[1];
  }
  
  // Remove trailing incomplete field assignments
  repaired = repaired.replace(/,\s*"[^"]*":\s*(?:"[^"]*)?$/s, '');
  repaired = repaired.replace(/,\s*"[^"]*":\s*\[[^\]]*$/s, '');
  
  // Remove trailing comma
  repaired = repaired.replace(/,\s*$/s, '');
  
  // Close unclosed brackets
  for (let i = 0; i < openBrackets - closeBrackets; i++) {
    repaired += ']';
  }
  for (let i = 0; i < openBraces - closeBraces; i++) {
    repaired += '}';
  }
  
  return repaired;
}

// Helper function to extract fields from broken JSON using regex
function extractFieldsFromBrokenJson(jsonStr: string, originalQuery: string): Partial<ParsedSearchFilters> {
  const result: Partial<ParsedSearchFilters> = {
    originalQuery,
    confidence: 30 // Low confidence since we're doing fallback extraction
  };
  
  // Extract queryType
  const queryTypeMatch = jsonStr.match(/"queryType"\s*:\s*"([^"]+)"/);
  if (queryTypeMatch) result.queryType = queryTypeMatch[1] as any;
  
  // Extract vertical
  const verticalMatch = jsonStr.match(/"vertical"\s*:\s*"([^"]+)"/);
  if (verticalMatch) result.vertical = verticalMatch[1] as any;
  
  // Extract vehicleTypes array
  const vehicleTypesMatch = jsonStr.match(/"vehicleTypes"\s*:\s*\[([\s\S]*?)\]/);
  if (vehicleTypesMatch) {
    const typesStr = vehicleTypesMatch[1];
    const types = typesStr.match(/"([^"]+)"/g);
    if (types) result.vehicleTypes = types.map(t => t.replace(/"/g, ''));
  }
  
  // Extract features array
  const featuresMatch = jsonStr.match(/"features"\s*:\s*\[([\s\S]*?)\]/);
  if (featuresMatch) {
    const featStr = featuresMatch[1];
    const feats = featStr.match(/"([^"]+)"/g);
    if (feats) result.features = feats.map(f => f.replace(/"/g, ''));
  }
  
  // Extract makes array
  const makesMatch = jsonStr.match(/"makes"\s*:\s*\[([\s\S]*?)\]/);
  if (makesMatch) {
    const makesStr = makesMatch[1];
    const makes = makesStr.match(/"([^"]+)"/g);
    if (makes) result.makes = makes.map(m => m.replace(/"/g, ''));
  }
  
  // Extract price values
  const minPriceMatch = jsonStr.match(/"minPrice"\s*:\s*(\d+)/);
  if (minPriceMatch) result.minPrice = parseInt(minPriceMatch[1]);
  
  const maxPriceMatch = jsonStr.match(/"maxPrice"\s*:\s*(\d+)/);
  if (maxPriceMatch) result.maxPrice = parseInt(maxPriceMatch[1]);
  
  // Extract condition
  const conditionMatch = jsonStr.match(/"condition"\s*:\s*"([^"]+)"/);
  if (conditionMatch) result.condition = conditionMatch[1] as any;
  
  // Extract sleeps
  const minSleepsMatch = jsonStr.match(/"minSleeps"\s*:\s*(\d+)/);
  if (minSleepsMatch) result.minSleeps = parseInt(minSleepsMatch[1]);
  
  // Extract useCase
  const useCaseMatch = jsonStr.match(/"useCase"\s*:\s*"([^"]+)"/);
  if (useCaseMatch) result.useCase = useCaseMatch[1];
  
  // Extract intent
  const intentMatch = jsonStr.match(/"intent"\s*:\s*"([^"]+)"/);
  if (intentMatch) result.intent = intentMatch[1] as any;
  
  console.log('[NL SEARCH] Extracted from broken JSON:', result);
  return result;
}

export async function parseNaturalLanguageQuery(query: string): Promise<ParsedSearchFilters> {
  try {
    console.log(`[NL SEARCH] Parsing query: "${query}"`);

    const prompt = `You are a vehicle search assistant. Extract structured filters and detect query type from natural language.

QUERY: "${query}"

STEP 1 - DETECT QUERY TYPE (choose ONE primary type):
- "ranking": asking for best/top/recommended items (e.g., "best rv motorhomes 2025")
- "comparison": comparing types/brands/models (e.g., "Class A vs Class C", "Thor vs Winnebago")
- "budget": focused on price/affordability (e.g., "best rv under 50k", "affordable motorhome")
- "useCase": specific lifestyle/purpose (e.g., "rv for full-time living", "boat for fishing")
- "beginner": first-time buyer guidance (e.g., "first rv for beginners", "starter motorcycle")
- "brand": asking about a specific manufacturer (e.g., "tell me about Newmar", "are Thor RVs reliable")
- "model": researching specific model (e.g., "Winnebago View specs", "Forest River Georgetown reviews")
- "feature": searching by specific feature (e.g., "rv with bunk beds", "diesel pusher with washer dryer")
- "size": capacity/dimensions focused (e.g., "rv that sleeps 8", "compact motorhome")
- "market": market trends/pricing info (e.g., "rv market trends 2025", "are rv prices dropping")
- "problemSolving": solving a specific need (e.g., "fuel efficient motorhome", "easy to drive rv")
- "location": climate/environment specific (e.g., "rv for cold weather", "boat for saltwater")
- "educational": how-to/learning (e.g., "how to choose an rv", "what to look for in used boat")
- "family": group/family size focused (e.g., "rv for family of 5", "couple's weekend boat")
- "seasonal": activity/season specific (e.g., "snowmobile for deep powder", "summer lake boat")
- "general": standard vehicle search

STEP 2 - EXTRACT FILTERS:
- vertical: rv, boat, cycle, atv, auto, snowmobile
- vehicleTypes: Specific types (e.g., "Class A", "travel trailer", "pontoon")
- makes: Brand names (e.g., "Winnebago", "Thor", "Newmar")
- models: Specific models (e.g., "View", "Georgetown")
- condition: "new" or "used"
- minPrice, maxPrice: Price range in dollars
- minYear, maxYear: Year range
- minSleeps, maxSleeps: Sleeping capacity
- features: Desired features (e.g., "bunk beds", "slide-out", "diesel")
- useCase: Purpose (e.g., "full-time living", "weekend camping")

STEP 3 - EXTRACT TYPE-SPECIFIC FIELDS:
For comparison queries:
- comparisonItems: array of items being compared (e.g., ["Class A", "Class C"])
- comparisonType: "types", "brands", "models", or "features"

For brand/model queries:
- brandFocus: the brand being researched (e.g., "Newmar")
- modelFocus: the specific model (e.g., "Winnebago View")

For family/group queries:
- groupSize: number of people (e.g., 5 for "family of 5")

For problem-solving queries:
- problemToSolve: the issue (e.g., "fuel efficiency", "easy to drive")
- desiredCapability: what they need (e.g., "towing", "off-grid")

For location/climate queries:
- climateType: the environment (e.g., "cold weather", "desert", "saltwater")

For activity queries:
- activityType: the activity (e.g., "fishing", "camping", "commuting")

STEP 4 - SET INTENT:
- intent: "informational", "transactional", or "hybrid"
- wantsRanking: true if asking for best/top items
- wantsComparison: true if comparing things
- timeframe: year/period mentioned (e.g., "2025")
- confidence: 0-100

Return ONLY valid JSON:
{
  "queryType": "comparison",
  "vertical": "rv",
  "comparisonItems": ["Class A", "Class C"],
  "comparisonType": "types",
  "intent": "informational",
  "wantsComparison": true,
  "confidence": 95
}`;

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      config: {
        temperature: 0.2, // Even lower temperature for more consistent parsing
        maxOutputTokens: 2048, // Increased to ensure full response
      }
    });

    const text = response.text || "";
    console.log('[NL SEARCH] Raw AI response:', text?.substring(0, 500));

    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = text.trim();
    
    // First try to extract from markdown code blocks
    const codeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (codeBlockMatch && codeBlockMatch[1]) {
      jsonStr = codeBlockMatch[1].trim();
    } else {
      // Fallback: find raw JSON object
      const jsonObjectMatch = text.match(/\{[\s\S]*\}/);
      if (jsonObjectMatch) {
        jsonStr = jsonObjectMatch[0];
      }
    }
    
    // Clean any remaining markdown artifacts
    jsonStr = jsonStr.replace(/^```json?\s*/i, '').replace(/```\s*$/i, '').trim();
    
    // Try to repair truncated JSON
    jsonStr = repairTruncatedJson(jsonStr);
    
    console.log('[NL SEARCH] Cleaned JSON:', jsonStr.substring(0, 300));

    let parsed: Partial<ParsedSearchFilters>;
    try {
      parsed = JSON.parse(jsonStr) as Partial<ParsedSearchFilters>;
    } catch (parseError) {
      // If JSON parse fails, try to extract fields manually
      console.log('[NL SEARCH] JSON parse failed, attempting field extraction');
      parsed = extractFieldsFromBrokenJson(jsonStr, query);
    }

    // Add original query and ensure confidence exists
    const result: ParsedSearchFilters = {
      ...parsed,
      originalQuery: query,
      confidence: parsed.confidence || 50,
      intent: parsed.intent || 'transactional',
      queryType: parsed.queryType || 'general',
      wantsRanking: parsed.wantsRanking || parsed.queryType === 'ranking',
      wantsComparison: parsed.wantsComparison || parsed.queryType === 'comparison',
      timeframe: parsed.timeframe,
      // Type-specific fields
      comparisonItems: parsed.comparisonItems,
      comparisonType: parsed.comparisonType,
      brandFocus: parsed.brandFocus,
      modelFocus: parsed.modelFocus,
      groupSize: parsed.groupSize,
      problemToSolve: parsed.problemToSolve,
      desiredCapability: parsed.desiredCapability,
      climateType: parsed.climateType,
      activityType: parsed.activityType
    };

    console.log('[NL SEARCH] Parsed filters:', JSON.stringify(result, null, 2));

    return result;

  } catch (error) {
    console.error('[NL SEARCH] Parsing error:', error);
    
    // Return a fallback with low confidence
    return {
      keywords: [query],
      originalQuery: query,
      confidence: 0
    };
  }
}

// Helper function to convert parsed filters to URL query params
export function filtersToQueryParams(filters: ParsedSearchFilters): Record<string, string> {
  const params: Record<string, string> = {};

  if (filters.vertical) params.vertical = filters.vertical;
  if (filters.vehicleTypes?.length) params.vehicleTypes = filters.vehicleTypes.join(',');
  if (filters.makes?.length) params.makes = filters.makes.join(',');
  if (filters.models?.length) params.models = filters.models.join(',');
  if (filters.condition) params.condition = filters.condition;
  if (filters.minPrice) params.minPrice = filters.minPrice.toString();
  if (filters.maxPrice) params.maxPrice = filters.maxPrice.toString();
  if (filters.minYear) params.minYear = filters.minYear.toString();
  if (filters.maxYear) params.maxYear = filters.maxYear.toString();
  if (filters.minLength) params.minLength = filters.minLength.toString();
  if (filters.maxLength) params.maxLength = filters.maxLength.toString();
  if (filters.minMileage) params.minMileage = filters.minMileage.toString();
  if (filters.maxMileage) params.maxMileage = filters.maxMileage.toString();
  if (filters.minSleeps) params.minSleeps = filters.minSleeps.toString();
  if (filters.maxSleeps) params.maxSleeps = filters.maxSleeps.toString();

  // Combine features and keywords for text search
  const searchTerms = [
    ...(filters.features || []),
    ...(filters.keywords || []),
    filters.useCase
  ].filter(Boolean);

  if (searchTerms.length > 0) {
    params.q = searchTerms.join(' ');
  }

  return params;
}
