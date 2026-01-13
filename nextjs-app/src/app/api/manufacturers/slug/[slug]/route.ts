import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, ilike, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const makeName = slug.replace(/-/g, " ");

    const [stats] = await db
      .select({
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(ilike(vehicles.make, `%${makeName}%`));

    const models = await db
      .select({
        model: vehicles.model,
        type: vehicles.type,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(ilike(vehicles.make, `%${makeName}%`))
      .groupBy(vehicles.model, vehicles.type)
      .orderBy(desc(sql`count(*)`))
      .limit(10);

    return NextResponse.json({
      manufacturer: {
        id: 1,
        name: makeName.replace(/\b\w/g, l => l.toUpperCase()),
        slug,
        vehicleCount: stats?.vehicleCount || 0,
        models: models.map(m => ({
          name: m.model,
          type: m.type,
          count: m.count
        }))
      }
    });
  } catch (error) {
    console.error("Get manufacturer by slug error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
