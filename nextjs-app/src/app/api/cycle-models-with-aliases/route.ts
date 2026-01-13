import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cycleModels, cycleModelAliases, cycleMakes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const models = await db
      .select({
        id: cycleModels.id,
        standardName: cycleModels.standardName,
        displayName: cycleModels.displayName,
        searchSlug: cycleModels.searchSlug,
        sortOrder: cycleModels.sortOrder,
        createdAt: cycleModels.createdAt,
        makeId: cycleModels.cycleMakeId,
        makeDisplayName: cycleMakes.displayName,
      })
      .from(cycleModels)
      .leftJoin(cycleMakes, eq(cycleModels.cycleMakeId, cycleMakes.id))
      .orderBy(cycleMakes.displayName, cycleModels.displayName);

    // Get aliases for each model
    const modelsWithAliases = await Promise.all(
      models.map(async (model) => {
        const aliases = await db
          .select()
          .from(cycleModelAliases)
          .where(eq(cycleModelAliases.cycleModelId, model.id))
          .orderBy(cycleModelAliases.aliasText);
        return { ...model, aliases };
      })
    );

    return NextResponse.json({ models: modelsWithAliases });
  } catch (error) {
    console.error("Get cycle models with aliases error:", error);
    return NextResponse.json({ models: [] });
  }
}
