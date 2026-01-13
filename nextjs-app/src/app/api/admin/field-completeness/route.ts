import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq, isNotNull } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(eq(vehicles.isActive, true));

    const totalVehicles = total?.count || 1;

    const [makeFilled] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`);

    const [modelFilled] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`);

    const [yearFilled] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${vehicles.year} IS NOT NULL`);

    const [priceFilled] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(sql`${vehicles.isActive} = true AND ${vehicles.advertisedPrice} IS NOT NULL`);

    const fields = [
      { 
        field: "make", 
        completeness: ((makeFilled?.count || 0) / totalVehicles * 100).toFixed(1),
        totalVehicles, 
        filledCount: makeFilled?.count || 0, 
        vertical: "all" 
      },
      { 
        field: "model", 
        completeness: ((modelFilled?.count || 0) / totalVehicles * 100).toFixed(1),
        totalVehicles, 
        filledCount: modelFilled?.count || 0, 
        vertical: "all" 
      },
      { 
        field: "year", 
        completeness: ((yearFilled?.count || 0) / totalVehicles * 100).toFixed(1),
        totalVehicles, 
        filledCount: yearFilled?.count || 0, 
        vertical: "all" 
      },
      { 
        field: "price", 
        completeness: ((priceFilled?.count || 0) / totalVehicles * 100).toFixed(1),
        totalVehicles, 
        filledCount: priceFilled?.count || 0, 
        vertical: "all" 
      },
    ];

    return NextResponse.json({ fields });
  } catch (error) {
    console.error("Field completeness error:", error);
    return NextResponse.json({ fields: [] });
  }
}
