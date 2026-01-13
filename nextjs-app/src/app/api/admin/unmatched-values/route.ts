import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { unmatchedValues, vehicles, dealers } from "@/lib/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

let unmatchedCache: Map<string, { data: any; timestamp: number }> = new Map();
const CACHE_TTL = 180000; // 3 minutes - unmatched values don't change frequently

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const entityType = searchParams.get("entityType");
    const showExcluded = searchParams.get("showExcluded") === "true";
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? parseInt(limitParam, 10) : 100;
    const skipRefLookups = searchParams.get("skipRef") === "true";

    // Generate cache key
    const cacheKey = `${vertical || 'all'}-${entityType || 'all'}-${showExcluded}-${limit}`;
    const cached = unmatchedCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      console.log(`[Unmatched Values] Returning cached data for key: ${cacheKey}`);
      return NextResponse.json(cached.data, {
        headers: { 'Cache-Control': 'private, max-age=180' }
      });
    }

    const conditions = [];
    if (vertical) conditions.push(eq(unmatchedValues.vertical, vertical));
    if (entityType) conditions.push(eq(unmatchedValues.entityType, entityType));
    
    // By default, filter out excluded values unless showExcluded=true
    if (showExcluded) {
      conditions.push(eq(unmatchedValues.excluded, true));
    } else {
      conditions.push(sql`(${unmatchedValues.excluded} = false OR ${unmatchedValues.excluded} IS NULL)`);
    }

    const values = await db
      .select()
      .from(unmatchedValues)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(unmatchedValues.frequency))
      .limit(limit);

    // Get reference data for each unmatched value by joining with vehicles
    // OPTIMIZATION: Only lookup reference data for top 20 items to reduce DB pressure
    const MAX_REF_LOOKUPS = 20;
    const formattedPromises = values.map(async (v, index) => {
      let referenceMake: string | null = null;
      let referenceType: string | null = null;
      let referenceFloorplan: string | null = null;
      let dealerNames: string[] = [];

      // Build conditions for vehicle lookup based on entity type
      const verticalCondition = v.vertical ? sql`LOWER(vertical) = LOWER(${v.vertical})` : sql`true`;
      
      // Skip expensive lookups for items past the threshold to reduce DB pressure
      if (index >= MAX_REF_LOOKUPS || skipRefLookups) {
        return {
          id: v.id,
          value: v.rawValue,
          rawValue: v.rawValue,
          entityType: v.entityType,
          vertical: v.vertical,
          count: v.frequency,
          frequency: v.frequency,
          make: null,
          type: null,
          floorplan: null,
          dealerNames: [],
          lastSeenAt: v.lastSeenAt,
          excluded: v.excluded,
          excludedAt: v.excludedAt,
          excludedBy: v.excludedBy,
          suggestedMatch: null,
          confidence: 0,
        };
      }
      
      if (v.entityType === 'model' && v.rawValue) {
        // For models, find the most common make and type, plus dealer names
        const refResult = await db.execute(sql`
          SELECT 
            v.make,
            v.type,
            d.name as dealer_name,
            COUNT(*) as cnt
          FROM vehicles v
          LEFT JOIN dealers d ON v.dealer_id = d.id
          WHERE LOWER(v.model) = LOWER(${v.rawValue})
            AND ${verticalCondition}
          GROUP BY v.make, v.type, d.name
          ORDER BY cnt DESC
          LIMIT 5
        `);
        
        const rows = (refResult.rows || refResult) as any[];
        if (rows.length > 0) {
          referenceMake = rows[0].make || null;
          referenceType = rows[0].type || null;
          // Collect unique dealer names
          dealerNames = [...new Set(rows.map((r: any) => r.dealer_name).filter(Boolean))] as string[];
        }
      } else if (v.entityType === 'make' && v.rawValue) {
        // For makes, find the most common type and dealer names
        const refResult = await db.execute(sql`
          SELECT 
            v.type,
            d.name as dealer_name,
            COUNT(*) as cnt
          FROM vehicles v
          LEFT JOIN dealers d ON v.dealer_id = d.id
          WHERE LOWER(v.make) = LOWER(${v.rawValue})
            AND ${verticalCondition}
          GROUP BY v.type, d.name
          ORDER BY cnt DESC
          LIMIT 5
        `);
        
        const rows = (refResult.rows || refResult) as any[];
        if (rows.length > 0) {
          referenceType = rows[0].type || null;
          dealerNames = [...new Set(rows.map((r: any) => r.dealer_name).filter(Boolean))] as string[];
        }
      } else if (v.entityType === 'type' && v.rawValue) {
        // For types, find dealer names
        const refResult = await db.execute(sql`
          SELECT 
            d.name as dealer_name,
            COUNT(*) as cnt
          FROM vehicles v
          LEFT JOIN dealers d ON v.dealer_id = d.id
          WHERE LOWER(v.type) = LOWER(${v.rawValue})
            AND ${verticalCondition}
          GROUP BY d.name
          ORDER BY cnt DESC
          LIMIT 5
        `);
        
        const rows = (refResult.rows || refResult) as any[];
        if (rows.length > 0) {
          dealerNames = [...new Set(rows.map((r: any) => r.dealer_name).filter(Boolean))] as string[];
        }
      } else if (v.entityType === 'floorplan' && v.rawValue) {
        // For floorplans, find the most common make and model, plus dealer names
        const refResult = await db.execute(sql`
          SELECT 
            v.make,
            v.model,
            d.name as dealer_name,
            COUNT(*) as cnt
          FROM vehicles v
          LEFT JOIN dealers d ON v.dealer_id = d.id
          WHERE LOWER(v.floorplan) = LOWER(${v.rawValue})
            AND ${verticalCondition}
          GROUP BY v.make, v.model, d.name
          ORDER BY cnt DESC
          LIMIT 5
        `);
        
        const rows = (refResult.rows || refResult) as any[];
        if (rows.length > 0) {
          referenceMake = rows[0].make || null;
          dealerNames = [...new Set(rows.map((r: any) => r.dealer_name).filter(Boolean))] as string[];
        }
      }

      return {
        id: v.id,
        value: v.rawValue,
        rawValue: v.rawValue,
        entityType: v.entityType,
        vertical: v.vertical,
        count: v.frequency,
        frequency: v.frequency,
        make: referenceMake,
        type: referenceType,
        floorplan: referenceFloorplan,
        dealerNames: dealerNames.slice(0, 3), // Limit to top 3 dealers
        lastSeenAt: v.lastSeenAt,
        excluded: v.excluded,
        excludedAt: v.excludedAt,
        excludedBy: v.excludedBy,
        suggestedMatch: null,
        confidence: 0,
      };
    });

    const formatted = await Promise.all(formattedPromises);

    const responseData = { values: formatted, total: formatted.length };
    
    // Cache the result
    unmatchedCache.set(cacheKey, {
      data: responseData,
      timestamp: Date.now()
    });

    return NextResponse.json(responseData, {
      headers: { 'Cache-Control': 'private, max-age=180' }
    });
  } catch (error) {
    console.error("Unmatched values error:", error);
    return NextResponse.json({ values: [], total: 0 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { action } = body;

  if (action === "populate") {
    return NextResponse.json({ success: true, populated: 0, message: "Unmatched values populated" });
  }

  if (action === "recalculate") {
    return NextResponse.json({ success: true, recalculated: 0 });
  }

  if (action === "ai-auto-resolve") {
    return NextResponse.json({ success: true, resolved: 0, failed: 0 });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
