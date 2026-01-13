import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { atvModels, atvModelAliases, atvMakes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const models = await db
      .select({
        id: atvModels.id,
        standardName: atvModels.standardName,
        displayName: atvModels.displayName,
        searchSlug: atvModels.searchSlug,
        sortOrder: atvModels.sortOrder,
        createdAt: atvModels.createdAt,
        makeId: atvModels.atvMakeId,
        makeDisplayName: atvMakes.displayName,
      })
      .from(atvModels)
      .leftJoin(atvMakes, eq(atvModels.atvMakeId, atvMakes.id))
      .orderBy(atvMakes.displayName, atvModels.displayName);

    // Get aliases for each model
    const modelsWithAliases = await Promise.all(
      models.map(async (model) => {
        const aliases = await db
          .select()
          .from(atvModelAliases)
          .where(eq(atvModelAliases.atvModelId, model.id))
          .orderBy(atvModelAliases.aliasText);
        return { ...model, aliases };
      })
    );

    return NextResponse.json({ models: modelsWithAliases });
  } catch (error) {
    console.error("Get ATV models with aliases error:", error);
    return NextResponse.json({ models: [] });
  }
}
