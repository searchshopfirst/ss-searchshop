import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, and, sql, ilike } from "drizzle-orm";
import { shortCache } from "@/lib/api-cache";
import { sanitizeSearchQuery, validateVertical } from "@/lib/utils/input-validation";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = searchParams.get("q") || "";
    const rawVertical = searchParams.get("vertical");
    const type = searchParams.get("type") || "all";

    // Sanitize and validate inputs
    const query = sanitizeSearchQuery(rawQuery, 50);
    const vertical = validateVertical(rawVertical);

    if (query.length < 2) {
      return NextResponse.json({ suggestions: [] });
    }

    const cacheKey = `autocomplete:${vertical || 'all'}:${type}:${query.toLowerCase()}`;
    const cached = shortCache.get(cacheKey);
    if (cached) {
      const response = NextResponse.json(cached);
      response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
      response.headers.set('X-Cache', 'HIT');
      return response;
    }

    const searchTerm = `%${query}%`;
    const suggestions: { value: string; type: string; count: number }[] = [];

    const baseConditions = [
      eq(vehicles.isActive, true),
      eq(vehicles.status, 'In Stock'),
    ];

    if (vertical) {
      baseConditions.push(ilike(vehicles.vertical, vertical));
    }

    if (type === "all" || type === "make") {
      const makes = await db
        .select({
          value: vehicles.make,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(and(
          ...baseConditions,
          ilike(vehicles.make, searchTerm)
        ))
        .groupBy(vehicles.make)
        .orderBy(sql`count(*) DESC`)
        .limit(5);

      suggestions.push(...makes.filter(m => m.value).map(m => ({
        value: m.value!,
        type: "make",
        count: m.count,
      })));
    }

    if (type === "all" || type === "model") {
      const models = await db
        .select({
          value: vehicles.model,
          count: sql<number>`count(*)::int`,
        })
        .from(vehicles)
        .where(and(
          ...baseConditions,
          ilike(vehicles.model, searchTerm)
        ))
        .groupBy(vehicles.model)
        .orderBy(sql`count(*) DESC`)
        .limit(5);

      suggestions.push(...models.filter(m => m.value).map(m => ({
        value: m.value!,
        type: "model",
        count: m.count,
      })));
    }

    suggestions.sort((a, b) => b.count - a.count);
    const result = suggestions.slice(0, 10);

    const data = { suggestions: result };
    shortCache.set(cacheKey, data);
    
    const response = NextResponse.json(data);
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    response.headers.set('X-Cache', 'MISS');
    return response;
  } catch (error) {
    console.error("Autocomplete error:", error);
    return NextResponse.json({ suggestions: [] });
  }
}
