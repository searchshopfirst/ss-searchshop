import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc, isNotNull, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const yearData = await db
      .select({
        year: vehicles.year,
        count: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(and(eq(vehicles.vertical, vertical), isNotNull(vehicles.year)))
      .groupBy(vehicles.year)
      .orderBy(desc(vehicles.year))
      .limit(30);

    const minMax = await db
      .select({
        min: sql<number>`min(${vehicles.year})`,
        max: sql<number>`max(${vehicles.year})`
      })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical));

    return NextResponse.json({
      vertical,
      yearRange: {
        min: minMax[0]?.min || 2000,
        max: minMax[0]?.max || new Date().getFullYear(),
        years: yearData
      }
    });
  } catch (error) {
    console.error("Year range error:", error);
    return NextResponse.json({ vertical: (await params).vertical, yearRange: { min: 2000, max: 2025, years: [] } });
  }
}
