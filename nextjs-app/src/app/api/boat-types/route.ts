import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { boatTypes, vehicles } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeCounts = searchParams.get('includeCounts') === 'true';

    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'boat'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );

    const typesWithCounts = await db
      .select({
        id: boatTypes.id,
        standardName: boatTypes.standardName,
        displayName: boatTypes.displayName,
        category: boatTypes.category,
        searchSlug: boatTypes.searchSlug,
        sortOrder: boatTypes.sortOrder,
        vehicleCount: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(boatTypes)
      .leftJoin(vehicles, and(eq(vehicles.boatTypeId, boatTypes.id), activeVehicleCondition))
      .groupBy(boatTypes.id, boatTypes.standardName, boatTypes.displayName, boatTypes.category, boatTypes.searchSlug, boatTypes.sortOrder)
      .orderBy(boatTypes.sortOrder, boatTypes.displayName);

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
    console.error("Boat types fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch boat types" }, { status: 500 });
  }
}
