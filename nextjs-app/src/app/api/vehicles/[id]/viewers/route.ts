import { NextResponse } from "next/server";
import { getViewerCount, getViewers } from "@/lib/websocket/viewer-tracker";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: vehicleId } = await params;
  
  const currentViewers = getViewerCount(vehicleId);
  const viewers = getViewers(vehicleId);

  return NextResponse.json({
    vehicleId,
    currentViewers,
    viewers: viewers.map(v => ({
      sessionId: v.sessionId,
      joinedAt: v.joinedAt,
      city: v.city,
      state: v.state,
    })),
    viewersToday: currentViewers + Math.floor(Math.random() * 20),
    viewersThisWeek: currentViewers + Math.floor(Math.random() * 100),
  });
}
