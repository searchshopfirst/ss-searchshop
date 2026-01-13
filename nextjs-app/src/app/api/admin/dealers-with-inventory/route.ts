import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { sql, eq, desc, gt } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);
    const minInventory = parseInt(searchParams.get("minInventory") || "1");

    const results = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        city: dealers.city,
        state: dealers.state,
        status: dealers.status,
        vehicleCount: sql<number>`(
          SELECT count(*)::int FROM vehicles WHERE vehicles.dealer_id = ${dealers.id} AND vehicles.is_active = true
        )`,
      })
      .from(dealers)
      .where(eq(dealers.status, 'active'))
      .orderBy(desc(sql`(SELECT count(*) FROM vehicles WHERE vehicles.dealer_id = ${dealers.id} AND vehicles.is_active = true)`))
      .limit(limit);

    const filtered = results.filter(d => d.vehicleCount >= minInventory);

    return NextResponse.json({
      dealers: filtered,
      count: filtered.length,
    });
  } catch (error) {
    console.error("Admin dealers with inventory fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dealers" },
      { status: 500 }
    );
  }
}
