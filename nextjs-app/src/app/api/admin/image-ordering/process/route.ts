import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, asc } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { limit = 10 } = body;

    const pending = await db
      .select({ id: vehicles.id, imageUrls: vehicles.imageUrls })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) > 0`)
      .orderBy(asc(vehicles.createdAt))
      .limit(limit);

    return NextResponse.json({
      success: true,
      processed: pending.length,
      processedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Process queue error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
  }
}
