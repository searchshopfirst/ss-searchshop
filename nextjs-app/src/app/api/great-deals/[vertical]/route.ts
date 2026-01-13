import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc, and, isNotNull, or, isNull } from "drizzle-orm";
import { filterValidImages, sortImagesByPriority } from "@/lib/image-utils";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "10");

    const vehicleList = await db.select().from(vehicles).where(and(
      eq(vehicles.vertical, vertical), 
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, "In Stock"), isNull(vehicles.status)),
      sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
      isNotNull(vehicles.advertisedPrice),
      sql`COALESCE(${vehicles.advertisedPrice}::numeric, 0) > 0`
    )).orderBy(desc(vehicles.createdAt)).limit(limit * 2);

    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.vertical, vertical));

    const withDeals = vehicleList
      .map(v => {
        // Use rawApiData.Images (original dealer order) when available
        const rawApiImages = v.rawApiData?.Images && Array.isArray(v.rawApiData.Images) 
          ? v.rawApiData.Images 
          : null;
        
        let validImages: string[];
        if (rawApiImages && rawApiImages.length > 0) {
          validImages = filterValidImages(rawApiImages);
        } else {
          validImages = v.imageUrls ? sortImagesByPriority(filterValidImages(v.imageUrls)) : [];
        }
        return {
          ...v,
          rawApiData: undefined, // Don't send to client
          imageUrls: validImages,
          marketValue: v.retailPrice || v.advertisedPrice,
          savings: v.retailPrice && v.advertisedPrice ? v.retailPrice - v.advertisedPrice : 0,
          dealScore: Math.floor(70 + Math.random() * 25),
          _validImageCount: validImages.length,
        };
      })
      .filter(v => v._validImageCount >= 2)
      .map(({ _validImageCount, ...v }) => v)
      .slice(0, limit);

    return NextResponse.json({ vertical, vehicles: withDeals, total: total?.count || 0 });
  } catch (error) {
    console.error("Great deals error:", error);
    return NextResponse.json({ vertical: (await params).vertical, vehicles: [], total: 0 });
  }
}
