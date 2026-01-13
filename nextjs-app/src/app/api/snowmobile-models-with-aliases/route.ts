import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { snowmobileModels, snowmobileModelAliases, snowmobileMakes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const models = await db
      .select({
        id: snowmobileModels.id,
        standardName: snowmobileModels.standardName,
        displayName: snowmobileModels.displayName,
        searchSlug: snowmobileModels.searchSlug,
        sortOrder: snowmobileModels.sortOrder,
        createdAt: snowmobileModels.createdAt,
        makeId: snowmobileModels.snowmobileMakeId,
        makeDisplayName: snowmobileMakes.displayName,
      })
      .from(snowmobileModels)
      .leftJoin(snowmobileMakes, eq(snowmobileModels.snowmobileMakeId, snowmobileMakes.id))
      .orderBy(snowmobileMakes.displayName, snowmobileModels.displayName);

    // Get aliases for each model
    const modelsWithAliases = await Promise.all(
      models.map(async (model) => {
        const aliases = await db
          .select()
          .from(snowmobileModelAliases)
          .where(eq(snowmobileModelAliases.snowmobileModelId, model.id))
          .orderBy(snowmobileModelAliases.aliasText);
        return { ...model, aliases };
      })
    );

    return NextResponse.json({ models: modelsWithAliases });
  } catch (error) {
    console.error("Get snowmobile models with aliases error:", error);
    return NextResponse.json({ models: [] });
  }
}
