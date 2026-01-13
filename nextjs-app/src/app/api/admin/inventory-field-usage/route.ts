import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, isNotNull } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
    const totalCount = total?.count || 1;

    const [makeFilled] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(isNotNull(vehicles.make));
    const [modelFilled] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(isNotNull(vehicles.model));
    const [yearFilled] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(isNotNull(vehicles.year));
    const [priceFilled] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(isNotNull(vehicles.advertisedPrice));
    const [vinFilled] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(isNotNull(vehicles.vin));

    const fields = [
      { field: "make", usage: ((makeFilled?.count || 0) / totalCount * 100).toFixed(1), total: totalCount, filled: makeFilled?.count || 0 },
      { field: "model", usage: ((modelFilled?.count || 0) / totalCount * 100).toFixed(1), total: totalCount, filled: modelFilled?.count || 0 },
      { field: "year", usage: ((yearFilled?.count || 0) / totalCount * 100).toFixed(1), total: totalCount, filled: yearFilled?.count || 0 },
      { field: "price", usage: ((priceFilled?.count || 0) / totalCount * 100).toFixed(1), total: totalCount, filled: priceFilled?.count || 0 },
      { field: "vin", usage: ((vinFilled?.count || 0) / totalCount * 100).toFixed(1), total: totalCount, filled: vinFilled?.count || 0 },
    ];

    return NextResponse.json({ fields });
  } catch (error) {
    console.error("Get field usage error:", error);
    return NextResponse.json({ fields: [] });
  }
}
