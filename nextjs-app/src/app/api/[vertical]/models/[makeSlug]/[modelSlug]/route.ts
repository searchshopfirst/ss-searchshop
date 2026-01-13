import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; makeSlug: string; modelSlug: string }> }
) {
  try {
    const { vertical, makeSlug, modelSlug } = await params;
    const makeName = makeSlug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    const modelName = modelSlug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    const [stats] = await db
      .select({
        count: sql<number>`count(*)::int`,
        minPrice: sql<number>`min(${vehicles.advertisedPrice})::int`,
        maxPrice: sql<number>`max(${vehicles.advertisedPrice})::int`,
        minYear: sql<number>`min(${vehicles.year})::int`,
        maxYear: sql<number>`max(${vehicles.year})::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, vertical),
        ilike(vehicles.make, makeName),
        ilike(vehicles.model, modelName)
      ));

    return NextResponse.json({
      vertical,
      make: makeName,
      model: modelName,
      vehicleCount: stats?.count || 0,
      priceRange: { min: stats?.minPrice || 0, max: stats?.maxPrice || 0 },
      yearRange: { min: stats?.minYear || 0, max: stats?.maxYear || 0 }
    });
  } catch (error) {
    console.error("Model details fetch error:", error);
    const { vertical, makeSlug, modelSlug } = await params;
    return NextResponse.json({
      vertical,
      make: makeSlug,
      model: modelSlug,
      vehicleCount: 0,
      priceRange: { min: 0, max: 0 },
      yearRange: { min: 0, max: 0 }
    });
  }
}
