import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { sql, eq, and, asc, ilike, or } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";

    // Build base conditions for the join
    const joinConditions = and(
      eq(vehicles.dealerId, dealers.id),
      eq(vehicles.isActive, true),
      sql`array_length(${vehicles.imageUrls}, 1) >= 1`
    );

    // Build where conditions for search
    const searchConditions = search.trim() 
      ? or(
          ilike(dealers.name, `%${search}%`),
          ilike(dealers.city, `%${search}%`),
          ilike(dealers.state, `%${search}%`)
        )
      : undefined;

    const dealersWithCounts = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        city: dealers.city,
        state: dealers.state,
        vehicleCount: sql<number>`count(DISTINCT ${vehicles.id})::int`,
      })
      .from(dealers)
      .leftJoin(vehicles, joinConditions)
      .where(searchConditions)
      .groupBy(dealers.id, dealers.name, dealers.city, dealers.state)
      .having(sql`count(DISTINCT ${vehicles.id}) > 0`)
      .orderBy(asc(dealers.name));

    return NextResponse.json({ dealers: dealersWithCounts });
  } catch (error) {
    console.error("Get dealers error:", error);
    return NextResponse.json({ dealers: [], error: "Failed to fetch dealers" }, { status: 500 });
  }
}
