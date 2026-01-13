import { NextResponse } from "next/server";
import { heartbeat, getViewerCount } from "@/lib/websocket/viewer-tracker";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: vehicleId } = await params;
  const body = await request.json();
  const { sessionId } = body;

  const success = heartbeat(vehicleId, sessionId);
  const currentViewers = getViewerCount(vehicleId);

  return NextResponse.json({
    success,
    vehicleId,
    sessionId,
    currentViewers,
    count: currentViewers,
    timestamp: new Date().toISOString(),
  });
}
