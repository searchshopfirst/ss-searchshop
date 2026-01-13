import { NextResponse } from "next/server";
import { registerViewer } from "@/lib/websocket/viewer-tracker";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: vehicleId } = await params;
  
  let body: any = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text);
    }
  } catch {
    // Empty body is acceptable
  }
  
  const { sessionId, userAgent, city, state } = body;

  const newSessionId = sessionId || `session-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  
  const currentViewers = registerViewer(vehicleId, newSessionId, {
    userAgent,
    city,
    state,
  });

  return NextResponse.json({
    success: true,
    vehicleId,
    sessionId: newSessionId,
    currentViewers,
    count: currentViewers,
  });
}
