import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { systemAuditCache } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const [cached] = await db
      .select()
      .from(systemAuditCache)
      .where(eq(systemAuditCache.id, "latest"))
      .limit(1);
    
    if (!cached) {
      return NextResponse.json({ results: null, message: "No saved audit found" });
    }
    
    return NextResponse.json({
      results: cached.results,
      summary: cached.summary,
      timestamp: cached.runAt?.toISOString(),
    });
  } catch (error) {
    console.error("Error fetching saved audit:", error);
    return NextResponse.json({ error: "Failed to fetch saved audit" }, { status: 500 });
  }
}
