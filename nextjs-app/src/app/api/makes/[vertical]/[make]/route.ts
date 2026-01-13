import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; make: string }> }
) {
  try {
    const { vertical, make } = await params;
    const makeName = make.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    const [vehicleCount] = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, vertical),
        ilike(vehicles.make, makeName)
      ));

    const models = await db
      .select({
        name: vehicles.model,
        count: sql<number>`count(*)::int`,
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

    const result = models.map(m => ({
      slug: m.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '',
      name: m.name,
      count: m.count,
    }));

    return NextResponse.json({
      vertical,
      make: {
        slug: make,
        name: makeName,
        vehicleCount: vehicleCount?.count || 0,
        models: result
      }
    });
  } catch (error) {
    console.error("Make details fetch error:", error);
    const { vertical, make } = await params;
    return NextResponse.json({
      vertical,
      make: { slug: make, name: make, vehicleCount: 0, models: [] }
    });
  }
}
