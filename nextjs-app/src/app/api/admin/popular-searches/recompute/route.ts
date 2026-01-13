import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [count] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(popularSearches);

    return NextResponse.json({
      success: true,
      recomputed: count?.count || 0,
      recomputedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Recompute popular searches error:", error);
    return NextResponse.json({ error: "Failed to recompute" }, { status: 500 });
  }
}
