import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { eq, sql, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ dealerId: string }> }
) {
  const apiKey = request.headers.get("x-api-key");

  if (!apiKey || apiKey !== process.env.CRM_API_KEY) {
    return NextResponse.json({ error: "API key required" }, { status: 401 });
  }

  try {
    const { dealerId } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Verify dealer is active before returning inventory
    const [dealer] = await db
      .select({ status: dealers.status })
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (!dealer || dealer.status !== "active") {
      return NextResponse.json({ error: "Dealer not found or inactive" }, { status: 404 });
    }

    // Only return active inventory
    const inventory = await db
      .select()
      .from(vehicles)
      .where(and(
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true)
      ))
      .limit(limit)
      .offset(offset);
    
    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.dealerId, dealerId),
        eq(vehicles.isActive, true)
      ));

    return NextResponse.json({
      dealerId,
      inventory,
      total: total?.count || 0
    });
  } catch (error) {
    console.error("CRM dealer inventory error:", error);
    return NextResponse.json({ dealerId: params, inventory: [], total: 0 });
  }
}
