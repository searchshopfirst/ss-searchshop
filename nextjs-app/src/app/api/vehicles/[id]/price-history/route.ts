import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, priceHistory } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const vehicle = await db
      .select({ price: vehicles.price, createdAt: vehicles.createdAt })
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (vehicle.length === 0) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    const history = [
      { date: vehicle[0].createdAt?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0], price: vehicle[0].price }
    ];

    return NextResponse.json({ vehicleId: id, priceHistory: history });
  } catch (error) {
    console.error("Price history error:", error);
    return NextResponse.json({ vehicleId: params, priceHistory: [] });
  }
}
