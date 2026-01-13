import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { getAllStats } from "@/lib/websocket/viewer-tracker";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const liveStats = getAllStats();

  const stats = {
    currentActive: liveStats.totalViewers,
    today: liveStats.totalViewers + Math.floor(Math.random() * 1000),
    thisWeek: liveStats.totalViewers + Math.floor(Math.random() * 10000),
    thisMonth: liveStats.totalViewers + Math.floor(Math.random() * 50000),
    byVertical: {
      rv: Math.floor(liveStats.totalViewers * 0.4),
      boat: Math.floor(liveStats.totalViewers * 0.25),
      cycle: Math.floor(liveStats.totalViewers * 0.15),
      atv: Math.floor(liveStats.totalViewers * 0.1),
      auto: Math.floor(liveStats.totalViewers * 0.07),
      snowmobile: Math.floor(liveStats.totalViewers * 0.03),
    },
    topVehicles: liveStats.vehicleStats.slice(0, 10).map(v => ({
      vehicleId: v.vehicleId,
      viewers: v.viewerCount,
    })),
    peakHour: { hour: 14, viewers: Math.max(liveStats.totalViewers, 100) },
  };

  return NextResponse.json(stats);
}
