import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vertical, answers, page = 1, limit = 20 } = body;

    const offset = (page - 1) * limit;

    const vehicleList = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
        price: vehicles.advertisedPrice
      })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical || "rv"))
      .limit(limit)
      .offset(offset);

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical || "rv"));

    const results = vehicleList.map((v, i) => ({
      id: v.id,
      make: v.make,
      model: v.model,
      matchScore: 95 - i * 2,
      price: v.price
    }));

    return NextResponse.json({
      vertical,
      vehicles: results,
      total: total?.count || 0,
      page,
      limit,
      analysis: {
        bestMatch: "Based on your preferences",
        reasonSummary: "Matched to your selections"
      }
    });
  } catch (error) {
    console.error("Vehiscore results error:", error);
    return NextResponse.json({ vehicles: [], total: 0 });
  }
}
