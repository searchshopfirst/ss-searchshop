import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, ilike, or, and, eq } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query) {
      return NextResponse.json({ error: "Query required" }, { status: 400 });
    }

    const lowerQuery = query.toLowerCase();
    const parsed: Record<string, any> = {
      originalQuery: query,
      filters: {}
    };

    if (lowerQuery.includes("rv") || lowerQuery.includes("motorhome") || lowerQuery.includes("camper")) {
      parsed.filters.vertical = "rv";
    }
    if (lowerQuery.includes("boat") || lowerQuery.includes("yacht") || lowerQuery.includes("marine")) {
      parsed.filters.vertical = "boat";
    }
    if (lowerQuery.includes("motorcycle") || lowerQuery.includes("cycle") || lowerQuery.includes("bike")) {
      parsed.filters.vertical = "cycle";
    }
    if (lowerQuery.includes("atv") || lowerQuery.includes("utv") || lowerQuery.includes("side-by-side")) {
      parsed.filters.vertical = "atv";
    }
    if (lowerQuery.includes("snowmobile") || lowerQuery.includes("sled")) {
      parsed.filters.vertical = "snowmobile";
    }
    if (lowerQuery.includes("car") || lowerQuery.includes("truck") || lowerQuery.includes("suv") || lowerQuery.includes("auto")) {
      parsed.filters.vertical = "auto";
    }

    const priceMatch = lowerQuery.match(/under\s*\$?(\d+)/);
    if (priceMatch) {
      const num = parseInt(priceMatch[1]);
      parsed.filters.maxPrice = num < 1000 ? num * 1000 : num;
    }

    const yearMatch = lowerQuery.match(/(19|20)\d{2}/);
    if (yearMatch) {
      parsed.filters.year = parseInt(yearMatch[0]);
    }

    const types = ["class a", "class b", "class c", "travel trailer", "fifth wheel", "toy hauler"];
    for (const t of types) {
      if (lowerQuery.includes(t)) {
        parsed.filters.type = t.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        break;
      }
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        parsed.filters.vertical ? eq(vehicles.vertical, parsed.filters.vertical) : undefined
      ));

    parsed.estimatedResults = countResult?.count || 0;

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Parse natural error:", error);
    return NextResponse.json({ error: "Parse failed" }, { status: 500 });
  }
}
