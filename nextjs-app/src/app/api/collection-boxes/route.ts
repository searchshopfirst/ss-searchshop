import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { collectionBoxes, vehicles } from "@/lib/db/schema";
import { eq, and, inArray, asc, sql, or, isNull } from "drizzle-orm";
import { mediumCache } from "@/lib/api-cache";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const zone = searchParams.get('zone');
    const active = searchParams.get('active') === 'true';
    
    const cacheKey = `collection-boxes:${zone || 'all'}:${active}`;
    const cached = mediumCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('X-Cache', 'HIT');
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
      return response;
    }

    let boxes;
    
    if (zone) {
      if (active) {
        boxes = await db
          .select()
          .from(collectionBoxes)
          .where(and(
            eq(collectionBoxes.displayZone, zone),
            eq(collectionBoxes.isActive, true)
          ))
          .orderBy(asc(collectionBoxes.sortOrder));
      } else {
        boxes = await db
          .select()
          .from(collectionBoxes)
          .where(eq(collectionBoxes.displayZone, zone))
          .orderBy(asc(collectionBoxes.sortOrder));
      }

      const boxesWithVehicles = await Promise.all(
        boxes.map(async (box) => {
          const vehicleIds = (box.manualVehicleIds || []) as string[];
          
          let boxVehicles: any[] = [];
          if (vehicleIds.length > 0) {
            boxVehicles = await db
              .select()
              .from(vehicles)
              .where(and(
                inArray(vehicles.id, vehicleIds),
                eq(vehicles.isActive, true),
                or(eq(vehicles.status, "In Stock"), isNull(vehicles.status)),
                sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
                sql`${vehicles.imageUrls}[1] IS NOT NULL AND ${vehicles.imageUrls}[1] != ''`,
                or(
                  sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`,
                  sql`COALESCE(${vehicles.retailPrice}::numeric, 0) > 0`
                )
              ));
          }

          return {
            ...box,
            vehicles: boxVehicles
          };
        })
      );

      mediumCache.set(cacheKey, boxesWithVehicles);
      
      const response = NextResponse.json(boxesWithVehicles);
      response.headers.set('X-Cache', 'MISS');
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
      return response;
    }

    boxes = await db
      .select()
      .from(collectionBoxes)
      .orderBy(asc(collectionBoxes.sortOrder));

    mediumCache.set(cacheKey, boxes);
    
    const response = NextResponse.json(boxes);
    response.headers.set('X-Cache', 'MISS');
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
    return response;
  } catch (error) {
    console.error("Collection boxes error:", error);
    return NextResponse.json([]);
  }
}
