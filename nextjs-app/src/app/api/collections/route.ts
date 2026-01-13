import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { collectionBoxes, vehicles, dealers } from "@/lib/db/schema";
import { eq, and, desc, sql, inArray } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const displayZone = searchParams.get("zone") || "root_home";
    const vertical = searchParams.get("vertical");

    const collections = await db
      .select()
      .from(collectionBoxes)
      .where(and(
        eq(collectionBoxes.isActive, true),
        eq(collectionBoxes.displayZone, displayZone)
      ))
      .orderBy(collectionBoxes.sortOrder);

    const results = await Promise.all(
      collections.map(async (c) => {
        let vehicleList: any[] = [];

        if (c.manualVehicleIds && c.manualVehicleIds.length > 0) {
          vehicleList = await db
            .select({
              id: vehicles.id,
              title: vehicles.title,
              price: vehicles.advertisedPrice,
              year: vehicles.year,
              make: vehicles.make,
              model: vehicles.model,
              vertical: vehicles.vertical,
              imageUrls: vehicles.imageUrls,
              dealerName: dealers.name,
              dealerCity: dealers.city,
              dealerState: dealers.state,
            })
            .from(vehicles)
            .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
            .where(and(
              eq(vehicles.isActive, true),
              inArray(vehicles.id, c.manualVehicleIds)
            ))
            .limit(c.maxVehicles);
        } else {
          vehicleList = await db
            .select({
              id: vehicles.id,
              title: vehicles.title,
              price: vehicles.advertisedPrice,
              year: vehicles.year,
              make: vehicles.make,
              model: vehicles.model,
              vertical: vehicles.vertical,
              imageUrls: vehicles.imageUrls,
              dealerName: dealers.name,
              dealerCity: dealers.city,
              dealerState: dealers.state,
            })
            .from(vehicles)
            .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
            .where(and(
              eq(vehicles.isActive, true),
              eq(vehicles.status, 'In Stock'),
              sql`${vehicles.imageUrls} IS NOT NULL AND array_length(${vehicles.imageUrls}, 1) >= 2`,
              c.vertical ? sql`LOWER(${vehicles.vertical}) = LOWER(${c.vertical})` : sql`true`
            ))
            .orderBy(desc(vehicles.createdAt))
            .limit(c.maxVehicles);
        }

        return {
          id: c.id,
          title: c.title,
          subtitle: c.subtitle,
          displayType: c.displayType,
          gridColumns: c.gridColumns,
          vehicles: vehicleList.map(v => ({
            ...v,
            image: v.imageUrls?.[0] || null,
          })),
        };
      })
    );

    return NextResponse.json({ collections: results });
  } catch (error) {
    console.error("Collections fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch collections" }, { status: 500 });
  }
}
