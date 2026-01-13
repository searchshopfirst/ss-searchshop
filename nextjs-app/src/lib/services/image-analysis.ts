import { GoogleGenAI } from "@google/genai";
import { db } from "@/lib/db";
import { imageAnalysisCache } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

export interface ImageAnalysisResult {
  score: number;
  isExteriorShot: boolean;
  angle: string;
  wheelsVisible: boolean;
  wheelsClearlyVisible: boolean;
  hasBottomShadow: boolean;
  hasHeavyTextOverlay: boolean;
  isBlurry: boolean;
  aspectRatio: string;
  hasGoodAspectRatio: boolean;
  reasoning: string;
}

const ANALYSIS_PROMPT = `Analyze this vehicle image and determine if it's suitable as a primary listing photo.

Return a JSON object with these fields:
{
  "score": <0-100 overall score for use as primary image>,
  "isExteriorShot": <true if this is an exterior shot of the vehicle>,
  "angle": <one of: "FRONT THREE-QUARTER", "FRONT", "SIDE", "REAR THREE-QUARTER", "REAR", "INTERIOR", "DETAIL", "FLOORPLAN", "OTHER">,
  "wheelsVisible": <true if wheels are visible in the shot>,
  "wheelsClearlyVisible": <true if wheels are clearly visible without obstruction>,
  "hasBottomShadow": <true if vehicle has a natural ground shadow>,
  "hasHeavyTextOverlay": <true if there is significant text/watermarks on the image>,
  "isBlurry": <true if the image is blurry or low quality>,
  "aspectRatio": <one of: "landscape", "portrait", "square", "panoramic">,
  "hasGoodAspectRatio": <true if aspect ratio is suitable for listings (landscape preferred)>,
  "reasoning": <brief explanation of scoring>
}

Scoring guidelines:
- FRONT THREE-QUARTER exterior shot with full vehicle visible = 90-100
- FRONT exterior shot with full vehicle visible = 80-90
- SIDE exterior shot with full vehicle visible = 70-80
- REAR exterior shots = 50-70
- Interior shots = 20-40
- Detail/closeup shots = 10-30
- Floorplans/diagrams = 0-10
- Wheels clearly visible adds +5
- Good aspect ratio adds +5
- Heavy text overlay reduces score by 15
- Blurry images reduce score by 20-30

Only return the JSON object, no other text.`;

export async function analyzeImageWithAI(imageUrl: string): Promise<ImageAnalysisResult | null> {
  try {
    const cached = await db
      .select()
      .from(imageAnalysisCache)
      .where(eq(imageAnalysisCache.imageUrl, imageUrl))
      .limit(1);

    if (cached.length > 0) {
      const c = cached[0];
      return {
        score: c.score,
        isExteriorShot: c.isExteriorShot,
        angle: c.angle,
        wheelsVisible: c.wheelsVisible ?? false,
        wheelsClearlyVisible: c.wheelsClearlyVisible ?? false,
        hasBottomShadow: c.hasBottomShadow ?? false,
        hasHeavyTextOverlay: c.hasHeavyTextOverlay ?? false,
        isBlurry: c.isBlurry ?? false,
        aspectRatio: c.aspectRatio ?? "landscape",
        hasGoodAspectRatio: c.hasGoodAspectRatio ?? true,
        reasoning: c.reasoning || "",
      };
    }

    const response = await gemini.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: ANALYSIS_PROMPT },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: await fetchImageAsBase64(imageUrl),
              },
            },
          ],
        },
      ],
    });

    const text = response.text || "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("[ImageAnalysis] Failed to parse AI response:", text);
      return null;
    }

    const result: ImageAnalysisResult = JSON.parse(jsonMatch[0]);

    await db.insert(imageAnalysisCache).values({
      imageUrl,
      score: result.score,
      isExteriorShot: result.isExteriorShot,
      angle: result.angle,
      wheelsVisible: result.wheelsVisible,
      wheelsClearlyVisible: result.wheelsClearlyVisible,
      hasBottomShadow: result.hasBottomShadow,
      hasHeavyTextOverlay: result.hasHeavyTextOverlay,
      isBlurry: result.isBlurry,
      aspectRatio: result.aspectRatio,
      hasGoodAspectRatio: result.hasGoodAspectRatio,
      reasoning: result.reasoning,
    }).onConflictDoNothing();

    return result;
  } catch (error) {
    console.error("[ImageAnalysis] Error analyzing image:", error);
    return null;
  }
}

async function fetchImageAsBase64(url: string): Promise<string> {
  const response = await fetch(url);
  const buffer = await response.arrayBuffer();
  return Buffer.from(buffer).toString("base64");
}

export async function analyzeAndSortImages(imageUrls: string[]): Promise<string[]> {
  if (!imageUrls || imageUrls.length === 0) return [];
  if (imageUrls.length === 1) return imageUrls;

  const analysisResults: Array<{ url: string; score: number }> = [];

  for (const url of imageUrls.slice(0, 10)) {
    const result = await analyzeImageWithAI(url);
    analysisResults.push({
      url,
      score: result?.score ?? 50,
    });
  }

  for (const url of imageUrls.slice(10)) {
    analysisResults.push({ url, score: 0 });
  }

  analysisResults.sort((a, b) => b.score - a.score);
  return analysisResults.map((r) => r.url);
}

export async function getBestPrimaryImage(imageUrls: string[]): Promise<string | null> {
  if (!imageUrls || imageUrls.length === 0) return null;

  const sorted = await analyzeAndSortImages(imageUrls);
  return sorted[0] || null;
}

export async function getAnalysisStats() {
  const [total] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(imageAnalysisCache);

  const [exteriorCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(imageAnalysisCache)
    .where(eq(imageAnalysisCache.isExteriorShot, true));

  const [highQuality] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(imageAnalysisCache)
    .where(sql`${imageAnalysisCache.score} >= 70`);

  return {
    totalAnalyzed: total?.count || 0,
    exteriorShots: exteriorCount?.count || 0,
    highQualityImages: highQuality?.count || 0,
  };
}
