import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";
import { eq, asc, or } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const zone = searchParams.get("zone");

    let query = db
      .select()
      .from(popularSearches);

    if (zone && zone !== "all") {
      query = query.where(eq(popularSearches.zone, zone)) as typeof query;
    } else if (vertical) {
      query = query.where(eq(popularSearches.vertical, vertical)) as typeof query;
    }

    const searches = await query
      .orderBy(asc(popularSearches.zone), asc(popularSearches.sortOrder))
      .limit(200);

    return NextResponse.json({ searches });
  } catch (error) {
    console.error("Get popular searches error:", error);
    return NextResponse.json({ searches: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body.action === "seed") {
      return NextResponse.json({ success: true, seeded: 0 });
    }

    const [search] = await db
      .insert(popularSearches)
      .values({
        name: body.name || body.query || body.label,
        url: body.url || `/search?q=${encodeURIComponent(body.query || "")}`,
        zone: body.zone || "root_home",
        vertical: body.vertical || null,
        alsoOnRootHome: body.alsoOnRootHome || false,
        sortOrder: body.sortOrder || 0,
        isActive: body.isActive !== false,
        clicks: 0,
        startDate: body.startDate ? new Date(body.startDate) : new Date(),
        endDate: body.endDate ? new Date(body.endDate) : null,
      })
      .returning();

    return NextResponse.json({ search }, { status: 201 });
  } catch (error) {
    console.error("Create popular search error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
