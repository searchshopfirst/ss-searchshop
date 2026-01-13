import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

const CRM_API_KEY = process.env.CRM_API_KEY;

function validateApiKey(request: Request): boolean {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const token = authHeader.substring(7);
  return token === CRM_API_KEY;
}

export async function GET(request: Request) {
  if (!CRM_API_KEY) {
    return NextResponse.json({ error: "CRM API not configured" }, { status: 503 });
  }

  if (!validateApiKey(request)) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const dealerId = searchParams.get("dealerId");
    const vertical = searchParams.get("vertical");
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    let conditions = [];
    if (dealerId) conditions.push(eq(vehicles.dealerId, dealerId));
    if (vertical) conditions.push(eq(vehicles.vertical, vertical));

    const vehicleList = await db
      .select()
      .from(vehicles)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(limit)
      .offset(offset);

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return NextResponse.json({
      vehicles: vehicleList,
      pagination: {
        total: total?.count || 0,
        limit,
        offset,
        hasMore: offset + limit < (total?.count || 0),
      },
    });
  } catch (error) {
    console.error("CRM API error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
