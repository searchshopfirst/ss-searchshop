import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rvTypes, vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeCounts = searchParams.get('includeCounts') === 'true';

    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'rv'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );

    const typesWithCounts = await db
      .select({
        id: rvTypes.id,
        standardName: rvTypes.standardName,
        displayName: rvTypes.displayName,
        category: rvTypes.category,
        searchSlug: rvTypes.searchSlug,
        sortOrder: rvTypes.sortOrder,
        vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(rvTypes)
      .leftJoin(vehicles, and(eq(vehicles.rvTypeId, rvTypes.id), activeVehicleCondition))
      .groupBy(rvTypes.id, rvTypes.standardName, rvTypes.displayName, rvTypes.category, rvTypes.searchSlug, rvTypes.sortOrder)
      .orderBy(rvTypes.sortOrder, rvTypes.displayName);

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
    console.error("RV types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch RV types" }, { status: 500 });
  }
}
