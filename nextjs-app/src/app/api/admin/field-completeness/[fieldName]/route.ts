import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { sql, eq, and, isNotNull, isNull } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ fieldName: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { fieldName } = await params;
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const conditions = [eq(vehicles.isActive, true)];
    if (vertical && vertical !== "all") {
      conditions.push(eq(vehicles.vertical, vertical));
    }

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(...conditions));

    const [filled] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${sql.raw(fieldName)} IS NOT NULL AND ${sql.raw(fieldName)} != ''`);

    const totalVehicles = total?.count || 1;
    const filledCount = filled?.count || 0;
    const completeness = (filledCount / totalVehicles * 100).toFixed(1);

    const details = {
      fieldName,
      vertical: vertical || "all",
      completeness: parseFloat(completeness),
      totalVehicles,
      filledCount,
      emptyCount: totalVehicles - filledCount,
      byDealer: [],
      byFeed: [],
      sampleEmptyVehicles: []
    };

    return NextResponse.json(details);
  } catch (error) {
    console.error("Field completeness error:", error);
    return NextResponse.json({
      fieldName: "",
      vertical: "all",
      completeness: 0,
      totalVehicles: 0,
      filledCount: 0,
      emptyCount: 0,
      byDealer: [],
      byFeed: [],
      sampleEmptyVehicles: []
    });
  }
}
