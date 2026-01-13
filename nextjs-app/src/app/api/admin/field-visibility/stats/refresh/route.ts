import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility, vehicles, vehicleExtendedAttributes, attributeDefinitions, statsCache } from "@/lib/db/schema";
import { sql, eq, and, or, isNull, isNotNull } from "drizzle-orm";

async function calculateFieldVisibilityStats() {
  const verticalCounts = await db
    .select({
      vertical: vehicles.vertical,
      count: sql<number>`COUNT(*)::int`
    })
    .from(vehicles)
    .where(or(
      eq(vehicles.status, 'In Stock'),
      isNull(vehicles.status)
    ))
    .groupBy(vehicles.vertical);

  const counts: Record<string, number> = {};
  verticalCounts.forEach(row => {
    if (row.vertical) {
      counts[row.vertical] = row.count;
    }
  });

  const fieldStats: Record<string, Record<string, { count: number; percentage: number }>> = {};
  
  const fields = await db.query.fieldVisibility.findMany();
  
  for (const field of fields) {
    fieldStats[field.id] = {};
    
    const verticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
    
    for (const vertical of verticals) {
      const totalVehicles = counts[vertical] || 0;
      
      if (totalVehicles === 0) {
        fieldStats[field.id][vertical] = { count: 0, percentage: 0 };
        continue;
      }
      
      try {
        let count = 0;
        
        if (field.isCustomField) {
          const result = await db
            .select({ count: sql<number>`COUNT(DISTINCT ${vehicleExtendedAttributes.vehicleId})::int` })
            .from(vehicleExtendedAttributes)
            .innerJoin(vehicles, eq(vehicleExtendedAttributes.vehicleId, vehicles.id))
            .innerJoin(attributeDefinitions, eq(vehicleExtendedAttributes.attributeId, attributeDefinitions.id))
            .where(and(
              eq(vehicles.vertical, vertical),
              or(
                eq(vehicles.status, 'In Stock'),
                isNull(vehicles.status)
              ),
              eq(attributeDefinitions.name, field.fieldName),
              isNotNull(vehicleExtendedAttributes.value),
              sql`COALESCE(${vehicleExtendedAttributes.value}, '') != ''`
            ));
          count = result[0]?.count || 0;
        } else {
          const quotedFieldName = `"${field.fieldName.replace(/"/g, '""')}"`;
          const result = await db
            .select({ count: sql<number>`COUNT(*)::int` })
            .from(vehicles)
            .where(and(
              eq(vehicles.vertical, vertical),
              or(
                eq(vehicles.status, 'In Stock'),
                isNull(vehicles.status)
              ),
              sql.raw(`${quotedFieldName} IS NOT NULL AND COALESCE(${quotedFieldName}::text, '') != ''`)
            ));
          count = result[0]?.count || 0;
        }
        
        const percentage = totalVehicles > 0 ? Math.round((count / totalVehicles) * 100) : 0;
        fieldStats[field.id][vertical] = { count, percentage };
      } catch (error: any) {
        fieldStats[field.id][vertical] = { count: 0, percentage: 0 };
      }
    }
  }

  return { 
    verticalCounts: counts,
    fieldStats
  };
}

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("Refreshing field visibility stats cache...");
    
    const stats = await calculateFieldVisibilityStats();
    
    await db.insert(statsCache).values({
      cacheKey: 'field_visibility_stats',
      data: stats as any
    }).onConflictDoUpdate({
      target: statsCache.cacheKey,
      set: {
        data: stats as any,
        updatedAt: new Date()
      }
    });
    
    console.log("Field visibility stats cache refreshed successfully");
    
    return NextResponse.json({ 
      message: "Stats cache refreshed successfully",
      stats
    });
  } catch (error: any) {
    console.error("Refresh stats error:", error);
    return NextResponse.json({ 
      error: "Failed to refresh stats cache: " + error.message 
    }, { status: 500 });
  }
}
