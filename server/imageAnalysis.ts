import { GoogleGenAI, Type } from "@google/genai";
import fetch from "node-fetch";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

interface ImageQualityScore {
  score: number; // 0-100
  isExteriorShot: boolean;
  wheelsVisible: boolean;
  wheelsClearlyVisible: boolean; // Not obscured by shadows/reflections
  hasBottomShadow: boolean;
  hasHeavyTextOverlay: boolean;
  isBlurry: boolean;
  angle: string; // "side", "three-quarter", "front", "rear", "other"
  aspectRatio: string; // "landscape", "portrait", "square", "panoramic", "other"
  hasGoodAspectRatio: boolean; // Standard landscape ratio (not too wide/tall)
  reasoning: string;
}

export async function analyzeImageQuality(imageUrl: string): Promise<ImageQualityScore> {
  try {
    // Download image
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }

    const buffer = await response.buffer();
    const contentType = response.headers.get("content-type") || "image/jpeg";

    // Check basic technical requirements
    const fileSizeKB = buffer.length / 1024;
    if (fileSizeKB < 50) {
      return {
        score: 0,
        isExteriorShot: false,
        wheelsVisible: false,
        wheelsClearlyVisible: false,
        hasBottomShadow: false,
        hasHeavyTextOverlay: false,
        isBlurry: false,
        angle: "other",
        aspectRatio: "other",
        hasGoodAspectRatio: false,
        reasoning: "Image file size too small (likely placeholder or broken image)",
      };
    }

    // Analyze with Gemini Vision
    const base64Image = buffer.toString("base64");

    const analysisResponse = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [
          {
            text: `You are analyzing a vehicle photograph to determine its camera angle for a marketplace listing.

This could be ANY type of vehicle: car, truck, SUV, RV, motorhome, boat, motorcycle, ATV, snowmobile, etc.
Your job is simply to identify the CAMERA ANGLE - not judge the vehicle type.

CAMERA ANGLE DETECTION (most important):
Identify the camera angle precisely:
- FRONT THREE-QUARTER: Front corner view showing BOTH the front and one side (30-45 degree angle) - BEST for listings
- FRONT: Directly from the front (flat, no side visible) - acceptable but less preferred  
- SIDE: Directly from the side - acceptable
- REAR THREE-QUARTER: Rear corner view showing back and one side - less preferred
- REAR: Directly from the rear - less preferred
- OTHER: Interior shots, floor plans, technical drawings, spec sheets, graphics, unclear angles

Please evaluate:
1. Is this an EXTERIOR shot of a vehicle? (not interior, not floor plan, not technical drawing, not spec sheet)
2. What is the camera angle? (FRONT THREE-QUARTER, FRONT, SIDE, REAR THREE-QUARTER, REAR, or OTHER)
3. Are wheels/tires visible in the image?
4. What is the image's aspect ratio? (LANDSCAPE, PANORAMIC, PORTRAIT, SQUARE, OTHER)
5. Is the aspect ratio good for web display?
6. Are wheels clearly visible (not obscured by shadows)?
7. Does the image have heavy text overlays or watermarks?
8. Is the image blurry?

SCORING GUIDE (based on angle suitability for marketplace display):
- 85-100: FRONT THREE-QUARTER exterior shot, clear image, good aspect ratio
- 70-84: FRONT or good SIDE exterior shot, clear image
- 50-69: Acceptable angle but some issues (panoramic, minor blur, some obstruction)
- 20-49: Rear angles, heavily obscured, or poor quality exterior shots
- 0-19: Interior shots, floor plans, technical drawings, spec sheets, graphics, non-vehicle images

Return your analysis in JSON format.`
          },
          {
            inlineData: {
              mimeType: contentType,
              data: base64Image,
            }
          }
        ]
      }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            isExteriorShot: { type: Type.BOOLEAN },
            wheelsVisible: { type: Type.BOOLEAN },
            wheelsClearlyVisible: { 
              type: Type.BOOLEAN,
              description: "Wheels not obscured by bottom shadows, reflections, or dark effects"
            },
            hasBottomShadow: { 
              type: Type.BOOLEAN,
              description: "Image has shadow/reflection at bottom that obscures wheels"
            },
            hasHeavyTextOverlay: { type: Type.BOOLEAN },
            isBlurry: { type: Type.BOOLEAN },
            angle: { type: Type.STRING },
            aspectRatio: { 
              type: Type.STRING,
              description: "landscape, panoramic, portrait, square, or other"
            },
            hasGoodAspectRatio: { 
              type: Type.BOOLEAN,
              description: "Standard landscape ratio suitable for web display (not too wide/tall)"
            },
            reasoning: { type: Type.STRING },
          },
          required: [
            "score",
            "isExteriorShot",
            "wheelsVisible",
            "wheelsClearlyVisible",
            "hasBottomShadow",
            "hasHeavyTextOverlay",
            "isBlurry",
            "angle",
            "aspectRatio",
            "hasGoodAspectRatio",
            "reasoning"
          ]
        }
      }
    });

    const result = JSON.parse(analysisResponse.text || "{}") as ImageQualityScore;
    return result;

  } catch (error) {
    console.error("Error analyzing image:", error);
    // Return a default low score on error
    return {
      score: 0,
      isExteriorShot: false,
      wheelsVisible: false,
      wheelsClearlyVisible: false,
      hasBottomShadow: false,
      hasHeavyTextOverlay: false,
      isBlurry: false,
      angle: "other",
      aspectRatio: "other",
      hasGoodAspectRatio: false,
      reasoning: `Analysis failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function selectBestImage(imageUrls: string[]): Promise<{ imageUrl: string; score: number; analysis: ImageQualityScore } | null> {
  if (!imageUrls || imageUrls.length === 0) {
    return null;
  }

  console.log(`     🔍 Analyzing ${imageUrls.length} candidate images...`);

  const analyses: { imageUrl: string; score: number; analysis: ImageQualityScore }[] = [];

  for (let i = 0; i < imageUrls.length; i++) {
    const imageUrl = imageUrls[i];
    console.log(`     [${i + 1}/${imageUrls.length}] Analyzing image: ${imageUrl.substring(imageUrl.lastIndexOf('/') + 1, imageUrl.lastIndexOf('/') + 40)}...`);
    
    const analysis = await analyzeImageQuality(imageUrl);
    analyses.push({ imageUrl, score: analysis.score, analysis });

    // Log the result for this image
    const status = analysis.score >= 90 ? '🟢 PERFECT' : analysis.score >= 70 ? '🟡 GOOD' : analysis.score >= 50 ? '🟠 ACCEPTABLE' : '🔴 REJECTED';
    console.log(`        ${status} Score: ${analysis.score}/100 | Angle: ${analysis.angle} | Aspect: ${analysis.aspectRatio} | Wheels: ${analysis.wheelsClearlyVisible ? 'Clear' : 'Obscured'}`);
    if (analysis.score < 50) {
      console.log(`        Rejection reason: ${analysis.reasoning}`);
    }
    if (!analysis.hasGoodAspectRatio && analysis.score >= 50) {
      console.log(`        ⚠️  Warning: Unusual aspect ratio (${analysis.aspectRatio}) - may not display well`);
    }

    // If we found a perfect image (90+), use it immediately
    if (analysis.score >= 90) {
      console.log(`     ⚡ Stopping early - found perfect image with score ${analysis.score}`);
      return { imageUrl, score: analysis.score, analysis };
    }

    // Rate limiting - small delay between requests
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Sort by score and return the best one
  analyses.sort((a, b) => b.score - a.score);
  
  const best = analyses[0];
  if (best && best.score >= 50) {
    console.log(`     ✅ Selected best image: Score ${best.score}/100, Angle: ${best.analysis.angle}`);
    return best;
  }

  console.log(`     ❌ All ${imageUrls.length} images rejected (best score: ${best?.score || 0}/100)`);
  return null;
}
