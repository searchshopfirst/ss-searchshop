import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = (page - 1) * limit;

    const dealerId = session.user.dealerId;
    if (!dealerId) {
      return NextResponse.json({ vehicles: [], total: 0, page, limit });
    }

    const vehicleList = await db.select().from(vehicles).where(eq(vehicles.dealerId, dealerId)).orderBy(desc(vehicles.createdAt)).limit(limit).offset(offset);
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.dealerId, dealerId));

    return NextResponse.json({ vehicles: vehicleList, total: total?.count || 0, page, limit });
  } catch (error) {
    console.error("Dealer inventory error:", error);
    return NextResponse.json({ vehicles: [], total: 0 });
  }
}
