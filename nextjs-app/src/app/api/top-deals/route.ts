import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, isNotNull, gt, sql, desc, or, isNull } from "drizzle-orm";
import { filterValidImages, sortImagesByPriority } from "@/lib/image-utils";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const vertical = searchParams.get("vertical") || "rv";
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50);

    const topDeals = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        mileage: vehicles.mileage,
        imageUrls: vehicles.imageUrls,
        rawApiData: vehicles.rawApiData,
        location: vehicles.location,
        condition: vehicles.condition,
        vertical: vehicles.vertical,
        type: vehicles.type,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        discountAmount: sql<number>`(${vehicles.retailPrice} - ${vehicles.advertisedPrice})`.as("discount_amount"),
        discountPercentage: sql<number>`ROUND(((${vehicles.retailPrice} - ${vehicles.advertisedPrice}) / ${vehicles.retailPrice}) * 100, 0)`.as("discount_percentage"),
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(
        and(
          eq(vehicles.vertical, vertical),
          eq(vehicles.isActive, true),
          or(eq(vehicles.status, "In Stock"), isNull(vehicles.status)),
          sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
          isNotNull(vehicles.retailPrice),
          isNotNull(vehicles.advertisedPrice),
          gt(vehicles.retailPrice, sql`0`),
          gt(vehicles.advertisedPrice, sql`0`),
          gt(vehicles.retailPrice, vehicles.advertisedPrice),
          sql`((${vehicles.retailPrice} - ${vehicles.advertisedPrice}) / ${vehicles.retailPrice}) * 100 <= 50`
        )
      )
      .orderBy(desc(sql`((${vehicles.retailPrice} - ${vehicles.advertisedPrice}) / ${vehicles.retailPrice})`))
      .limit(limit);

    const formattedDeals = topDeals
      .map((deal) => {
        // Use rawApiData.Images (original dealer order) when available
        const rawData = deal.rawApiData as Record<string, any> | null;
        const rawApiImages = rawData?.Images && Array.isArray(rawData.Images) 
          ? rawData.Images 
          : null;
        
        let validImages: string[];
        if (rawApiImages && rawApiImages.length > 0) {
          validImages = filterValidImages(rawApiImages);
        } else {
          validImages = deal.imageUrls ? sortImagesByPriority(filterValidImages(deal.imageUrls)) : [];
        }
        return {
          id: deal.id,
          title: deal.title,
          year: deal.year,
          make: deal.make,
          model: deal.model,
          advertisedPrice: deal.advertisedPrice ? parseFloat(deal.advertisedPrice) : null,
          retailPrice: deal.retailPrice ? parseFloat(deal.retailPrice) : null,
          mileage: deal.mileage,
          imageUrl: validImages.length > 0 ? validImages[0] : null,
          imageUrls: validImages,
          location: deal.location || "Location not available",
          condition: deal.condition,
          vertical: deal.vertical,
          type: deal.type,
          dealerId: deal.dealerId,
          dealer: deal.dealerName || "Dealer",
          discountAmount: deal.discountAmount,
          discountPercentage: deal.discountPercentage,
          _validImageCount: validImages.length,
        };
      })
      .filter(deal => deal._validImageCount >= 2)
      .map(({ _validImageCount, ...deal }) => deal);

    return NextResponse.json({ deals: formattedDeals });
  } catch (error) {
    console.error("Error fetching top deals:", error);
    return NextResponse.json(
      { error: "Failed to fetch top deals" },
      { status: 500 }
    );
  }
}
