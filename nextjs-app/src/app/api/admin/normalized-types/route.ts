import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { count } from "drizzle-orm";

import { db } from "@/lib/db";
import { 
  rvTypes, rvTypeAliases,
  boatTypes, boatTypeAliases,
  cycleTypes, cycleTypeAliases,
  atvTypes, atvTypeAliases,
  snowmobileTypes, snowmobileTypeAliases,
  autoTypes, autoTypeAliases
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

    let types: any[] = [];
    let totalCount = 0;

    if (vertical === "rv") {
      const countResult = await db.select({ count: count() }).from(rvTypes);
      totalCount = countResult[0]?.count || 0;

      const rvTypesData = await db
        .select({
          id: rvTypes.id,
          standardName: rvTypes.standardName,
          displayName: rvTypes.displayName,
          category: rvTypes.category,
          searchSlug: rvTypes.searchSlug,
          sortOrder: rvTypes.sortOrder,
          createdAt: rvTypes.createdAt,
        })
        .from(rvTypes)
        .orderBy(rvTypes.sortOrder, rvTypes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(rvTypeAliases);

      types = rvTypesData.map(type => ({
        ...type,
        aliases: allAliases.filter(a => a.rvTypeId === type.id)
      }));
    } else if (vertical === "boat") {
      const countResult = await db.select({ count: count() }).from(boatTypes);
      totalCount = countResult[0]?.count || 0;

      const boatTypesData = await db
        .select({
          id: boatTypes.id,
          standardName: boatTypes.standardName,
          displayName: boatTypes.displayName,
          category: boatTypes.category,
          searchSlug: boatTypes.searchSlug,
          sortOrder: boatTypes.sortOrder,
          createdAt: boatTypes.createdAt,
        })
        .from(boatTypes)
        .orderBy(boatTypes.sortOrder, boatTypes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(boatTypeAliases);

      types = boatTypesData.map(type => ({
        ...type,
        aliases: allAliases.filter(a => a.boatTypeId === type.id)
      }));
    } else if (vertical === "cycle") {
      const countResult = await db.select({ count: count() }).from(cycleTypes);
      totalCount = countResult[0]?.count || 0;

      const cycleTypesData = await db
        .select({
          id: cycleTypes.id,
          standardName: cycleTypes.standardName,
          displayName: cycleTypes.displayName,
          category: cycleTypes.category,
          searchSlug: cycleTypes.searchSlug,
          sortOrder: cycleTypes.sortOrder,
          createdAt: cycleTypes.createdAt,
        })
        .from(cycleTypes)
        .orderBy(cycleTypes.sortOrder, cycleTypes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(cycleTypeAliases);

      types = cycleTypesData.map(type => ({
        ...type,
        aliases: allAliases.filter(a => a.cycleTypeId === type.id)
      }));
    } else if (vertical === "atv") {
      const countResult = await db.select({ count: count() }).from(atvTypes);
      totalCount = countResult[0]?.count || 0;

      const atvTypesData = await db
        .select({
          id: atvTypes.id,
          standardName: atvTypes.standardName,
          displayName: atvTypes.displayName,
          category: atvTypes.category,
          searchSlug: atvTypes.searchSlug,
          sortOrder: atvTypes.sortOrder,
          createdAt: atvTypes.createdAt,
        })
        .from(atvTypes)
        .orderBy(atvTypes.sortOrder, atvTypes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(atvTypeAliases);

      types = atvTypesData.map(type => ({
        ...type,
        aliases: allAliases.filter(a => a.atvTypeId === type.id)
      }));
    } else if (vertical === "snowmobile") {
      const countResult = await db.select({ count: count() }).from(snowmobileTypes);
      totalCount = countResult[0]?.count || 0;

      const snowmobileTypesData = await db
        .select({
          id: snowmobileTypes.id,
          standardName: snowmobileTypes.standardName,
          displayName: snowmobileTypes.displayName,
          category: snowmobileTypes.category,
          searchSlug: snowmobileTypes.searchSlug,
          sortOrder: snowmobileTypes.sortOrder,
          createdAt: snowmobileTypes.createdAt,
        })
        .from(snowmobileTypes)
        .orderBy(snowmobileTypes.sortOrder, snowmobileTypes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(snowmobileTypeAliases);

      types = snowmobileTypesData.map(type => ({
        ...type,
        aliases: allAliases.filter(a => a.snowmobileTypeId === type.id)
      }));
    } else if (vertical === "auto") {
      const countResult = await db.select({ count: count() }).from(autoTypes);
      totalCount = countResult[0]?.count || 0;

      const autoTypesData = await db
        .select({
          id: autoTypes.id,
          standardName: autoTypes.standardName,
          displayName: autoTypes.displayName,
          category: autoTypes.category,
          searchSlug: autoTypes.searchSlug,
          sortOrder: autoTypes.sortOrder,
          createdAt: autoTypes.createdAt,
        })
        .from(autoTypes)
        .orderBy(autoTypes.sortOrder, autoTypes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(autoTypeAliases);

      types = autoTypesData.map(type => ({
        ...type,
        aliases: allAliases.filter(a => a.autoTypeId === type.id)
      }));
    }

    return NextResponse.json({ 
      types,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error("Normalized types error:", error);
    return NextResponse.json({ types: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } });
  }
}
