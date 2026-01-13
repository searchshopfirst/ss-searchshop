import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical } = body;

    let vehicleCount = 0;
    if (vertical) {
      const [count] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(eq(vehicles.vertical, vertical));
      vehicleCount = count?.count || 0;
    } else {
      const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
      vehicleCount = count?.count || 0;
    }

    const [dealerCount] = await db.select({ count: sql<number>`count(*)::int` }).from(dealers);

    return NextResponse.json({
      success: true,
      vertical: vertical || "all",
      sitemapsGenerated: {
        vehicles: Math.ceil(vehicleCount / 1000),
        dealers: Math.ceil((dealerCount?.count || 0) / 1000),
        manufacturers: 1,
        pages: 1
      },
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Regenerate sitemaps error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
