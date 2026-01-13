import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike, gte, lt } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [vehicle] = await db
      .select({ 
        vertical: vehicles.vertical,
        type: vehicles.type,
      })
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (!vehicle) {
      return NextResponse.json({ vehicleId: id, priceTiers: [] });
    }

    const priceTiers = [
      { tier: "budget", min: 0, max: 50000 },
      { tier: "mid", min: 50000, max: 150000 },
      { tier: "premium", min: 150000, max: 500000 },
      { tier: "luxury", min: 500000, max: 10000000 },
    ];

    const tiers = await Promise.all(
      priceTiers.map(async (tier) => {
        const [result] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(and(
            eq(vehicles.isActive, true),
            eq(vehicles.status, 'In Stock'),
            ilike(vehicles.vertical, vehicle.vertical || ''),
            gte(vehicles.advertisedPrice, tier.min),
            lt(vehicles.advertisedPrice, tier.max)
          ));

        return {
          tier: tier.tier,
          range: { min: tier.min, max: tier.max },
          count: result?.count || 0,
        };
      })
    );

    return NextResponse.json({ vehicleId: id, priceTiers: tiers.filter(t => t.count > 0) });
  } catch (error) {
    console.error("Price tiers error:", error);
    return NextResponse.json({ vehicleId: (await params).id, priceTiers: [] });
  }
}
