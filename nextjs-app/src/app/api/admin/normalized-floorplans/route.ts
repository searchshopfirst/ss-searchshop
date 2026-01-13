import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { eq, count } from "drizzle-orm";

import { db } from "@/lib/db";
import { 
  rvFloorplans, rvFloorplanAliases, rvModels, rvMakes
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

    let floorplans: any[] = [];
    let totalCount = 0;

    if (vertical === "rv") {
      const countResult = await db.select({ count: count() }).from(rvFloorplans);
      totalCount = countResult[0]?.count || 0;

      const rvFloorplansData = await db
        .select({
          id: rvFloorplans.id,
          standardName: rvFloorplans.standardName,
          displayName: rvFloorplans.displayName,
          searchSlug: rvFloorplans.searchSlug,
          sortOrder: rvFloorplans.sortOrder,
          createdAt: rvFloorplans.createdAt,
          rvModelId: rvFloorplans.rvModelId,
          modelDisplayName: rvModels.displayName,
          rvMakeId: rvModels.rvMakeId,
        })
        .from(rvFloorplans)
        .leftJoin(rvModels, eq(rvFloorplans.rvModelId, rvModels.id))
        .orderBy(rvFloorplans.sortOrder, rvFloorplans.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(rvFloorplanAliases);
      
      const makeIds = [...new Set(rvFloorplansData.map(f => f.rvMakeId).filter(Boolean))];
      const makesData = makeIds.length > 0 
        ? await db.select({ id: rvMakes.id, displayName: rvMakes.displayName }).from(rvMakes)
        : [];
      const makesMap = new Map(makesData.map(m => [m.id, m.displayName]));

      floorplans = rvFloorplansData.map(floorplan => ({
        id: floorplan.id,
        standardName: floorplan.standardName,
        displayName: floorplan.displayName,
        searchSlug: floorplan.searchSlug,
        sortOrder: floorplan.sortOrder,
        createdAt: floorplan.createdAt,
        modelDisplayName: floorplan.modelDisplayName || 'N/A',
        makeDisplayName: floorplan.rvMakeId ? (makesMap.get(floorplan.rvMakeId) || 'N/A') : 'N/A',
        aliases: allAliases.filter(a => a.rvFloorplanId === floorplan.id)
      }));
    }

    return NextResponse.json({ 
      floorplans,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error("Normalized floorplans error:", error);
    return NextResponse.json({ floorplans: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } });
  }
}
