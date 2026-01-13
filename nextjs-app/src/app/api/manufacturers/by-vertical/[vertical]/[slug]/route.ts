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
    const makeName = slug.replace(/-/g, " ");

    const [stats] = await db
      .select({
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        ilike(vehicles.make, `%${makeName}%`)
      ));

    return NextResponse.json({
      manufacturer: {
        id: 1,
        name: makeName.replace(/\b\w/g, l => l.toUpperCase()),
        slug,
        vertical,
        vehicleCount: stats?.vehicleCount || 0,
        description: `Leading ${vertical} manufacturer`,
        founded: 1980,
        headquarters: "Elkhart, Indiana"
      }
    });
  } catch (error) {
    console.error("Get manufacturer by vertical/slug error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
