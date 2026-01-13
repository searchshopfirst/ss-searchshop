import { NextResponse } from "next/server";
import { unregisterViewer } from "@/lib/websocket/viewer-tracker";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: vehicleId } = await params;
  const body = await request.json();
  const { sessionId } = body;

  const currentViewers = unregisterViewer(vehicleId, sessionId);

  return NextResponse.json({
    success: true,
    vehicleId,
    sessionId,
    currentViewers,
  });
}
