import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cookieConsents } from "@/lib/db/schema";
import { eq, desc, sql, and, gte } from "drizzle-orm";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { visitorId, consent } = body;

    if (!visitorId || !consent) {
      return NextResponse.json(
        { error: "visitorId and consent are required" },
        { status: 400 }
      );
    }

    if (consent !== "accepted" && consent !== "declined") {
      return NextResponse.json(
        { error: "consent must be 'accepted' or 'declined'" },
        { status: 400 }
      );
    }

    const ipAddress = request.headers.get("x-forwarded-for") || 
                      request.headers.get("x-real-ip") || 
                      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    const oneYearFromNow = new Date();
    oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);

    await db.insert(cookieConsents).values({
      visitorId,
      consent,
      ipAddress,
      userAgent,
      expiresAt: oneYearFromNow,
    });

    return NextResponse.json({ success: true, expiresAt: oneYearFromNow.toISOString() });
  } catch (error) {
    console.error("Error recording cookie consent:", error);
    return NextResponse.json(
      { error: "Failed to record consent" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const visitorId = searchParams.get("visitorId");

    if (visitorId) {
      const consent = await db
        .select()
        .from(cookieConsents)
        .where(
          and(
            eq(cookieConsents.visitorId, visitorId),
            gte(cookieConsents.expiresAt, new Date())
          )
        )
        .orderBy(desc(cookieConsents.createdAt))
        .limit(1);

      if (consent.length > 0) {
        return NextResponse.json({ 
          hasConsent: true, 
          consent: consent[0].consent,
          expiresAt: consent[0].expiresAt 
        });
      }
      return NextResponse.json({ hasConsent: false });
    }

    const stats = await db
      .select({
        consent: cookieConsents.consent,
        count: sql<number>`count(*)::int`,
      })
      .from(cookieConsents)
      .groupBy(cookieConsents.consent);

    const totalConsents = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(cookieConsents);

    const last30Days = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(cookieConsents)
      .where(gte(cookieConsents.createdAt, sql`NOW() - INTERVAL '30 days'`));

    return NextResponse.json({
      stats: {
        total: totalConsents[0]?.count || 0,
        last30Days: last30Days[0]?.count || 0,
        byType: stats.reduce((acc, s) => {
          acc[s.consent] = s.count;
          return acc;
        }, {} as Record<string, number>),
      },
    });
  } catch (error) {
    console.error("Error fetching cookie consent stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
