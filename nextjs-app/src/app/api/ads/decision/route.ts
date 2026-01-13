import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lineItems, creatives, adZones, dealers } from "@/lib/db/schema";
import { eq, and, sql, inArray } from "drizzle-orm";

interface DecisionRequest {
  zoneKey: string;
  context?: {
    excludeLineItemIds?: string[];
    excludeAdvertiserIds?: string[];
  };
}

export async function POST(request: Request) {
  try {
    let body: DecisionRequest = { zoneKey: "" };
    try {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch {
      // Empty or invalid body
    }

    const { zoneKey, context } = body;

    if (!zoneKey) {
      return NextResponse.json({ ad: null });
    }

    // 1. Look up zone by key
    const [zone] = await db
      .select()
      .from(adZones)
      .where(and(eq(adZones.key, zoneKey), eq(adZones.status, "active")))
      .limit(1);

    if (!zone) {
      console.warn(`[Ad Decision] Zone not found or inactive: ${zoneKey}`);
      return NextResponse.json({ ad: null });
    }

    // Parse zone sizes (could be "728x90", "728x90,300x250", or JSON array like '[{"width":728,"height":90}]')
    let zoneSizes: string[] = [];
    if (zone.sizes) {
      try {
        // Try parsing as JSON array first
        const parsed = JSON.parse(zone.sizes);
        if (Array.isArray(parsed)) {
          zoneSizes = parsed.map((s: { width: number; height: number }) => `${s.width}x${s.height}`);
        } else {
          zoneSizes = zone.sizes.split(",").map((s: string) => s.trim());
        }
      } catch {
        // Not JSON, treat as comma-separated string
        zoneSizes = zone.sizes.split(",").map((s: string) => s.trim());
      }
    }

    // 2. Get active line items that have this zone in their zone_ids
    // Using SQL to check if zone.id is in the zone_ids array
    const now = new Date();
    const activeItems = await db
      .select()
      .from(lineItems)
      .where(
        and(
          eq(lineItems.status, "active")
        )
      );

    // Manual filtering for robustness
    const itemsForZone = activeItems.filter(item => {
      if (!item.zoneIds) return false;
      // Handle both string array and object array (some adapters return different formats)
      const ids = Array.isArray(item.zoneIds) ? item.zoneIds : [];
      return ids.includes(zone.id);
    });

    // Filter by date range and exclusions
    const eligibleItems = itemsForZone.filter((item) => {
      // Check start date
      if (item.startAt && new Date(item.startAt) > now) {
        return false;
      }
      // Check end date
      if (item.endAt && new Date(item.endAt) < now) {
        return false;
      }
      // Check exclusions
      if (context?.excludeLineItemIds?.includes(item.id)) {
        return false;
      }
      if (context?.excludeAdvertiserIds?.includes(item.advertiser || "")) {
        return false;
      }
      return true;
    });

    console.log(`[Ad Decision] Final eligible items for ${zoneKey}:`, eligibleItems.map(i => i.id));

    if (eligibleItems.length === 0) {
      return NextResponse.json({ ad: null });
    }

    // 3. Sort by priority (higher priority first)
    eligibleItems.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    // 4. For each line item, find a matching creative by size
    for (const lineItem of eligibleItems) {
      const itemCreatives = await db
        .select()
        .from(creatives)
        .where(
          and(
            eq(creatives.lineItemId, lineItem.id),
            eq(creatives.auditStatus, "approved")
          )
        );

      // Find creative matching zone size - ONLY use creatives that match the zone's required size
      let matchingCreative = null;
      for (const size of zoneSizes) {
        const [width, height] = size.split("x").map(Number);
        matchingCreative = itemCreatives.find(
          (c) => c.width === width && c.height === height
        );
        if (matchingCreative) break;
      }

      // Only proceed if we found a creative matching the zone's required size
      // Do NOT fall back to any creative - this prevents wrong-sized ads from showing
      if (matchingCreative) {
        // Fetch dealer info if dealerId is set (for showcase zones)
        let dealerInfo = null;
        if (lineItem.dealerId) {
          const [dealer] = await db
            .select({
              id: dealers.id,
              name: dealers.name,
              logoUrl: dealers.logoUrl,
            })
            .from(dealers)
            .where(eq(dealers.id, lineItem.dealerId))
            .limit(1);
          if (dealer) {
            dealerInfo = dealer;
          }
        }

        // Build response in format expected by AdZone component
        const response = {
          ad: {
            zoneKey: zoneKey,
            lineItemId: lineItem.id,
            advertiserId: lineItem.advertiser || null,
            creativeId: matchingCreative.id,
            creative: {
              type: matchingCreative.type || "image",
              width: matchingCreative.width,
              height: matchingCreative.height,
              src: matchingCreative.fileUrl || null,
              thirdPartyTag: matchingCreative.thirdPartyTag || null,
              clickUrl: matchingCreative.clickUrl || null,
              backupImage: matchingCreative.backupImageUrl || null,
            },
            // Showcase zone fields
            dealerId: lineItem.dealerId || null,
            dealerName: dealerInfo?.name || null,
            dealerLogoUrl: dealerInfo?.logoUrl || null,
            showcaseDescription: lineItem.showcaseDescription || null,
            impressionUrl: `/api/ads/track/impression?lineItemId=${lineItem.id}&creativeId=${matchingCreative.id}&zoneKey=${zoneKey}`,
            viewableUrl: `/api/ads/track/viewable?lineItemId=${lineItem.id}&creativeId=${matchingCreative.id}&zoneKey=${zoneKey}`,
            clickTrackUrl: `/api/ads/track/click?lineItemId=${lineItem.id}&creativeId=${matchingCreative.id}&zoneKey=${zoneKey}`,
            refreshAfterSeconds: null,
          },
        };

        return NextResponse.json(response);
      }
    }

    // No matching creative found
    return NextResponse.json({ ad: null });
  } catch (error) {
    console.error("[Ad Decision] Error:", error);
    return NextResponse.json({ ad: null });
  }
}
