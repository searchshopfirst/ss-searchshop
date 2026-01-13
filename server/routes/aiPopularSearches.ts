import { Request, Response, Router } from "express";
import { storage } from "../storage";
import { GoogleGenAI } from "@google/genai";

const router = Router();

const VERTICALS = ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];

const VERTICAL_QUERIES: Record<string, string[]> = {
  rv: ["RV", "motorhome", "travel trailer", "camper", "fifth wheel", "Class A motorhome", "Class C RV"],
  boat: ["boat", "fishing boat", "pontoon boat", "center console", "bass boat", "yacht", "watercraft"],
  auto: ["car", "truck", "SUV", "used car", "pickup truck", "sedan", "electric vehicle"],
  cycle: ["motorcycle", "sport bike", "cruiser motorcycle", "Harley Davidson", "dirt bike", "adventure bike"],
  atv: ["ATV", "side by side", "UTV", "quad", "off road vehicle", "Can-Am", "Polaris"],
  snowmobile: ["snowmobile", "Ski-Doo", "Polaris snowmobile", "Arctic Cat", "snow machine"],
};

const VERTICAL_ZONES: Record<string, string> = {
  rv: "rv_home",
  boat: "boat_home", 
  auto: "auto_home",
  cycle: "cycle_home",
  atv: "atv_home",
  snowmobile: "snowmobile_home",
};

async function fetchGoogleTrends(vertical: string): Promise<any[]> {
  const serpApiKey = process.env.SERPAPI_API_KEY;
  if (!serpApiKey) {
    throw new Error("SERPAPI_API_KEY not configured");
  }

  const queries = VERTICAL_QUERIES[vertical] || [vertical];
  const trendsResults: any[] = [];

  for (const query of queries) {
    try {
      const url = new URL("https://serpapi.com/search.json");
      url.searchParams.set("engine", "google_trends");
      url.searchParams.set("q", query);
      url.searchParams.set("data_type", "RELATED_QUERIES");
      url.searchParams.set("geo", "US");
      url.searchParams.set("api_key", serpApiKey);

      const response = await fetch(url.toString());
      if (response.ok) {
        const data = await response.json();
        if (data.related_queries) {
          const rising = data.related_queries.rising || [];
          const top = data.related_queries.top || [];
          trendsResults.push({
            baseQuery: query,
            rising: rising.slice(0, 5),
            top: top.slice(0, 5),
          });
        }
      }
    } catch (error) {
      console.error(`Failed to fetch trends for ${query}:`, error);
    }
  }

  return trendsResults;
}

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

async function generateAiSuggestions(
  vertical: string, 
  trendsData: any[]
): Promise<Array<{
  name: string;
  url: string;
  trendScore: number;
  searchVolume: string;
  aiReasoning: string;
  sourceQuery: string;
}>> {
  const prompt = `You are an expert at analyzing Google Trends data for a ${vertical.toUpperCase()} marketplace.

Given the following Google Trends data for ${vertical} searches:
${JSON.stringify(trendsData, null, 2)}

Generate 8-12 "Popular Search" suggestions that would be valuable for users browsing a ${vertical} marketplace. Each suggestion should:
1. Be relevant to real buyer intent
2. Include trending makes, models, or categories
3. Target high-value search terms

For each suggestion, provide:
- name: A clean display name (e.g., "Grand Design RVs", "Pontoon Boats Under $50k")  
- searchQuery: The query parameter to use (e.g., "Grand Design", "Pontoon")
- trendScore: Estimated trend score 0-100 based on the data
- searchVolume: Estimated volume as text (e.g., "High", "Medium", "Rising")
- reasoning: Brief explanation of why this is a good suggestion

Respond ONLY with valid JSON array, no other text:
[
  {
    "name": "...",
    "searchQuery": "...",
    "trendScore": 85,
    "searchVolume": "High",
    "reasoning": "..."
  }
]`;

  try {
    const result = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });
    const responseText = result.text || "";
    
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error("Could not parse AI response as JSON");
    }
    
    const suggestions = JSON.parse(jsonMatch[0]);
    
    return suggestions.map((s: any) => ({
      name: s.name,
      url: `/${vertical}/search?q=${encodeURIComponent(s.searchQuery)}`,
      trendScore: s.trendScore || 50,
      searchVolume: s.searchVolume || "Medium",
      aiReasoning: s.reasoning,
      sourceQuery: s.searchQuery,
    }));
  } catch (error) {
    console.error("AI generation error:", error);
    throw error;
  }
}

router.get("/api/admin/ai-popular-searches", async (req: Request, res: Response) => {
  try {
    const { vertical, status } = req.query;
    
    let suggestions;
    if (vertical && typeof vertical === "string") {
      suggestions = await storage.getAiSuggestionsByVertical(vertical);
    } else if (status && typeof status === "string") {
      suggestions = await storage.getAiSuggestionsByStatus(status);
    } else {
      suggestions = await storage.getAllAiSuggestions();
    }
    
    res.json({ suggestions });
  } catch (error: any) {
    console.error("Failed to get AI suggestions:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/api/admin/ai-popular-searches/generate", async (req: Request, res: Response) => {
  try {
    const { vertical } = req.body;
    
    if (!vertical || !VERTICALS.includes(vertical)) {
      return res.status(400).json({ error: "Invalid vertical. Must be one of: " + VERTICALS.join(", ") });
    }

    await storage.clearAiSuggestionsByVertical(vertical);

    const trendsData = await fetchGoogleTrends(vertical);
    
    if (trendsData.length === 0) {
      return res.status(500).json({ error: "Failed to fetch trends data from Google" });
    }

    const aiSuggestions = await generateAiSuggestions(vertical, trendsData);

    const created = [];
    for (const suggestion of aiSuggestions) {
      const saved = await storage.createAiSuggestion({
        name: suggestion.name,
        url: suggestion.url,
        vertical,
        trendScore: suggestion.trendScore,
        searchVolume: suggestion.searchVolume,
        aiReasoning: suggestion.aiReasoning,
        sourceQuery: suggestion.sourceQuery,
        status: "pending",
      });
      created.push(saved);
    }

    res.json({ 
      success: true, 
      message: `Generated ${created.length} AI suggestions for ${vertical}`,
      suggestions: created,
      trendsData: trendsData.length,
    });
  } catch (error: any) {
    console.error("Failed to generate AI suggestions:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/api/admin/ai-popular-searches/:id/accept", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const suggestion = await storage.getAiSuggestion(id);
    if (!suggestion) {
      return res.status(404).json({ error: "Suggestion not found" });
    }

    const zone = VERTICAL_ZONES[suggestion.vertical] || "root_home";
    const existingSearches = await storage.getPopularSearchesByZone(zone);
    const maxSortOrder = existingSearches.reduce((max, s) => Math.max(max, s.sortOrder || 0), 0);

    const popularSearch = await storage.createPopularSearch({
      name: suggestion.name,
      url: suggestion.url,
      zone,
      vertical: suggestion.vertical,
      sortOrder: maxSortOrder + 1,
      isActive: true,
    });

    await storage.updateAiSuggestion(id, { 
      status: "accepted",
      acceptedAt: new Date(),
    });

    res.json({ 
      success: true, 
      message: "Suggestion accepted and added to Popular Searches",
      popularSearch,
    });
  } catch (error: any) {
    console.error("Failed to accept suggestion:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/api/admin/ai-popular-searches/:id/reject", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const suggestion = await storage.getAiSuggestion(id);
    if (!suggestion) {
      return res.status(404).json({ error: "Suggestion not found" });
    }

    await storage.updateAiSuggestion(id, { 
      status: "rejected",
      rejectedAt: new Date(),
    });

    res.json({ 
      success: true, 
      message: "Suggestion rejected",
    });
  } catch (error: any) {
    console.error("Failed to reject suggestion:", error);
    res.status(500).json({ error: error.message });
  }
});

router.delete("/api/admin/ai-popular-searches/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await storage.deleteAiSuggestion(id);
    res.json({ success: true });
  } catch (error: any) {
    console.error("Failed to delete suggestion:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
