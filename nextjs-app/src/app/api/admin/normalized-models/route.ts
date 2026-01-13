import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { eq, count } from "drizzle-orm";

import { db } from "@/lib/db";
import { 
  rvModels, rvModelAliases, rvMakes,
  boatModels, boatModelAliases, boatMakes,
  cycleModels, cycleModelAliases, cycleMakes,
  atvModels, atvModelAliases, atvMakes,
  snowmobileModels, snowmobileModelAliases, snowmobileMakes,
  autoModels, autoModelAliases, autoMakes
} from "@/lib/db/schema";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical") || "rv";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = (page - 1) * limit;

    let models: any[] = [];
    let totalCount = 0;

    if (vertical === "rv") {
      const countResult = await db.select({ count: count() }).from(rvModels);
      totalCount = countResult[0]?.count || 0;

      const rvModelsData = await db
        .select({
          id: rvModels.id,
          standardName: rvModels.standardName,
          displayName: rvModels.displayName,
          searchSlug: rvModels.searchSlug,
          sortOrder: rvModels.sortOrder,
          createdAt: rvModels.createdAt,
          makeId: rvModels.rvMakeId,
          makeDisplayName: rvMakes.displayName,
        })
        .from(rvModels)
        .leftJoin(rvMakes, eq(rvModels.rvMakeId, rvMakes.id))
        .orderBy(rvMakes.displayName, rvModels.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(rvModelAliases);

      models = rvModelsData.map(model => ({
        ...model,
        aliases: allAliases.filter(a => a.rvModelId === model.id)
      }));
    } else if (vertical === "boat") {
      const countResult = await db.select({ count: count() }).from(boatModels);
      totalCount = countResult[0]?.count || 0;

      const boatModelsData = await db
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
        .orderBy(boatMakes.displayName, boatModels.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(boatModelAliases);

      models = boatModelsData.map(model => ({
        ...model,
        aliases: allAliases.filter(a => a.boatModelId === model.id)
      }));
    } else if (vertical === "cycle") {
      const countResult = await db.select({ count: count() }).from(cycleModels);
      totalCount = countResult[0]?.count || 0;

      const cycleModelsData = await db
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
        .orderBy(cycleMakes.displayName, cycleModels.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(cycleModelAliases);

      models = cycleModelsData.map(model => ({
        ...model,
        aliases: allAliases.filter(a => a.cycleModelId === model.id)
      }));
    } else if (vertical === "atv") {
      const countResult = await db.select({ count: count() }).from(atvModels);
      totalCount = countResult[0]?.count || 0;

      const atvModelsData = await db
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
        .orderBy(atvMakes.displayName, atvModels.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(atvModelAliases);

      models = atvModelsData.map(model => ({
        ...model,
        aliases: allAliases.filter(a => a.atvModelId === model.id)
      }));
    } else if (vertical === "snowmobile") {
      const countResult = await db.select({ count: count() }).from(snowmobileModels);
      totalCount = countResult[0]?.count || 0;

      const snowmobileModelsData = await db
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
        .orderBy(snowmobileMakes.displayName, snowmobileModels.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(snowmobileModelAliases);

      models = snowmobileModelsData.map(model => ({
        ...model,
        aliases: allAliases.filter(a => a.snowmobileModelId === model.id)
      }));
    } else if (vertical === "auto") {
      const countResult = await db.select({ count: count() }).from(autoModels);
      totalCount = countResult[0]?.count || 0;

      const autoModelsData = await db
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
        .orderBy(autoMakes.displayName, autoModels.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(autoModelAliases);

      models = autoModelsData.map(model => ({
        ...model,
        aliases: allAliases.filter(a => a.autoModelId === model.id)
      }));
    }

    return NextResponse.json({ 
      models,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error("Normalized models error:", error);
    return NextResponse.json({ models: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } });
  }
}
