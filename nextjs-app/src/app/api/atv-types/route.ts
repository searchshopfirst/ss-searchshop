import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { atvTypes, vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeCounts = searchParams.get('includeCounts') === 'true';

    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'atv'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );

    const typesWithCounts = await db
      .select({
        id: atvTypes.id,
        standardName: atvTypes.standardName,
        displayName: atvTypes.displayName,
        category: atvTypes.category,
        searchSlug: atvTypes.searchSlug,
        sortOrder: atvTypes.sortOrder,
        vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(atvTypes)
      .leftJoin(vehicles, and(eq(vehicles.atvTypeId, atvTypes.id), activeVehicleCondition))
      .groupBy(atvTypes.id, atvTypes.standardName, atvTypes.displayName, atvTypes.category, atvTypes.searchSlug, atvTypes.sortOrder)
      .orderBy(atvTypes.sortOrder, atvTypes.displayName);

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
    console.error("ATV types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch ATV types" }, { status: 500 });
  }
}
