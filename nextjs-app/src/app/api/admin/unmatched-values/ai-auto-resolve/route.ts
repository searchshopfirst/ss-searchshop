import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { unmatchedValues } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, entityType, limit = 10 } = body;

    const conditions = [eq(unmatchedValues.resolved, false)];
    if (vertical) {
      conditions.push(eq(unmatchedValues.vertical, vertical));
    }
    if (entityType) {
      conditions.push(eq(unmatchedValues.entityType, entityType));
    }

    const pendingValues = await db
      .select()
      .from(unmatchedValues)
      .where(and(...conditions))
      .limit(limit);

    const results: { id: string; rawValue: string; suggestedValue: string }[] = [];

    for (const value of pendingValues) {
      const suggestion = value.rawValue
        .toLowerCase()
        .split(/[\s_-]+/)
        .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

      results.push({
        id: value.id,
        rawValue: value.rawValue,
        suggestedValue: suggestion,
      });
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
    });
  } catch (error) {
    console.error("AI auto-resolve error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
  }
}
