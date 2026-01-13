import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";

const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const product = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!product.length) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const p = product[0];

    const prompt = `You are a helpful assistant that creates brief, positive customer experience summaries for products. Based on the product information below, write a 2-3 sentence summary highlighting typical positive customer experiences with this product. Focus on quality, reliability, ease of use, or satisfaction. Do not make specific claims about warranties or guarantees unless mentioned. Write in third person perspective about "customers" or "owners".

Product Name: ${p.name}
Brand: ${p.brand || "Unknown"}
Description: ${p.description || "N/A"}

Write only the summary, no intro text or labels.`;

    const response = await gemini.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const summary = response.text?.trim() || "";

    if (summary) {
      await db
        .update(products)
        .set({ customerExperienceSummary: summary })
        .where(eq(products.id, id));
    }

    return NextResponse.json({ success: true, summary });
  } catch (error) {
    console.error("Error generating summary:", error);
    return NextResponse.json(
      { error: "Failed to generate summary" },
      { status: 500 }
    );
  }
}
