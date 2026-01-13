import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { columnMappings, mappingDictionary, feedConfigs } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: feedId } = await params;
    const body = await request.json();
    const { mappings } = body;

    if (!mappings || !Array.isArray(mappings)) {
      return NextResponse.json({ error: "mappings array required" }, { status: 400 });
    }

    console.log(`[Bulk Mappings] Received ${mappings.length} mappings for feed ${feedId}`);
    if (mappings.length > 0) {
      console.log(`[Bulk Mappings] First mapping:`, JSON.stringify(mappings[0]).substring(0, 200));
    }

    // Get feed type for dictionary learning
    const [feed] = await db
      .select({ feedType: feedConfigs.feedType })
      .from(feedConfigs)
      .where(eq(feedConfigs.id, feedId))
      .limit(1);
    const feedType = feed?.feedType || "csv";

    // Upsert each mapping in the column_mappings table
    let updatedCount = 0;
    let insertedCount = 0;
    const dictionaryUpdates: { sourceColumn: string; targetField: string }[] = [];
    
    for (const mapping of mappings) {
      if (!mapping.sourceColumn) continue;
      
      if (mapping.id) {
        // Update by ID if provided
        await db
          .update(columnMappings)
          .set({
            targetField: mapping.targetField,
            transformationType: mapping.transformationType,
            transformationConfig: mapping.transformationConfig,
            isAutoSuggested: false,
          })
          .where(eq(columnMappings.id, mapping.id));
        updatedCount++;
      } else {
        // Check if mapping exists for this feed + sourceColumn
        const existing = await db
          .select({ id: columnMappings.id })
          .from(columnMappings)
          .where(
            and(
              eq(columnMappings.feedConfigId, feedId),
              eq(columnMappings.sourceColumn, mapping.sourceColumn)
            )
          )
          .limit(1);
        
        if (existing.length > 0) {
          // Update existing mapping
          await db
            .update(columnMappings)
            .set({
              targetField: mapping.targetField,
              transformationType: mapping.transformationType,
              transformationConfig: mapping.transformationConfig,
              isAutoSuggested: false,
              sampleValues: mapping.sampleValues || null,
            })
            .where(eq(columnMappings.id, existing[0].id));
          updatedCount++;
        } else {
          // Insert new mapping
          await db
            .insert(columnMappings)
            .values({
              feedConfigId: feedId,
              sourceColumn: mapping.sourceColumn,
              targetField: mapping.targetField || null,
              transformationType: mapping.transformationType || null,
              transformationConfig: mapping.transformationConfig || null,
              isAutoSuggested: mapping.isAutoSuggested || false,
              sampleValues: mapping.sampleValues || null,
            });
          insertedCount++;
        }
      }
      
      // Track for dictionary learning if mapping has a target
      if (mapping.targetField) {
        dictionaryUpdates.push({
          sourceColumn: mapping.sourceColumn,
          targetField: mapping.targetField,
        });
      }
    }

    // Learn mappings to global dictionary for future feeds
    for (const update of dictionaryUpdates) {
      await db
        .insert(mappingDictionary)
        .values({
          sourceFieldName: update.sourceColumn,
          targetField: update.targetField,
          feedType: feedType,
          usageCount: 1,
        })
        .onConflictDoUpdate({
          target: [mappingDictionary.sourceFieldName, mappingDictionary.targetField],
          set: {
            usageCount: sql`${mappingDictionary.usageCount} + 1`,
            lastUsedAt: sql`now()`,
          },
        });
    }

    console.log(`[Bulk Mappings] Complete: ${insertedCount} inserted, ${updatedCount} updated for feed ${feedId}`);
    
    return NextResponse.json({
      success: true,
      feedId,
      updated: updatedCount,
      inserted: insertedCount,
      learnedToDictionary: dictionaryUpdates.length,
    });
  } catch (error) {
    console.error("[Bulk Mappings] Error:", error);
    return NextResponse.json({ error: "Failed to update mappings" }, { status: 500 });
  }
}
