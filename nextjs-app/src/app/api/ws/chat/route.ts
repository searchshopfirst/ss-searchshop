import { NextResponse } from "next/server";
import { generateSupportResponse } from "@/lib/services/ai";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { message, sessionId, conversationHistory = [] } = body;

    if (!message) {
      return NextResponse.json({ error: "Message required" }, { status: 400 });
    }

    const newSessionId = sessionId || `chat-${Date.now()}`;

    const response = await generateSupportResponse(message, conversationHistory);

    return NextResponse.json({
      success: true,
      sessionId: newSessionId,
      response,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ 
      success: true,
      response: "I'm having trouble connecting right now. Please try again or contact support directly.",
      timestamp: new Date().toISOString(),
    });
  }
}
