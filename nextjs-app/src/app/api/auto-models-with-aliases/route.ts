import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { autoModels, autoModelAliases, autoMakes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const models = await db
      .select({
        id: autoModels.id,
        standardName: autoModels.standardName,
        displayName: autoModels.displayName,
        searchSlug: autoModels.searchSlug,
        sortOrder: autoModels.sortOrder,
        createdAt: autoModels.createdAt,
        makeId: autoModels.autoMakeId,
        makeDisplayName: autoMakes.displayName,
      })
      .from(autoModels)
      .leftJoin(autoMakes, eq(autoModels.autoMakeId, autoMakes.id))
      .orderBy(autoMakes.displayName, autoModels.displayName);

    // Get aliases for each model
    const modelsWithAliases = await Promise.all(
      models.map(async (model) => {
        const aliases = await db
          .select()
          .from(autoModelAliases)
          .where(eq(autoModelAliases.autoModelId, model.id))
          .orderBy(autoModelAliases.aliasText);
        return { ...model, aliases };
      })
    );

    return NextResponse.json({ models: modelsWithAliases });
  } catch (error) {
    console.error("Get auto models with aliases error:", error);
    return NextResponse.json({ models: [] });
  }
}
