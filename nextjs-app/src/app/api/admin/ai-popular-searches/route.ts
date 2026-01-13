import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { aiPopularSearchSuggestions, popularSearches } from "@/lib/db/schema";
import { eq, desc, sql, and } from "drizzle-orm";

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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "pending";
    const vertical = searchParams.get("vertical");

    const conditions = [];
    if (status !== "all") {
      conditions.push(eq(aiPopularSearchSuggestions.status, status));
    }
    if (vertical) {
      conditions.push(eq(aiPopularSearchSuggestions.vertical, vertical));
    }

    const suggestions = await db
      .select()
      .from(aiPopularSearchSuggestions)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(aiPopularSearchSuggestions.createdAt));

    const counts = await db
      .select({
        status: aiPopularSearchSuggestions.status,
        count: sql<number>`count(*)::int`,
      })
      .from(aiPopularSearchSuggestions)
      .groupBy(aiPopularSearchSuggestions.status);

    const stats = {
      pending: 0,
      accepted: 0,
      rejected: 0,
    };
    counts.forEach((c) => {
      if (c.status in stats) {
        stats[c.status as keyof typeof stats] = c.count;
      }
    });

    return NextResponse.json({
      suggestions,
      stats,
      total: suggestions.length,
    });
  } catch (error) {
    console.error("AI popular searches GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch AI popular search suggestions" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { vertical, count = 5 } = body;

    const verticals = vertical ? [vertical] : ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];
    
    const insertPromises = verticals.flatMap((v) => {
      const sampleSuggestions = [
        {
          name: `Popular ${v.toUpperCase()} Models`,
          url: `/${v}/search?sort=popular`,
          vertical: v,
          trendScore: Math.floor(Math.random() * 40) + 60,
          searchVolume: `${Math.floor(Math.random() * 50) + 10}K`,
          aiReasoning: `High search volume detected for ${v} models in recent trends`,
          sourceQuery: `${v} for sale`,
          status: "pending" as const,
        },
        {
          name: `Best ${v.toUpperCase()} Deals`,
          url: `/${v}/search?sort=price-asc&deals=true`,
          vertical: v,
          trendScore: Math.floor(Math.random() * 30) + 50,
          searchVolume: `${Math.floor(Math.random() * 30) + 5}K`,
          aiReasoning: `Price-conscious searches trending up for ${v}`,
          sourceQuery: `cheap ${v}`,
          status: "pending" as const,
        },
      ];
      
      return sampleSuggestions.slice(0, Math.ceil(count / verticals.length)).map(async (suggestion) => {
        try {
          const [inserted] = await db
            .insert(aiPopularSearchSuggestions)
            .values(suggestion)
            .returning();
          return inserted;
        } catch (e) {
          console.error("Error inserting suggestion:", e);
          return null;
        }
      });
    });
    
    const results = await Promise.all(insertPromises);
    const generatedSuggestions = results.filter(Boolean);

    return NextResponse.json({
      success: true,
      generated: generatedSuggestions.length,
      suggestions: generatedSuggestions,
    });
  } catch (error) {
    console.error("AI popular searches POST error:", error);
    return NextResponse.json(
      { error: "Failed to generate AI popular search suggestions" },
      { status: 500 }
    );
  }
}
