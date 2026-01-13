import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  
  if (!apiKey || apiKey !== process.env.CRM_API_KEY) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dealerId = searchParams.get("dealer_id") || searchParams.get("dealerId");
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    console.log("[CRM API] Request params - dealerId:", dealerId, "limit:", limit, "offset:", offset);

    // Build WHERE condition
    const whereCondition = (dealerId && dealerId.trim()) 
      ? eq(vehicles.dealerId, dealerId)
      : undefined;
    
    if (whereCondition) {
      console.log("[CRM API] Filtering by dealerId:", dealerId);
    } else {
      console.log("[CRM API] No dealer filter - returning all vehicles");
    }

    // Build queries
    let vehicleList;
    let countResult;

    if (whereCondition) {
      vehicleList = await db
        .select()
        .from(vehicles)
        .where(whereCondition)
        .orderBy(desc(vehicles.id))
        .limit(limit)
        .offset(offset);
      
      countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles)
        .where(whereCondition);
    } else {
      vehicleList = await db
        .select()
        .from(vehicles)
        .orderBy(desc(vehicles.id))
        .limit(limit)
        .offset(offset);
      
      countResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(vehicles);
    }

    const total = countResult[0]?.count || 0;

    console.log("[CRM API] Found", total, "total vehicles for dealer:", dealerId || "all");
    console.log("[CRM API] Returning", vehicleList.length, "vehicles in this request");

    // Ensure image_urls is properly formatted as array
    const vehiclesWithImages = vehicleList.map(vehicle => ({
      ...vehicle,
      image_urls: Array.isArray(vehicle.imageUrls) ? vehicle.imageUrls : []
    }));

    return NextResponse.json({ 
      data: vehiclesWithImages,
      total, 
      limit, 
      offset, 
      dealerId: dealerId || null,
      message: dealerId ? `Filtered by dealer: ${dealerId}` : "No dealer filter"
    });
  } catch (error) {
    console.error("[CRM API] Error:", error);
    return NextResponse.json({ error: "Internal server error", data: [], total: 0 }, { status: 500 });
  }
}
