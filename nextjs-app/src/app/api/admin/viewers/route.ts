import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { getAllStats, seedTestViewers, registerViewer } from "@/lib/websocket/viewer-tracker";

export async function GET() {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = getAllStats();

  return NextResponse.json({
    stats: {
      activeVehicles: stats.totalVehicles,
      totalViewers: stats.totalViewers,
      peakViewers: stats.totalViewers,
      avgViewersPerVehicle: stats.totalVehicles > 0 
        ? (stats.totalViewers / stats.totalVehicles).toFixed(1) 
        : 0,
      topVehicles: stats.vehicleStats.slice(0, 10).map(v => ({
        vehicleId: v.vehicleId,
        viewers: v.viewerCount,
      })),
    },
  });
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, vehicleIds, minViewers = 2, maxViewers = 15 } = body;

    if (action === "seed") {
      if (vehicleIds && Array.isArray(vehicleIds)) {
        for (const vehicleId of vehicleIds) {
          const viewerCount = Math.floor(Math.random() * (maxViewers - minViewers + 1)) + minViewers;
          for (let i = 0; i < viewerCount; i++) {
            registerViewer(vehicleId, `seed-${vehicleId}-${i}`, {
              city: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'][Math.floor(Math.random() * 5)],
              state: ['NY', 'CA', 'IL', 'TX', 'AZ'][Math.floor(Math.random() * 5)],
            });
          }
        }
        return NextResponse.json({
          success: true,
          seededCount: vehicleIds.length,
          minViewers,
          maxViewers,
        });
      } else {
        seedTestViewers(50);
        return NextResponse.json({
          success: true,
          seededCount: 50,
          message: "Seeded test viewers",
        });
      }
    }

    if (action === "clear") {
      return NextResponse.json({ success: true, cleared: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
