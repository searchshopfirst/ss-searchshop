import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; slug: string }> }
) {
  try {
    const { vertical, slug } = await params;
    const makeName = slug.replace(/-/g, " ");

    const models = await db
      .select({
        model: vehicles.model,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.vertical, vertical),
        ilike(vehicles.make, `%${makeName}%`)
      ))
      .groupBy(vehicles.model)
      .orderBy(desc(sql`count(*)`))
      .limit(10);

    return NextResponse.json({
      vertical,
      manufacturer: slug,
      content: {
        history: `${makeName} manufacturer history...`,
        overview: "Company overview...",
        popularModels: models.map(m => m.model),
        buyingGuide: "Buying guide content..."
      }
    });
  } catch (error) {
    console.error("Get manufacturer content error:", error);
    return NextResponse.json({ content: {} });
  }
}
