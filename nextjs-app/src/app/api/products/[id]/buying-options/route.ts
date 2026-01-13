import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export interface BuyingOption {
  retailer: string;
  price: string;
  priceValue: number;
  rating: number;
  reviewCount: number;
  shipping: string;
  availability: string;
  pros: string[];
  cons: string[];
  isRecommended: boolean;
  recommendationReason?: string;
  url?: string;
}

export interface BuyingOptionsResponse {
  options: BuyingOption[];
  bestValuePick?: string;
  bestOverallPick?: string;
  buyingTips: string[];
  priceRange: {
    low: number;
    high: number;
    average: number;
  };
}

function extractJsonFromResponse(text: string): string {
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
  
  return jsonStr;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await params;
    
    const productName = request.nextUrl.searchParams.get("name") || productId;
    const productBrand = request.nextUrl.searchParams.get("brand") || "";
    const productCategory = request.nextUrl.searchParams.get("category") || "";
    const currentPrice = request.nextUrl.searchParams.get("price") || "";

    const prompt = `You are a shopping assistant helping RV, boat, and vehicle owners find the best places to buy accessories and parts.

PRODUCT: "${productName}"
${productBrand ? `BRAND: ${productBrand}` : ""}
${productCategory ? `CATEGORY: ${productCategory}` : ""}
${currentPrice ? `REFERENCE PRICE: $${currentPrice}` : ""}

Generate a realistic list of 4-6 online retailers where someone could buy this product or similar alternatives. Include major retailers like Amazon, Camping World, eBay, manufacturer sites, and specialty RV/marine stores.

For each retailer, provide:
- Realistic pricing (vary by 5-20% from reference price)
- Customer ratings (4.0-4.9 range typically)
- Shipping info
- Stock availability
- 2-3 pros and cons
- Whether it's recommended and why

Also provide:
- Which is the best value pick
- Which is the best overall pick
- 3-4 buying tips specific to this product type
- Price range (low, high, average)

Return ONLY valid JSON in this exact format:
{
  "options": [
    {
      "retailer": "Amazon",
      "price": "$129.99",
      "priceValue": 129.99,
      "rating": 4.5,
      "reviewCount": 1247,
      "shipping": "Free 2-day with Prime",
      "availability": "In Stock",
      "pros": ["Fast shipping", "Easy returns"],
      "cons": ["Price varies frequently"],
      "isRecommended": true,
      "recommendationReason": "Best combination of price and convenience"
    }
  ],
  "bestValuePick": "Amazon",
  "bestOverallPick": "Camping World",
  "buyingTips": [
    "Check compatibility with your specific model",
    "Compare warranty coverage between retailers"
  ],
  "priceRange": {
    "low": 119.99,
    "high": 159.99,
    "average": 134.99
  }
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { temperature: 0.7, maxOutputTokens: 4096 }
    });

    const text = response.text || "";
    const jsonStr = extractJsonFromResponse(text);
    
    let parsed: BuyingOptionsResponse;
    try {
      parsed = JSON.parse(jsonStr) as BuyingOptionsResponse;
    } catch {
      console.error("[BUYING OPTIONS] Failed to parse JSON:", jsonStr);
      return NextResponse.json(
        { error: "Failed to parse buying options" },
        { status: 500 }
      );
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("[BUYING OPTIONS] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch buying options" },
      { status: 500 }
    );
  }
}
