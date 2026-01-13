import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cycleTypes, vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeCounts = searchParams.get('includeCounts') === 'true';

    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'cycle'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );

    const typesWithCounts = await db
      .select({
        id: cycleTypes.id,
        standardName: cycleTypes.standardName,
        displayName: cycleTypes.displayName,
        category: cycleTypes.category,
        searchSlug: cycleTypes.searchSlug,
        sortOrder: cycleTypes.sortOrder,
        vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(cycleTypes)
      .leftJoin(vehicles, and(eq(vehicles.cycleTypeId, cycleTypes.id), activeVehicleCondition))
      .groupBy(cycleTypes.id, cycleTypes.standardName, cycleTypes.displayName, cycleTypes.category, cycleTypes.searchSlug, cycleTypes.sortOrder)
      .orderBy(cycleTypes.sortOrder, cycleTypes.displayName);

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
    console.error("Cycle types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch cycle types" }, { status: 500 });
  }
}
