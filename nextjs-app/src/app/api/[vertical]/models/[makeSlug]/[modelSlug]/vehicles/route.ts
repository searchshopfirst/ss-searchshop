import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql, ilike, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; makeSlug: string; modelSlug: string }> }
) {
  try {
    const { vertical, makeSlug, modelSlug } = await params;
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    const makeName = makeSlug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    const modelName = modelSlug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    const conditions = [
      eq(vehicles.isActive, true),
      eq(vehicles.status, 'In Stock'),
      ilike(vehicles.vertical, vertical),
      ilike(vehicles.make, makeName),
      ilike(vehicles.model, modelName),
    ];

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));

    const vehicleList = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        price: vehicles.advertisedPrice,
        mileage: vehicles.mileage,
        condition: vehicles.condition,
        imageUrls: vehicles.imageUrls,
        dealerId: vehicles.dealerId,
        dealerName: dealers.name,
        dealerCity: dealers.city,
        dealerState: dealers.state,
      })
      .from(vehicles)
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(and(...conditions))
      .orderBy(desc(vehicles.createdAt))
      .limit(limit)
      .offset(offset);

    return NextResponse.json({
      vertical,
      make: makeName,
      model: modelName,
      vehicles: vehicleList.map(v => ({
        ...v,
        image: v.imageUrls?.[0] || null,
      })),
      total: countResult?.count || 0,
      limit,
      offset
    });
  } catch (error) {
    console.error("Model vehicles fetch error:", error);
    const { vertical, makeSlug, modelSlug } = await params;
    return NextResponse.json({
      vertical,
      make: makeSlug,
      model: modelSlug,
      vehicles: [],
      total: 0,
      limit: 20,
      offset: 0
    });
  }
}
