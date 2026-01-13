import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, and, desc } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const dealerId = searchParams.get("dealerId");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    if (!dealerId) {
      return NextResponse.json({ vehicles: [], error: "Dealer ID required" }, { status: 400 });
    }

    const vehicleList = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        floorplan: vehicles.floorplan,
        imageUrls: vehicles.imageUrls,
        status: vehicles.status,
        vertical: vehicles.vertical,
        condition: vehicles.condition,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true),
        sql`array_length(${vehicles.imageUrls}, 1) >= 1`
      ))
      .orderBy(desc(vehicles.createdAt))
      .limit(limit)
      .offset(offset);

    const totalResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true),
        sql`array_length(${vehicles.imageUrls}, 1) >= 1`
      ));

    const vehiclesWithAnalysis = vehicleList.map(v => ({
      ...v,
      imageCount: v.imageUrls?.length || 0,
      hasAnalysis: false, // Stub: imageAnalysisResults table not available
    }));

    return NextResponse.json({
      vehicles: vehiclesWithAnalysis,
      total: totalResult[0]?.count || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error("Get vehicles for analysis error:", error);
    return NextResponse.json({ vehicles: [], error: "Failed to fetch vehicles" }, { status: 500 });
  }
}
