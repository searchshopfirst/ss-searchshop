import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [vehicle] = await db
      .select({ 
        vertical: vehicles.vertical,
        make: vehicles.make,
        type: vehicles.type,
      })
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (!vehicle) {
      return NextResponse.json({ vehicleId: id, cities: [] });
    }

    const cities = await db
      .select({
        city: dealers.city,
        state: dealers.state,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .innerJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, vehicle.vertical || ''),
        sql`${dealers.city} IS NOT NULL`
      ))
      .groupBy(dealers.city, dealers.state)
      .orderBy(sql`count(*) DESC`)
      .limit(10);

    return NextResponse.json({ vehicleId: id, cities });
  } catch (error) {
    console.error("Cities error:", error);
    return NextResponse.json({ vehicleId: (await params).id, cities: [] });
  }
}
