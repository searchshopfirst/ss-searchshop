import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, lte, gt, isNotNull, sql, desc } from "drizzle-orm";
import { filterValidImages, sortImagesByPriority } from "@/lib/image-utils";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical") || "rv";
    const maxPrice = parseInt(searchParams.get("maxPrice") || "50000", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    const results = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        imageUrl: sql<string>`${vehicles.imageUrls}[1]`,
        imageUrls: vehicles.imageUrls,
        rawApiData: vehicles.rawApiData,
        location: vehicles.location,
        city: dealers.city,
        state: dealers.state,
        condition: vehicles.condition,
        vertical: vehicles.vertical,
        type: vehicles.type,
        dealerId: vehicles.dealerId,
        dealer: dealers.name,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(
        and(
          eq(vehicles.vertical, vertical),
          eq(vehicles.isActive, true),
          sql`(${vehicles.status} = 'In Stock' OR ${vehicles.status} IS NULL)`,
          sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
          isNotNull(vehicles.advertisedPrice),
          gt(vehicles.advertisedPrice, sql`0`),
          lte(vehicles.advertisedPrice, sql`${maxPrice}`)
        )
      )
      .orderBy(desc(vehicles.advertisedPrice))
      .limit(limit * 2);

    const filteredResults = results
      .map(vehicle => {
        // Use rawApiData.Images (original dealer order) when available
        const rawData = vehicle.rawApiData as Record<string, any> | null;
        const rawApiImages = rawData?.Images && Array.isArray(rawData.Images) 
          ? rawData.Images 
          : null;
        
        let validImages: string[];
        if (rawApiImages && rawApiImages.length > 0) {
          validImages = filterValidImages(rawApiImages);
        } else {
          validImages = vehicle.imageUrls ? sortImagesByPriority(filterValidImages(vehicle.imageUrls)) : [];
        }
        return {
          ...vehicle,
          rawApiData: undefined, // Don't send to client
          imageUrls: validImages,
          imageUrl: validImages.length > 0 ? validImages[0] : null,
          _validImageCount: validImages.length,
        };
      })
      .filter(vehicle => vehicle._validImageCount >= 2)
      .map(({ _validImageCount, ...vehicle }) => vehicle)
      .slice(0, limit);

    return NextResponse.json({ vehicles: filteredResults });
  } catch (error) {
    console.error("Error fetching deals under price:", error);
    return NextResponse.json({ vehicles: [] });
  }
}
