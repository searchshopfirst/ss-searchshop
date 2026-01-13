import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { visitorActivity, visitorSessions, visitorProfiles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

// Lead scoring weights for different activities
const LEAD_SCORE_WEIGHTS = {
  page_view: 1,
  vehicle_view: 5,
  photo_view: 2,
  search: 3,
  filter_use: 2,
  vehicle_saved: 10,
  contact_dealer_click: 25,
  form_submission: 30,
  financing_calculator: 15,
  compare_vehicles: 8,
  page_exit: 0,
  session_end: 0,
};

// Purchase intent thresholds
const INTENT_THRESHOLDS = {
  very_high: 80,
  high: 50,
  medium: 25,
  low: 0,
};

// Buyer stage determination based on behavior
function determineBuyerStage(
  vehicleViews: number,
  searches: number,
  savedVehicles: boolean,
  contactedDealer: boolean,
  usedFinancing: boolean
): string {
  if (contactedDealer) return "decision";
  if (usedFinancing || savedVehicles) return "consideration";
  if (vehicleViews > 3 || searches > 2) return "research";
  return "awareness";
}

function getPurchaseIntent(score: number): string {
  if (score >= INTENT_THRESHOLDS.very_high) return "very_high";
  if (score >= INTENT_THRESHOLDS.high) return "high";
  if (score >= INTENT_THRESHOLDS.medium) return "medium";
  return "low";
}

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
      eventType,
      eventData,
      pagePath,
      pageTitle,
      vertical,
      vehicleId,
      vehicleMake,
      vehicleModel,
      vehiclePrice,
      vehicleYear,
      scrollDepth,
      timeOnPage,
      photoViewCount,
    } = body;

    if (!visitorId || !sessionId || !eventType) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get session by sessionId string (not the record id)
    const session = await db
      .select()
      .from(visitorSessions)
      .where(eq(visitorSessions.sessionId, sessionId))
      .limit(1);

    if (session.length === 0) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    const sessionRecord = session[0];

    // Insert activity record
    await db.insert(visitorActivity).values({
      sessionId: sessionRecord.id,
      visitorId,
      eventType,
      eventData: eventData ? JSON.stringify(eventData) : null,
      pagePath,
      pageTitle,
      vertical,
      vehicleId,
      vehicleMake,
      vehicleModel,
      vehiclePrice,
      vehicleYear,
      scrollDepth,
      timeOnPage,
      photoViewCount,
      timestamp: new Date(),
    });

    // Calculate score increment
    const scoreIncrement = LEAD_SCORE_WEIGHTS[eventType as keyof typeof LEAD_SCORE_WEIGHTS] || 0;

    // Update session metrics based on event type
    const sessionUpdates: Record<string, unknown> = {
      lastActivityAt: new Date(),
      updatedAt: new Date(),
      leadScore: sql`${visitorSessions.leadScore} + ${scoreIncrement}`,
    };

    if (eventType === "page_view") {
      sessionUpdates.pageViews = sql`${visitorSessions.pageViews} + 1`;
    }
    if (eventType === "vehicle_view") {
      sessionUpdates.vehicleViews = sql`${visitorSessions.vehicleViews} + 1`;
    }
    if (eventType === "search") {
      sessionUpdates.searchCount = sql`${visitorSessions.searchCount} + 1`;
    }
    if (eventType === "filter_use") {
      sessionUpdates.usedFilters = true;
    }
    if (eventType === "compare_vehicles") {
      sessionUpdates.usedCompare = true;
    }
    if (eventType === "financing_calculator") {
      sessionUpdates.viewedFinancing = true;
    }
    if (eventType === "vehicle_saved") {
      sessionUpdates.savedVehicle = true;
    }
    if (eventType === "contact_dealer_click") {
      sessionUpdates.clickedContactDealer = true;
    }
    if (scrollDepth && scrollDepth > (sessionRecord.maxScrollDepth || 0)) {
      sessionUpdates.maxScrollDepth = scrollDepth;
    }
    if (eventType === "page_exit" && timeOnPage) {
      sessionUpdates.totalTimeSeconds = sql`${visitorSessions.totalTimeSeconds} + ${timeOnPage}`;
    }

    // Determine purchase intent
    const newScore = (sessionRecord.leadScore || 0) + scoreIncrement;
    sessionUpdates.purchaseIntent = getPurchaseIntent(newScore);

    await db
      .update(visitorSessions)
      .set(sessionUpdates)
      .where(eq(visitorSessions.id, sessionRecord.id));

    // Update visitor profile aggregates
    const profileUpdates: Record<string, unknown> = {
      lastSeenAt: new Date(),
      updatedAt: new Date(),
      lifetimeLeadScore: sql`${visitorProfiles.lifetimeLeadScore} + ${scoreIncrement}`,
    };

    if (eventType === "page_view") {
      profileUpdates.totalPageViews = sql`${visitorProfiles.totalPageViews} + 1`;
    }
    if (eventType === "vehicle_view") {
      profileUpdates.totalVehicleViews = sql`${visitorProfiles.totalVehicleViews} + 1`;
      if (vertical) {
        profileUpdates.preferredVertical = vertical;
      }
    }
    if (eventType === "search") {
      profileUpdates.totalSearches = sql`${visitorProfiles.totalSearches} + 1`;
    }
    if (timeOnPage) {
      profileUpdates.totalTimeOnSite = sql`${visitorProfiles.totalTimeOnSite} + ${timeOnPage}`;
    }

    // Determine buyer stage
    const profile = await db
      .select()
      .from(visitorProfiles)
      .where(eq(visitorProfiles.visitorId, visitorId))
      .limit(1);

    if (profile.length > 0) {
      const p = profile[0];
      const buyerStage = determineBuyerStage(
        (p.totalVehicleViews || 0) + (eventType === "vehicle_view" ? 1 : 0),
        (p.totalSearches || 0) + (eventType === "search" ? 1 : 0),
        eventType === "vehicle_saved" || sessionRecord.savedVehicle || false,
        eventType === "contact_dealer_click" || sessionRecord.clickedContactDealer || false,
        eventType === "financing_calculator" || sessionRecord.viewedFinancing || false
      );
      profileUpdates.buyerStage = buyerStage;
      profileUpdates.purchaseIntent = getPurchaseIntent((p.lifetimeLeadScore || 0) + scoreIncrement);

      await db
        .update(visitorProfiles)
        .set(profileUpdates)
        .where(eq(visitorProfiles.visitorId, visitorId));
    }

    return NextResponse.json({ success: true, scoreIncrement });
  } catch (error) {
    console.error("Failed to track activity:", error);
    return NextResponse.json(
      { error: "Failed to track activity" },
      { status: 500 }
    );
  }
}
