import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehicles, scraperDealerMappingRules } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("[apply-all-mappings] Starting to apply all mapping rules...");

    const allRules = await db
      .select()
      .from(scraperDealerMappingRules)
      .where(eq(scraperDealerMappingRules.isActive, true))
      .orderBy(desc(scraperDealerMappingRules.priority));

    console.log(`[apply-all-mappings] Found ${allRules.length} active mapping rules`);

    let totalUpdated = 0;
    const ruleResults: { ruleName: string; matchValue: string; vehiclesUpdated: number }[] = [];

    for (const rule of allRules) {
      if (rule.sourceField !== "Dealer_Name" || !rule.dealerId) {
        console.log(`[apply-all-mappings] Skipping rule ${rule.id} - sourceField: ${rule.sourceField}, dealerId: ${rule.dealerId}`);
        continue;
      }

      let result;
      const matchType = rule.matchType || "exact";
      
      if (matchType === "exact" || matchType === "equals") {
        result = await db.execute(sql`
          UPDATE vehicles 
          SET dealer_id = ${rule.dealerId}, is_active = true, status = 'In Stock'
          WHERE dealer_id IS NULL
            AND scraper_name IS NOT NULL
            AND raw_api_data->>'Dealer_Name' = ${rule.matchValue}
        `);
      } else if (matchType === "contains") {
        result = await db.execute(sql`
          UPDATE vehicles 
          SET dealer_id = ${rule.dealerId}, is_active = true, status = 'In Stock'
          WHERE dealer_id IS NULL
            AND scraper_name IS NOT NULL
            AND raw_api_data->>'Dealer_Name' ILIKE ${'%' + rule.matchValue + '%'}
        `);
      } else if (matchType === "starts_with") {
        result = await db.execute(sql`
          UPDATE vehicles 
          SET dealer_id = ${rule.dealerId}, is_active = true, status = 'In Stock'
          WHERE dealer_id IS NULL
            AND scraper_name IS NOT NULL
            AND raw_api_data->>'Dealer_Name' ILIKE ${rule.matchValue + '%'}
        `);
      } else if (matchType === "ends_with") {
        result = await db.execute(sql`
          UPDATE vehicles 
          SET dealer_id = ${rule.dealerId}, is_active = true, status = 'In Stock'
          WHERE dealer_id IS NULL
            AND scraper_name IS NOT NULL
            AND raw_api_data->>'Dealer_Name' ILIKE ${'%' + rule.matchValue}
        `);
      } else if (matchType === "regex") {
        result = await db.execute(sql`
          UPDATE vehicles 
          SET dealer_id = ${rule.dealerId}, is_active = true, status = 'In Stock'
          WHERE dealer_id IS NULL
            AND scraper_name IS NOT NULL
            AND raw_api_data->>'Dealer_Name' ~ ${rule.matchValue}
        `);
      }

      const updatedCount = (result as any)?.rowCount || 0;
      totalUpdated += updatedCount;
      
      ruleResults.push({
        ruleName: rule.ruleName || rule.matchValue,
        matchValue: rule.matchValue,
        vehiclesUpdated: updatedCount
      });

      console.log(`[apply-all-mappings] Rule "${rule.matchValue}": updated ${updatedCount} vehicles`);
    }

    const unmappedResult = await db.execute(sql`
      SELECT COUNT(*) as count 
      FROM vehicles 
      WHERE dealer_id IS NULL 
        AND scraper_name IS NOT NULL
    `);
    const unmappedCount = (unmappedResult as any).rows?.[0]?.count || 0;

    console.log(`[apply-all-mappings] Completed. Total updated: ${totalUpdated}, Still unmapped: ${unmappedCount}`);

    return NextResponse.json({
      success: true,
      totalUpdated,
      rulesApplied: ruleResults.length,
      ruleResults,
      remainingUnmapped: Number(unmappedCount)
    });
  } catch (error) {
    console.error("[apply-all-mappings] Error:", error);
    return NextResponse.json({ 
      error: "Failed to apply mappings",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const unmappedResult = await db.execute(sql`
      SELECT COUNT(*) as count 
      FROM vehicles 
      WHERE dealer_id IS NULL 
        AND scraper_name IS NOT NULL
    `);

    const mappedResult = await db.execute(sql`
      SELECT COUNT(*) as count 
      FROM vehicles 
      WHERE dealer_id IS NOT NULL 
        AND scraper_name IS NOT NULL
    `);

    const rulesCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(scraperDealerMappingRules)
      .where(eq(scraperDealerMappingRules.isActive, true));

    return NextResponse.json({
      unmappedVehicles: Number((unmappedResult as any).rows?.[0]?.count) || 0,
      mappedVehicles: Number((mappedResult as any).rows?.[0]?.count) || 0,
      activeRules: rulesCount[0]?.count || 0
    });
  } catch (error) {
    console.error("[apply-all-mappings] GET Error:", error);
    return NextResponse.json({ error: "Failed to get status" }, { status: 500 });
  }
}
