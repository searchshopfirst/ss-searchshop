import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc, isNotNull, and, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ makeId: string }> }
) {
  try {
    const { makeId } = await params;
    const makeName = makeId.replace(/-/g, " ");

    const modelData = await db
      .select({
        model: vehicles.model,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(eq(vehicles.vertical, "cycle"), ilike(vehicles.make, `%${makeName}%`), isNotNull(vehicles.model)))
      .groupBy(vehicles.model)
      .orderBy(desc(sql`count(*)`))
      .limit(50);

    const models = modelData.map((m, i) => ({
      id: i + 1,
      name: m.model,
      count: m.count
    }));

    return NextResponse.json({ makeId, models });
  } catch (error) {
    console.error("Cycle models by make error:", error);
    return NextResponse.json({ makeId: (await params).makeId, models: [] });
  }
}
