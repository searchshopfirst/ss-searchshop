import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperDealerMappingRules, dealers } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const mappingsResult = await db.execute(sql`
      SELECT 
        sdmr.id,
        sdmr.rule_name as "ruleName",
        sdmr.source_field as "sourceField",
        sdmr.match_type as "matchType",
        sdmr.match_value as "matchValue",
        sdmr.dealer_id as "dealerId",
        d.name as "dealerName",
        sdmr.priority,
        sdmr.is_active as "isActive",
        sdmr.notes,
        sdmr.last_applied_at as "lastAppliedAt",
        sdmr.created_at as "createdAt",
        sdmr.updated_at as "updatedAt",
        COALESCE(
          (SELECT COUNT(*) 
           FROM vehicles v 
           WHERE v.dealer_id = sdmr.dealer_id 
             AND v.scraper_name IS NOT NULL 
             AND v.scraper_name != ''), 
          0
        )::int as "vehicleCount"
      FROM scraper_dealer_mapping_rules sdmr
      LEFT JOIN dealers d ON d.id = sdmr.dealer_id
      ORDER BY sdmr.priority DESC, sdmr.created_at DESC
      LIMIT 100
    `);

    const mappings = mappingsResult.rows || [];

    return NextResponse.json({ rules: mappings });
  } catch (error) {
    console.error("Get mapping rules error:", error);
    return NextResponse.json({ rules: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [mapping] = await db
      .insert(scraperDealerMappingRules)
      .values({
        ruleName: body.ruleName,
        sourceField: body.sourceField,
        matchType: body.matchType,
        matchValue: body.matchValue,
        dealerId: body.dealerId,
        priority: body.priority || 10,
        isActive: body.isActive ?? true,
        notes: body.notes || null,
      })
      .returning();

    // Fetch the dealer name for the response
    const [dealer] = await db
      .select({ name: dealers.name })
      .from(dealers)
      .where(eq(dealers.id, mapping.dealerId));

    return NextResponse.json({ 
      rule: { 
        ...mapping,
        dealerName: dealer?.name || null,
      } 
    }, { status: 201 });
  } catch (error) {
    console.error("Create mapping rule error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
