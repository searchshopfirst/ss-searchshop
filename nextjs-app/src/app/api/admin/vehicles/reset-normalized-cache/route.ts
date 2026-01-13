import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles);

    return NextResponse.json({
      success: true,
      cleared: result?.count || 0,
      clearedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Reset cache error:", error);
    return NextResponse.json({ error: "Failed to reset cache" }, { status: 500 });
  }
}
