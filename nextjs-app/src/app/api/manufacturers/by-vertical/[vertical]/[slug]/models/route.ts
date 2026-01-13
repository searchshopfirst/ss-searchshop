import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; slug: string }> }
) {
  try {
    const { vertical, slug } = await params;
    const makeName = slug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    const models = await db
      .select({
        name: vehicles.model,
        vehicleCount: sql<number>`count(*)::int`,
        startingPrice: sql<number>`min(${vehicles.advertisedPrice})::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, vertical),
        ilike(vehicles.make, makeName),
        sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`
      ))
      .groupBy(vehicles.model)
      .orderBy(sql`count(*) DESC`)
      .limit(50);

    const result = models.map((m, i) => ({
      id: i + 1,
      name: m.name,
      vehicleCount: m.vehicleCount,
      startingPrice: m.startingPrice || 0,
    }));

    return NextResponse.json({ vertical, manufacturer: slug, models: result });
  } catch (error) {
    console.error("Manufacturer models error:", error);
    const { vertical, slug } = await params;
    return NextResponse.json({ vertical, manufacturer: slug, models: [] });
  }
}
