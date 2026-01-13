import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { snowmobileTypes, vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeCounts = searchParams.get('includeCounts') === 'true';

    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'snowmobile'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );

    const typesWithCounts = await db
      .select({
        id: snowmobileTypes.id,
        standardName: snowmobileTypes.standardName,
        displayName: snowmobileTypes.displayName,
        category: snowmobileTypes.category,
        searchSlug: snowmobileTypes.searchSlug,
        sortOrder: snowmobileTypes.sortOrder,
        vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(snowmobileTypes)
      .leftJoin(vehicles, and(eq(vehicles.snowmobileTypeId, snowmobileTypes.id), activeVehicleCondition))
      .groupBy(snowmobileTypes.id, snowmobileTypes.standardName, snowmobileTypes.displayName, snowmobileTypes.category, snowmobileTypes.searchSlug, snowmobileTypes.sortOrder)
      .orderBy(snowmobileTypes.sortOrder, snowmobileTypes.displayName);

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
    console.error("Snowmobile types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch snowmobile types" }, { status: 500 });
  }
}
