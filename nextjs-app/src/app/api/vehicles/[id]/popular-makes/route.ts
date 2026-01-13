import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [vehicle] = await db
      .select({ vertical: vehicles.vertical })
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (!vehicle) {
      return NextResponse.json({ vehicleId: id, popularMakes: [] });
    }

    const makes = await db
      .select({
        name: vehicles.make,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, vehicle.vertical || ''),
        sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`
      ))
      .groupBy(vehicles.make)
      .orderBy(sql`count(*) DESC`)
      .limit(10);

    return NextResponse.json({ vehicleId: id, popularMakes: makes });
  } catch (error) {
    console.error("Popular makes error:", error);
    return NextResponse.json({ vehicleId: (await params).id, popularMakes: [] });
  }
}
