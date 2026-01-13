import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, ilike, sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; slug: string }> }
) {
  try {
    const { vertical, slug } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");
    const makeName = slug.replace(/-/g, " ");

    const vehicleList = await db
      .select()
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        ilike(vehicles.make, `%${makeName}%`)
      ))
      .limit(limit)
      .offset(offset);

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        ilike(vehicles.make, `%${makeName}%`)
      ));

    return NextResponse.json({ 
      vertical, 
      manufacturer: slug, 
      vehicles: vehicleList, 
      total: total?.count || 0, 
      limit, 
      offset 
    });
  } catch (error) {
    console.error("Get manufacturer vehicles error:", error);
    return NextResponse.json({ vehicles: [], total: 0 });
  }
}
