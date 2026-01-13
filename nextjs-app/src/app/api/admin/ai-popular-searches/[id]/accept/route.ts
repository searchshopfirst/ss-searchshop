import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { aiPopularSearchSuggestions, popularSearches } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    
    // Parse request body for optional parameters
    let targetZone: string | null = null;
    let alsoOnRootHome = false;
    let startDate: Date | null = null;
    let endDate: Date | null = null;
    
    try {
      const body = await request.json();
      targetZone = body.zone || null;
      alsoOnRootHome = body.alsoOnRootHome === true;
      startDate = body.startDate ? new Date(body.startDate) : null;
      endDate = body.endDate ? new Date(body.endDate) : null;
    } catch {
      // No body provided, use defaults
    }

    const [suggestion] = await db
      .select()
      .from(aiPopularSearchSuggestions)
      .where(eq(aiPopularSearchSuggestions.id, id))
      .limit(1);

    if (!suggestion) {
      return NextResponse.json(
        { error: "Suggestion not found" },
        { status: 404 }
      );
    }

    if (suggestion.status !== "pending") {
      return NextResponse.json(
        { error: `Suggestion already ${suggestion.status}` },
        { status: 400 }
      );
    }

    // Determine the zone - use provided zone or default to vertical_home
    const zone = targetZone || `${suggestion.vertical}_home`;
    
    const [maxOrder] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(${popularSearches.sortOrder}), 0)::int` })
      .from(popularSearches)
      .where(eq(popularSearches.zone, zone));

    const [newPopularSearch] = await db
      .insert(popularSearches)
      .values({
        name: suggestion.name,
        url: suggestion.url,
        zone: zone,
        vertical: suggestion.vertical,
        alsoOnRootHome: alsoOnRootHome,
        sortOrder: (maxOrder?.maxOrder || 0) + 1,
        isActive: true,
        clicks: 0,
        startDate: startDate || new Date(),
        endDate: endDate,
      })
      .returning();

    await db
      .update(aiPopularSearchSuggestions)
      .set({
        status: "accepted",
        acceptedAt: new Date(),
      })
      .where(eq(aiPopularSearchSuggestions.id, id));

    return NextResponse.json({
      success: true,
      suggestion: { ...suggestion, status: "accepted" },
      popularSearch: newPopularSearch,
    });
  } catch (error) {
    console.error("Accept AI suggestion error:", error);
    return NextResponse.json(
      { error: "Failed to accept suggestion" },
      { status: 500 }
    );
  }
}
