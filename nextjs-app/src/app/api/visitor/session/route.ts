import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { visitorSessions, visitorProfiles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(request: NextRequest) {
  try {
    // Handle empty or malformed request body gracefully
    let body;
    try {
      const text = await request.text();
      if (!text || text.trim() === '') {
        return NextResponse.json(
          { error: "Empty request body" },
          { status: 400 }
        );
      }
      body = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }
    
    const {
      visitorId,
      sessionId,
      startedAt,
      referrer,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      landingPage,
      deviceType,
      browser,
      operatingSystem,
      screenResolution,
    } = body;

    if (!visitorId || !sessionId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get IP address for geolocation (in production, use a geolocation service)
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || 
               request.headers.get("x-real-ip") || 
               "unknown";

    // Use upsert to handle race conditions - insert or update on conflict
    await db
      .insert(visitorSessions)
      .values({
        visitorId,
        sessionId,
        startedAt: new Date(startedAt),
        lastActivityAt: new Date(),
        referrer,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent,
        utmTerm,
        landingPage,
        deviceType,
        browser,
        operatingSystem,
        screenResolution,
        ipAddress: ip,
        pageViews: 0,
        vehicleViews: 0,
        searchCount: 0,
        leadScore: 0,
      })
      .onConflictDoUpdate({
        target: visitorSessions.sessionId,
        set: {
          lastActivityAt: new Date(),
          updatedAt: new Date(),
        },
      });

    // Use upsert for visitor profile as well
    await db
      .insert(visitorProfiles)
      .values({
        visitorId,
        firstSeenAt: new Date(),
        firstReferrer: referrer,
        firstUtmSource: utmSource,
        firstUtmMedium: utmMedium,
        firstUtmCampaign: utmCampaign,
        firstLandingPage: landingPage,
        lastSeenAt: new Date(),
        totalSessions: 1,
        totalPageViews: 0,
        totalVehicleViews: 0,
        totalSearches: 0,
        totalTimeOnSite: 0,
        lifetimeLeadScore: 0,
        hasConverted: false,
        conversionCount: 0,
      })
      .onConflictDoUpdate({
        target: visitorProfiles.visitorId,
        set: {
          lastSeenAt: new Date(),
          lastReferrer: referrer,
          lastUtmSource: utmSource,
          lastUtmMedium: utmMedium,
          lastUtmCampaign: utmCampaign,
          totalSessions: sql`${visitorProfiles.totalSessions} + 1`,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({ success: true, action: "created" });
  } catch (error) {
    console.error("Failed to create visitor session:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const visitorId = searchParams.get("visitorId");

    if (!visitorId) {
      return NextResponse.json(
        { error: "Missing visitorId" },
        { status: 400 }
      );
    }

    const profile = await db
      .select()
      .from(visitorProfiles)
      .where(eq(visitorProfiles.visitorId, visitorId))
      .limit(1);

    if (profile.length === 0) {
      return NextResponse.json({ profile: null });
    }

    return NextResponse.json({ profile: profile[0] });
  } catch (error) {
    console.error("Failed to get visitor profile:", error);
    return NextResponse.json(
      { error: "Failed to get profile" },
      { status: 500 }
    );
  }
}
