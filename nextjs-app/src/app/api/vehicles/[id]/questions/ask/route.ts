import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { question } = body;

    if (!question || typeof question !== 'string' || question.trim().length < 5) {
      return NextResponse.json(
        { error: "Please provide a valid question (at least 5 characters)" },
        { status: 400 }
      );
    }

    if (question.length > 500) {
      return NextResponse.json(
        { error: "Question is too long (max 500 characters)" },
        { status: 400 }
      );
    }

    const vehicleResult = await db
      .select({
        vehicle: vehicles,
        dealerName: dealers.name,
        dealerCity: dealers.city,
        dealerState: dealers.state,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(vehicles.id, id))
      .limit(1);

    if (vehicleResult.length === 0) {
      return NextResponse.json(
        { error: "Vehicle not found" },
        { status: 404 }
      );
    }

    const { vehicle, dealerName, dealerCity, dealerState } = vehicleResult[0];
    const vertical = vehicle.vertical?.toLowerCase() || 'rv';

    const vehicleContext = `
Vehicle Information:
- Year: ${vehicle.year || 'Not specified'}
- Make: ${vehicle.make || 'Not specified'}
- Model: ${vehicle.model || 'Not specified'}
- Type: ${vehicle.type || 'Not specified'}
- Condition: ${vehicle.condition || 'Not specified'}
- Price: ${vehicle.advertisedPrice ? `$${Number(vehicle.advertisedPrice).toLocaleString()}` : 'Contact dealer'}
- Mileage: ${vehicle.mileage ? `${vehicle.mileage.toLocaleString()} miles` : 'Not specified'}
- Sleeps: ${vehicle.sleeps || 'Not specified'}
- Dry Weight: ${vehicle.dryWeight ? `${vehicle.dryWeight} lbs` : 'Not specified'}
- Hitch Weight: ${vehicle.hitchWeight ? `${vehicle.hitchWeight} lbs` : 'Not specified'}
- Fresh Water Capacity: ${vehicle.freshWaterCapacity ? `${vehicle.freshWaterCapacity} gallons` : 'Not specified'}
- Fuel Capacity: ${vehicle.fuelCapacity ? `${vehicle.fuelCapacity} gallons` : 'Not specified'}
- Horsepower: ${vehicle.horsepower || 'Not specified'}
- Engine: ${vehicle.engine || 'Not specified'}
- Transmission: ${vehicle.transmission || 'Not specified'}
- Exterior Color: ${vehicle.exteriorColor || 'Not specified'}
- Interior Color: ${vehicle.interiorColor || 'Not specified'}
- Number of Slides: ${vehicle.numSlides !== null ? vehicle.numSlides : 'Not specified'}
- Length: ${vehicle.length ? `${vehicle.length} ft` : 'Not specified'}
- VIN: ${vehicle.vin || 'Not provided'}
- Stock Number: ${vehicle.stockNumber || 'Not provided'}
- Dealer: ${dealerName || 'Private Seller'}${dealerCity && dealerState ? ` (${dealerCity}, ${dealerState})` : ''}

Description: ${vehicle.description?.substring(0, 1000) || 'No description available'}
Features: ${vehicle.features?.slice(0, 15).join(', ') || 'Not listed'}
`.trim();

    const prompt = `You are a knowledgeable vehicle expert assistant with extensive expertise in the ${vertical.toUpperCase()} industry. A customer is viewing a ${vehicle.year} ${vehicle.make} ${vehicle.model} listing and has asked a question.

${vehicleContext}

The customer asks: "${question.trim()}"

Please provide a helpful, detailed, and informative answer. You have TWO types of knowledge to draw from:

1. **Listing-specific data**: Use the vehicle information above for specs about THIS specific unit (price, mileage, features, dealer info, etc.)

2. **General industry knowledge**: For questions about the manufacturer, model history, production years, common features, reliability, comparisons, towing capabilities, maintenance tips, etc. - use your general knowledge about ${vehicle.make} and the ${vertical} industry.

Guidelines:
- Provide thorough, expert-level answers (3-6 sentences when appropriate)
- For historical/general questions, share what you know about ${vehicle.make} ${vehicle.model} - production history, model evolution, industry reputation, etc.
- For specification questions, use the listing data when available, or provide typical specs for this model/type
- Be confident and informative - you are an industry expert
- Keep the tone helpful and professional
- Only suggest contacting the dealer for unit-specific details they would need to verify in person
- If the question is unrelated to vehicles or inappropriate, politely redirect to vehicle-related topics`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: { temperature: 0.5, maxOutputTokens: 1024 }
      });
      
      const answer = response.text || "";

      return NextResponse.json({
        vehicleId: id,
        question: question.trim(),
        answer,
        cached: false,
      });
    } catch (aiError) {
      console.error("AI generation error:", aiError);
      
      const fallbackAnswer = `For specific details about this ${vehicle.year} ${vehicle.make} ${vehicle.model}, please contact the dealer directly. They can provide accurate specifications and answer any questions you may have about this vehicle.`;

      return NextResponse.json({
        vehicleId: id,
        question: question.trim(),
        answer: fallbackAnswer,
        fallback: true,
      });
    }
  } catch (error) {
    console.error("Custom question error:", error);
    return NextResponse.json(
      { error: "Failed to process question" },
      { status: 500 }
    );
  }
}
