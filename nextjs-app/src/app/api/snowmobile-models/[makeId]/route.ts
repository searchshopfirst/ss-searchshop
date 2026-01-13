import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ makeId: string }> }
) {
  try {
    const { makeId } = await params;
    const makeName = makeId.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    const models = await db
      .select({
        name: vehicles.model,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.vertical, 'snowmobile'),
        ilike(vehicles.make, makeName),
        sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`
      ))
      .groupBy(vehicles.model)
      .orderBy(sql`count(*) DESC`)
      .limit(100);

    const result = models.map((m, i) => ({
      id: i + 1,
      name: m.name,
      count: m.count,
    }));

    return NextResponse.json({ makeId, models: result });
  } catch (error) {
    console.error("Snowmobile models error:", error);
    return NextResponse.json({ makeId: (await params).makeId, models: [] });
  }
}
