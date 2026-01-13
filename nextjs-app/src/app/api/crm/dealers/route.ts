import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  
  if (!apiKey || apiKey !== process.env.CRM_API_KEY) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = parseInt(searchParams.get("offset") || "0");

    // Only return active dealers
    const dealerList = await db
      .select()
      .from(dealers)
      .where(eq(dealers.status, "active"))
      .limit(limit)
      .offset(offset);
    
    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealers)
      .where(eq(dealers.status, "active"));

    return NextResponse.json({ dealers: dealerList, total: total?.count || 0, limit, offset });
  } catch (error) {
    console.error("CRM dealers error:", error);
    return NextResponse.json({ dealers: [], total: 0 });
  }
}
