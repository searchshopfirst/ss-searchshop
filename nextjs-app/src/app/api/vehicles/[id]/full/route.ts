import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, gte, lte, ilike, ne, or, isNull } from "drizzle-orm";
import { shortCache } from "@/lib/api-cache";
import { sortImagesByPriority, filterValidImages } from "@/lib/image-utils";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check cache first (short cache for vehicle data - 60s)
    const cacheKey = `vehicle-full:${id}`;
    const cached = shortCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    // Fetch vehicle and dealer in one query
    const result = await db
      .select({
        vehicle: vehicles,
        dealer: {
          id: dealers.id,
          name: dealers.name,
          mainPhone: dealers.mainPhone,
          mainEmail: dealers.mainEmail,
          city: dealers.city,
          state: dealers.state,
          address: dealers.address,
          zipcode: dealers.zipcode,
          latitude: dealers.latitude,
          longitude: dealers.longitude,
        }
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(vehicles.id, id))
      .limit(1);

    if (result.length === 0) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    const v = result[0].vehicle;
    const d = result[0].dealer;

    // Build marketComparison object from flat vehicle fields
    const marketComparison = (v.dealTier || v.percentBelowMarket) ? {
      marketMedianPrice: v.marketMedianPrice ? Number(v.marketMedianPrice) : 0,
      similarCount: 10,
      savingsAmount: v.marketSavingsAmount ? Number(v.marketSavingsAmount) : 0,
      percentBelowMarket: v.percentBelowMarket || 0,
      isGoodDeal: v.isGreatDeal || false,
      dealTier: v.dealTier as 'exceptional' | 'great' | 'good' | null,
    } : undefined;

    // Fetch similar vehicles - optimized query with reduced conditions
    let similarVehicles: any[] = [];
    try {
      const basePrice = v.advertisedPrice ? Number(v.advertisedPrice) : 0;
      const priceMin = basePrice > 0 ? basePrice * 0.7 : 0;
      const priceMax = basePrice > 0 ? basePrice * 1.3 : 999999999;

      // Use raw SQL for better performance - avoid ORDER BY RANDOM() on full table
      const similarResults = await db
        .select({
          id: vehicles.id,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          type: vehicles.type,
          length: vehicles.length,
          condition: vehicles.condition,
          price: vehicles.advertisedPrice,
          mileage: vehicles.mileage,
          imageUrls: vehicles.imageUrls,
          vertical: vehicles.vertical,
          dealerId: vehicles.dealerId,
          dealerName: dealers.name,
          dealerCity: dealers.city,
          dealerState: dealers.state,
          marketMedianPrice: vehicles.marketMedianPrice,
          percentBelowMarket: vehicles.percentBelowMarket,
          isGreatDeal: vehicles.isGreatDeal,
          dealTier: vehicles.dealTier,
        })
        .from(vehicles)
        .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
        .where(and(
          eq(vehicles.isActive, true),
          or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
          ne(vehicles.id, id),
          sql`array_length(${vehicles.imageUrls}, 1) >= 2`,
          v.vertical ? sql`LOWER(${vehicles.vertical}) = LOWER(${v.vertical})` : sql`1=1`,
          v.make ? ilike(vehicles.make, v.make) : sql`1=1`,
          basePrice > 0 ? gte(vehicles.advertisedPrice, priceMin) : sql`1=1`,
          basePrice > 0 ? lte(vehicles.advertisedPrice, priceMax) : sql`1=1`
        ))
        .limit(24);

      similarVehicles = similarResults;
    } catch (similarError) {
      console.error("Error fetching similar vehicles:", similarError);
    }

    // Use rawApiData.Images (original dealer order) when available, fall back to imageUrls
    // The dealer feed order is typically more reliable (exterior shots first)
    // Don't sort rawApiData.Images since dealer has already ordered them correctly
    const rawApiImages = v.rawApiData?.Images && Array.isArray(v.rawApiData.Images) 
      ? v.rawApiData.Images 
      : null;
    
    let sortedImageUrls: string[];
    if (rawApiImages && rawApiImages.length > 0) {
      // Use raw API images without sorting - dealer order is authoritative
      sortedImageUrls = filterValidImages(rawApiImages);
    } else {
      // Fall back to database imageUrls with sorting
      sortedImageUrls = v.imageUrls ? sortImagesByPriority(filterValidImages(v.imageUrls)) : [];
    }

    const responseData = {
      vehicle: {
        ...v,
        imageUrls: sortedImageUrls,
        dealer: d ? {
          id: d.id,
          name: d.name,
          phone: d.mainPhone,
          email: d.mainEmail,
        } : null,
        location: d ? {
          city: d.city,
          state: d.state,
          address: d.address,
          zipcode: d.zipcode,
          lat: d.latitude ? parseFloat(d.latitude) : null,
          lng: d.longitude ? parseFloat(d.longitude) : null,
        } : null
      },
      marketComparison,
      similarVehicles
    };

    // Cache the result
    shortCache.set(cacheKey, responseData);

    const response = NextResponse.json(responseData);
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Vehicle full fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch vehicle" }, { status: 500 });
  }
}
