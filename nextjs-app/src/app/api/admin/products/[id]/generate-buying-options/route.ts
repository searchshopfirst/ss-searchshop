import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products, productCategories } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

interface BuyingOption {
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
}

interface BuyingOptionsData {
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

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: productId } = await params;

    const [product] = await db
      .select({
        id: products.id,
        name: products.name,
        brand: products.brand,
        price: products.price,
        categoryName: productCategories.name,
      })
      .from(products)
      .leftJoin(productCategories, eq(products.categoryId, productCategories.id))
      .where(eq(products.id, productId))
      .limit(1);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const prompt = `You are a shopping assistant helping RV, boat, and vehicle owners find the best places to buy accessories and parts.

PRODUCT: "${product.name}"
${product.brand ? `BRAND: ${product.brand}` : ""}
${product.categoryName ? `CATEGORY: ${product.categoryName}` : ""}
${product.price ? `REFERENCE PRICE: $${product.price}` : ""}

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
    
    let buyingOptionsData: BuyingOptionsData;
    try {
      buyingOptionsData = JSON.parse(jsonStr) as BuyingOptionsData;
    } catch {
      console.error("[BUYING OPTIONS] Failed to parse JSON:", jsonStr);
      return NextResponse.json(
        { error: "Failed to parse buying options from AI" },
        { status: 500 }
      );
    }

    await db
      .update(products)
      .set({
        buyingOptions: buyingOptionsData,
        buyingOptionsGeneratedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId));

    return NextResponse.json({
      success: true,
      buyingOptions: buyingOptionsData,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[ADMIN] Generate buying options error:", error);
    return NextResponse.json(
      { error: "Failed to generate buying options" },
      { status: 500 }
    );
  }
}
