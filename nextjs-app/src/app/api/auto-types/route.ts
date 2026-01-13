import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { autoTypes, vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeCounts = searchParams.get('includeCounts') === 'true';

    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'auto'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );

    const typesWithCounts = await db
      .select({
        id: autoTypes.id,
        standardName: autoTypes.standardName,
        displayName: autoTypes.displayName,
        category: autoTypes.category,
        searchSlug: autoTypes.searchSlug,
        sortOrder: autoTypes.sortOrder,
        vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(autoTypes)
      .leftJoin(vehicles, and(eq(vehicles.autoTypeId, autoTypes.id), activeVehicleCondition))
      .groupBy(autoTypes.id, autoTypes.standardName, autoTypes.displayName, autoTypes.category, autoTypes.searchSlug, autoTypes.sortOrder)
      .orderBy(autoTypes.sortOrder, autoTypes.displayName);

    const types = typesWithCounts.map((type) => ({
      id: type.id,
      name: type.standardName,
      standardName: type.standardName,
      displayName: type.displayName,
      category: type.category,
      searchSlug: type.searchSlug,
      sortOrder: type.sortOrder,
      count: type.vehicleCount,
      vehicleCount: type.vehicleCount,
    }));

    return NextResponse.json({ types });
  } catch (error) {
    console.error("Auto types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch auto types" }, { status: 500 });
  }
}
