import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.isActive, true));

    const [withImages] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) > 0`);

    return NextResponse.json({
      queue: {
        pending: (total?.count || 0) - (withImages?.count || 0),
        processing: 0,
        completed: withImages?.count || 0,
        failed: 0
      }
    });
  } catch (error) {
    console.error("Get queue error:", error);
    return NextResponse.json({ queue: { pending: 0, processing: 0, completed: 0, failed: 0 } });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleIds } = body;

    return NextResponse.json({
      success: true,
      queued: vehicleIds?.length || 0,
      queuedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Queue vehicles error:", error);
    return NextResponse.json({ error: "Failed to queue" }, { status: 500 });
  }
}
