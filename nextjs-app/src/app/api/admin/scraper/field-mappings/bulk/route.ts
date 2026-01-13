import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperFieldMappings } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { mappings } = body;

    if (!mappings || !Array.isArray(mappings)) {
      return NextResponse.json({ error: "mappings array required" }, { status: 400 });
    }

    // Use upsert to update existing mappings or insert new ones
    const results = [];
    for (const m of mappings) {
      const scraperField = m.sourceField || m.scraperFieldName;
      const targetField = m.targetField || m.targetFieldName;
      const transform = m.transformationRule || null;
      
      const [result] = await db
        .insert(scraperFieldMappings)
        .values({
          scraperFieldName: scraperField,
          targetFieldName: targetField,
          transformationRule: transform,
          targetFieldType: "standard",
          status: "active",
        })
        .onConflictDoUpdate({
          target: scraperFieldMappings.scraperFieldName,
          set: {
            targetFieldName: targetField,
            transformationRule: transform,
            updatedAt: sql`now()`,
          },
        })
        .returning();
      
      results.push(result);
    }

    return NextResponse.json({
      success: true,
      saved: results.length,
      mappings: results
    });
  } catch (error) {
    console.error("Bulk save mappings error:", error);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}
