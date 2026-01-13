import { NextResponse } from "next/server";
import { getViewerCount, registerViewer, unregisterViewer, heartbeat } from "@/lib/websocket/viewer-tracker";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const vehicleId = searchParams.get("vehicleId");

  if (!vehicleId) {
    return NextResponse.json({ error: "vehicleId required" }, { status: 400 });
  }

  const viewers = getViewerCount(vehicleId);

  return NextResponse.json({
    vehicleId,
    viewers,
    lastUpdated: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { vehicleId, action, sessionId } = body;

  if (!vehicleId || !action) {
    return NextResponse.json({ error: "vehicleId and action required" }, { status: 400 });
  }

  let viewers = 0;

  switch (action) {
    case "register":
      viewers = registerViewer(vehicleId, sessionId || `ws-${Date.now()}`);
      break;
    case "unregister":
      viewers = unregisterViewer(vehicleId, sessionId);
      break;
    case "heartbeat":
      heartbeat(vehicleId, sessionId);
      viewers = getViewerCount(vehicleId);
      break;
    default:
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    vehicleId,
    action,
    viewers,
    timestamp: new Date().toISOString(),
  });
}
