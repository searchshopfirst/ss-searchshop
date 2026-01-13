import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

const BANNER_SIZES = [
  { width: 728, height: 90, name: "Leaderboard" },
  { width: 320, height: 100, name: "Large Mobile Banner" },
  { width: 320, height: 50, name: "Mobile Banner" },
  { width: 300, height: 600, name: "Half Page" },
  { width: 300, height: 250, name: "Medium Rectangle" },
  { width: 160, height: 600, name: "Wide Skyscraper" },
];

export async function POST(request: NextRequest) {
  try {
    const { prompt, referenceUrl, campaignName } = await request.json();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const designPrompt = `You are an expert digital advertising banner designer. Create detailed design specifications for a set of advertising banners.

Campaign: ${campaignName || "Advertisement"}
Design Brief: ${prompt}
${referenceUrl ? `Reference URL for inspiration: ${referenceUrl}` : ""}

For each of the following banner sizes, provide a complete design specification:
${BANNER_SIZES.map(s => `- ${s.name} (${s.width}x${s.height}px)`).join("\n")}

For EACH size, provide:
1. Layout description (how elements are arranged given the aspect ratio)
2. Primary headline text (short, punchy)
3. Subheadline or supporting text
4. Call-to-action button text
5. Color scheme (primary, secondary, accent colors as hex codes)
6. Background style (solid color, gradient, or pattern description)
7. Typography recommendations (font styles for headline vs body)
8. Visual elements to include (icons, imagery suggestions)

Consider each banner's unique aspect ratio:
- Leaderboard (728x90): Very wide, horizontal - best for single-line headlines
- Large Mobile Banner (320x100): Wide mobile format
- Mobile Banner (320x50): Thin strip - minimal text
- Half Page (300x600): Tall vertical - can have more content stacked
- Medium Rectangle (300x250): Almost square - balanced layout
- Wide Skyscraper (160x600): Very tall, narrow - vertical stacking

Return your response as a JSON object with this structure:
{
  "theme": {
    "primaryColor": "#hex",
    "secondaryColor": "#hex",
    "accentColor": "#hex",
    "backgroundColor": "#hex",
    "textColor": "#hex"
  },
  "banners": [
    {
      "size": "728x90",
      "name": "Leaderboard",
      "headline": "text",
      "subheadline": "text or null",
      "cta": "button text",
      "layout": "description",
      "background": "description",
      "visualElements": ["list", "of", "elements"]
    }
  ]
}`;

    const response = await gemini.models.generateContent({
      model: "gemini-2.5-flash",
      contents: designPrompt,
    });

    const responseText = response.text || "";
    
    // Extract JSON from the response
    let designSpec;
    try {
      // Try to find JSON in the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        designSpec = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found in response");
      }
    } catch (parseError) {
      console.error("Failed to parse Gemini response:", parseError);
      return NextResponse.json({
        error: "Failed to parse AI response",
        rawResponse: responseText,
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      designSpec,
      prompt,
      referenceUrl,
    });
  } catch (error: any) {
    console.error("Gemini banner generation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate banner designs" },
      { status: 500 }
    );
  }
}
