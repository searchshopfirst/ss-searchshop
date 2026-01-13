import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { make, model, year, condition, mileage } = body;

    let baseValue = 50000;
    if (make && model && year) {
      const [similarVehicle] = await db.select({ avgPrice: sql<number>`avg(${vehicles.advertisedPrice})::int` }).from(vehicles).where(and(eq(vehicles.make, make), eq(vehicles.model, model), eq(vehicles.year, year))).limit(1);
      if (similarVehicle?.avgPrice) {
        baseValue = similarVehicle.avgPrice * 0.7;
      }
    }

    const yearFactor = Math.max(0.5, 1 - (2024 - (year || 2020)) * 0.05);
    const conditionFactors: Record<string, number> = { excellent: 1.1, good: 1.0, fair: 0.85, poor: 0.7 };
    const mileageFactor = Math.max(0.6, 1 - ((mileage || 50000) / 100000) * 0.3);

    const estimatedValue = Math.round(baseValue * yearFactor * (conditionFactors[condition] || 1.0) * mileageFactor);

    return NextResponse.json({
      vehicle: { make, model, year, condition, mileage },
      estimate: {
        low: Math.round(estimatedValue * 0.9),
        mid: estimatedValue,
        high: Math.round(estimatedValue * 1.1)
      }
    });
  } catch (error) {
    console.error("Trade-in estimate error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
