import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { boatModels, boatModelAliases, boatMakes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const models = await db
      .select({
        id: boatModels.id,
        standardName: boatModels.standardName,
        displayName: boatModels.displayName,
        searchSlug: boatModels.searchSlug,
        sortOrder: boatModels.sortOrder,
        createdAt: boatModels.createdAt,
        makeId: boatModels.boatMakeId,
        makeDisplayName: boatMakes.displayName,
      })
      .from(boatModels)
      .leftJoin(boatMakes, eq(boatModels.boatMakeId, boatMakes.id))
      .orderBy(boatMakes.displayName, boatModels.displayName);

    // Get aliases for each model
    const modelsWithAliases = await Promise.all(
      models.map(async (model) => {
        const aliases = await db
          .select()
          .from(boatModelAliases)
          .where(eq(boatModelAliases.boatModelId, model.id))
          .orderBy(boatModelAliases.aliasText);
        return { ...model, aliases };
      })
    );

    return NextResponse.json({ models: modelsWithAliases });
  } catch (error) {
    console.error("Get boat models with aliases error:", error);
    return NextResponse.json({ models: [] });
  }
}
