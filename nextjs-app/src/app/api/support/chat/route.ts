import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { message, conversationId } = body;

    if (!message) {
      return NextResponse.json({ error: "Message required" }, { status: 400 });
    }

    const [stats] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    const responses: Record<string, string> = {
      default: `I'm here to help you find the perfect vehicle from our ${stats?.count || 0} listings! You can search by type, price range, or location.`,
      price: "Our prices vary depending on the vehicle type and condition. You can filter by price range in the search. What's your budget?",
      rv: "We have a great selection of RVs including Class A motorhomes, travel trailers, and fifth wheels. What type interests you?",
      boat: "Our boat inventory includes pontoons, fishing boats, and luxury cruisers. What kind of boating do you enjoy?",
    };

    const lowerMessage = message.toLowerCase();
    let response = responses.default;
    if (lowerMessage.includes("price") || lowerMessage.includes("cost")) response = responses.price;
    if (lowerMessage.includes("rv") || lowerMessage.includes("motorhome")) response = responses.rv;
    if (lowerMessage.includes("boat")) response = responses.boat;

    return NextResponse.json({
      conversationId: conversationId || Date.now().toString(),
      response,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Support chat error:", error);
    return NextResponse.json({ error: "Chat unavailable" }, { status: 500 });
  }
}
