import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { collectionBoxes } from "@/lib/db/schema";
import { desc, sql, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const displayZone = searchParams.get("displayZone");

    let query = db
      .select()
      .from(collectionBoxes)
      .orderBy(collectionBoxes.sortOrder);

    const collections = await query;

    let filtered = collections;
    if (vertical) {
      filtered = collections.filter(c => c.vertical === vertical || !c.vertical);
    }
    if (displayZone) {
      filtered = filtered.filter(c => c.displayZone === displayZone);
    }

    const result = filtered.map(c => ({
      id: c.id,
      title: c.title,
      subtitle: c.subtitle,
      vertical: c.vertical,
      displayZone: c.displayZone,
      displayType: c.displayType,
      maxVehicles: c.maxVehicles,
      gridColumns: c.gridColumns,
      vehicleCount: c.manualVehicleIds?.length || 0,
      order: c.sortOrder,
      isActive: c.isActive,
      filterCriteria: c.filterCriteria,
      searchUrl: c.searchUrl,
    }));

    return NextResponse.json({ collections: result });
  } catch (error) {
    console.error("Collection boxes fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch collections" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const newCollection = await db
      .insert(collectionBoxes)
      .values({
        title: body.title,
        subtitle: body.subtitle || null,
        displayZone: body.displayZone || "root_home",
        vertical: body.vertical || null,
        displayType: body.displayType || "grid",
        maxVehicles: body.maxVehicles || 8,
        gridColumns: body.gridColumns || 4,
        filterCriteria: body.filterCriteria || null,
        searchUrl: body.searchUrl || null,
        manualVehicleIds: body.vehicleIds || null,
        sortOrder: body.order || 0,
        isActive: true,
      })
      .returning();

    return NextResponse.json({ collection: newCollection[0] }, { status: 201 });
  } catch (error) {
    console.error("Create collection error:", error);
    return NextResponse.json({ error: "Failed to create collection" }, { status: 500 });
  }
}
