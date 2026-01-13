import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;

    const manufacturers = await db
      .select({
        name: vehicles.make,
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical))
      .groupBy(vehicles.make)
      .orderBy(desc(sql`count(*)`))
      .limit(50);

    const manufacturerList = manufacturers.map((m, i) => ({
      id: i + 1,
      name: m.name,
      slug: m.name?.toLowerCase().replace(/\s+/g, '-'),
      vehicleCount: m.vehicleCount,
      logoUrl: null
    }));

    return NextResponse.json({ vertical, manufacturers: manufacturerList });
  } catch (error) {
    console.error("Get manufacturers by vertical error:", error);
    return NextResponse.json({ vertical: "", manufacturers: [] });
  }
}
