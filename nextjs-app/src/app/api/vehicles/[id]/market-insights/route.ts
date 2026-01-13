import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { mediumCache } from "@/lib/api-cache";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check cache first (2 min cache for market insights)
    const cacheKey = `market-insights:${id}`;
    const cached = mediumCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    const result = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (result.length === 0) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    const vehicle = result[0];
    const vehiclePrice = Number(vehicle.advertisedPrice) || 0;
    const vehicleYear = vehicle.year || 2020;
    const vehicleType = vehicle.type;
    const vehicleVertical = vehicle.vertical || 'rv';

    if (!vehicleType) {
      return NextResponse.json({ error: "Vehicle has no type defined" }, { status: 404 });
    }

    const yearMin = vehicleYear - 2;
    const yearMax = vehicleYear + 2;

    // Use raw SQL for better performance
    const similarVehiclesResult = await db.execute(sql`
      SELECT id, title, year, make, model, floorplan, advertised_price as price, image_urls
      FROM vehicles
      WHERE vertical = ${vehicleVertical}
        AND type = ${vehicleType}
        AND year >= ${yearMin}
        AND year <= ${yearMax}
        AND id != ${id}
        AND advertised_price IS NOT NULL
        AND advertised_price > 0
      LIMIT 100
    `);
    
    const similarVehicleRows = (similarVehiclesResult.rows || []) as Array<{
      id: string;
      title: string | null;
      year: number | null;
      make: string | null;
      model: string | null;
      floorplan: string | null;
      price: string | null;
      image_urls: string[] | null;
    }>;

    const prices = similarVehicleRows
      .map(v => Number(v.price))
      .filter(p => p > 0)
      .sort((a, b) => a - b);

    if (prices.length === 0) {
      return NextResponse.json({ error: "No similar vehicles found" }, { status: 404 });
    }

    const medianPrice = prices[Math.floor(prices.length / 2)];
    const minPrice = prices[0];
    const maxPrice = prices[prices.length - 1];
    const savingsAmount = medianPrice - vehiclePrice;
    const percentBelowMarket = medianPrice > 0 ? Math.round((savingsAmount / medianPrice) * 100) : 0;

    const similarVehicles = similarVehicleRows
      .slice(0, 6)
      .map(v => ({
        id: v.id,
        title: v.title,
        year: v.year,
        make: v.make,
        model: v.model,
        floorplan: v.floorplan,
        price: Number(v.price),
        priceDiff: Number(v.price) - vehiclePrice,
        imageUrl: v.image_urls?.[0] || null,
      }));

    const responseData = {
      vehicle: {
        id: vehicle.id,
        title: vehicle.title,
        year: vehicle.year,
        make: vehicle.make,
        model: vehicle.model,
        type: vehicle.type,
        condition: vehicle.condition,
        price: vehiclePrice,
      },
      marketStats: {
        vehiclePrice,
        medianPrice,
        minPrice,
        maxPrice,
        savingsAmount,
        percentBelowMarket,
        similarCount: prices.length,
        isGoodDeal: percentBelowMarket >= 5,
        dealTier: percentBelowMarket >= 15 ? 'exceptional' : percentBelowMarket >= 10 ? 'great' : percentBelowMarket >= 5 ? 'good' : null,
        priceDistribution: {
          belowMedian: prices.filter(p => p < medianPrice).length,
          atMedian: prices.filter(p => p === medianPrice).length,
          aboveMedian: prices.filter(p => p > medianPrice).length,
        }
      },
      similarVehicles,
    };

    // Cache the result
    mediumCache.set(cacheKey, responseData);

    const response = NextResponse.json(responseData);
    response.headers.set('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Market insights error:", error);
    return NextResponse.json({ error: "Failed to fetch market insights" }, { status: 500 });
  }
}
