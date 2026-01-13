import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, vehicleQuestionTemplates, vehicleQuestionAnswers, dealers } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; questionKey: string }> }
) {
  try {
    const { id, questionKey } = await params;

    const existingAnswer = await db
      .select()
      .from(vehicleQuestionAnswers)
      .where(
        and(
          eq(vehicleQuestionAnswers.vehicleId, id),
          eq(vehicleQuestionAnswers.questionKey, questionKey)
        )
      )
      .limit(1);

    if (existingAnswer.length > 0) {
      const answer = existingAnswer[0];
      
      if (!answer.expiresAt || new Date(answer.expiresAt) > new Date()) {
        await db
          .update(vehicleQuestionAnswers)
          .set({ viewCount: sql`${vehicleQuestionAnswers.viewCount} + 1` })
          .where(eq(vehicleQuestionAnswers.id, answer.id));

        return NextResponse.json({
          vehicleId: id,
          questionKey,
          question: answer.question,
          answer: answer.answer,
          cached: true,
          viewCount: (answer.viewCount || 0) + 1,
        });
      }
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

    const templateResult = await db
      .select()
      .from(vehicleQuestionTemplates)
      .where(
        and(
          eq(vehicleQuestionTemplates.vertical, vertical),
          eq(vehicleQuestionTemplates.questionKey, questionKey),
          eq(vehicleQuestionTemplates.isActive, true)
        )
      )
      .limit(1);

    if (templateResult.length === 0) {
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404 }
      );
    }

    const template = templateResult[0];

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

Description: ${vehicle.description?.substring(0, 500) || 'No description available'}
Features: ${vehicle.features?.slice(0, 10).join(', ') || 'Not listed'}
`.trim();

    const prompt = `You are a helpful vehicle expert assistant. A customer is viewing a ${vehicle.year} ${vehicle.make} ${vehicle.model} listing and has clicked on a question to learn more.

${vehicleContext}

The customer wants to know: "${template.question}"

Please provide a helpful, informative answer based on the vehicle information above. Be concise but thorough (2-4 sentences). If specific data is not available, provide general guidance based on this type of vehicle. Always be helpful and encourage the customer to contact the dealer for specifics if needed.

Important guidelines:
- Be factual and use the available data
- If information is missing, say "Based on typical ${vehicle.type || vertical} specifications..." 
- Don't make up specific numbers if they're not provided
- End with a brief call-to-action when appropriate (e.g., "Contact the dealer for exact specifications")
- Keep the tone friendly and professional`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: { temperature: 0.3, maxOutputTokens: 512 }
      });
      const answer = response.text || "";

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      if (existingAnswer.length > 0) {
        await db
          .update(vehicleQuestionAnswers)
          .set({
            answer,
            viewCount: sql`${vehicleQuestionAnswers.viewCount} + 1`,
            expiresAt,
          })
          .where(eq(vehicleQuestionAnswers.id, existingAnswer[0].id));
      } else {
        await db.insert(vehicleQuestionAnswers).values({
          vehicleId: id,
          questionKey,
          question: template.question,
          answer,
          expiresAt,
        });
      }

      return NextResponse.json({
        vehicleId: id,
        questionKey,
        question: template.question,
        answer,
        cached: false,
        viewCount: 1,
      });
    } catch (aiError) {
      console.error("AI generation error:", aiError);
      
      const fallbackAnswer = `For specific details about the ${template.question.toLowerCase().replace('?', '')} on this ${vehicle.year} ${vehicle.make} ${vehicle.model}, please contact the dealer directly. They can provide accurate specifications and answer any questions you may have about this vehicle.`;

      return NextResponse.json({
        vehicleId: id,
        questionKey,
        question: template.question,
        answer: fallbackAnswer,
        cached: false,
        fallback: true,
      });
    }
  } catch (error) {
    console.error("Get vehicle question answer error:", error);
    return NextResponse.json(
      { error: "Failed to get answer" },
      { status: 500 }
    );
  }
}
