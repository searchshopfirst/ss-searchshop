import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

function classifyVertical(apiVertical: string, typeMain: string, make: string): string {
  const typeLower = (typeMain || '').toLowerCase();
  const makeLower = (make || '').toLowerCase();
  const verticalLower = (apiVertical || '').toLowerCase();
  
  if (!apiVertical) return 'rv';
  
  if (verticalLower === 'rv') return 'rv';
  if (verticalLower === 'auto') return 'auto';
  if (verticalLower === 'boat') return 'boat';
  if (verticalLower === 'cycle') return 'cycle';
  if (verticalLower === 'atv') return 'atv';
  if (verticalLower === 'snowmobile') return 'snowmobile';
  
  if (verticalLower.includes('atv') && verticalLower.includes('boat') && verticalLower.includes('cycle')) {
    const cycleTypes = ['cruiser', 'standard', 'touring', 'adventure', 'dual sport', 'super sport', 
                        'motorcycle', 'scooter', '3-wheel', 'sport', 'naked', 'sportbike'];
    const atvTypes = ['utility', 'side by side', 'off-road', 'youth', 'atv', '2-passenger', '3-passenger'];
    const boatTypes = ['pontoon', 'bowrider', 'deck boat', 'fishing', 'ski', 'wakeboard', 'cruiser boat'];
    const snowmobileTypes = ['snowmobile', 'trail', 'crossover', 'mountain'];
    
    for (const t of cycleTypes) {
      if (typeLower.includes(t)) return 'cycle';
    }
    for (const t of atvTypes) {
      if (typeLower.includes(t)) return 'atv';
    }
    for (const t of boatTypes) {
      if (typeLower.includes(t)) return 'boat';
    }
    for (const t of snowmobileTypes) {
      if (typeLower.includes(t)) return 'snowmobile';
    }
    
    const boatManufacturers = ['sea ray', 'bayliner', 'boston whaler', 'grady-white', 'chaparral', 
                               'cobalt', 'nautique', 'malibu', 'mastercraft', 'regal', 'barletta'];
    for (const m of boatManufacturers) {
      if (makeLower.includes(m)) return 'boat';
    }
    
    if (makeLower.includes('can-am') || makeLower.includes('polaris') || makeLower.includes('arctic cat')) return 'atv';
    
    const cycleManufacturers = ['harley-davidson', 'harley', 'indian', 'ducati', 'triumph', 'ktm', 'aprilia', 'vespa'];
    for (const m of cycleManufacturers) {
      if (makeLower.includes(m)) return 'cycle';
    }
    
    return 'atv';
  }
  
  return 'rv';
}

export async function GET(request: NextRequest) {
  try {
    const simpleVerticals = await db.execute(sql`
      SELECT 
        raw_api_data->>'_vertical' as api_vertical,
        COUNT(*)::int as count
      FROM vehicles 
      WHERE scraper_name = 'Scraper API'
        AND raw_api_data->>'_vertical' IN ('Auto', 'Boat', 'Cycle')
        AND LOWER(vertical) = 'rv'
      GROUP BY raw_api_data->>'_vertical'
    `);
    
    const multiVertical = await db.execute(sql`
      SELECT COUNT(*)::int as count
      FROM vehicles 
      WHERE scraper_name = 'Scraper API'
        AND raw_api_data->>'_vertical' = 'ATV, Boat, Snowmobile, Cycle'
        AND LOWER(vertical) = 'rv'
    `);
    
    const data = [
      ...simpleVerticals.rows,
      { api_vertical: 'ATV, Boat, Snowmobile, Cycle (multi)', count: multiVertical.rows[0]?.count || 0 }
    ];
    
    const total = data.reduce((sum: number, row: any) => sum + (row.count || 0), 0);
    
    return NextResponse.json({
      success: true,
      message: "Vehicles needing vertical repair",
      total,
      data
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { dryRun = true, batchSize = 100, category = 'auto' } = await request.json().catch(() => ({}));
    
    let misclassifiedVehicles;
    
    if (category === 'auto') {
      misclassifiedVehicles = await db.execute(sql`
        SELECT id, raw_api_data->>'_vertical' as api_vertical,
               raw_api_data->>'Type (Main)' as type_main, raw_api_data->>'Make' as make
        FROM vehicles 
        WHERE scraper_name = 'Scraper API' AND raw_api_data->>'_vertical' = 'Auto' AND LOWER(vertical) = 'rv'
        LIMIT 5000
      `);
    } else if (category === 'boat') {
      misclassifiedVehicles = await db.execute(sql`
        SELECT id, raw_api_data->>'_vertical' as api_vertical,
               raw_api_data->>'Type (Main)' as type_main, raw_api_data->>'Make' as make
        FROM vehicles 
        WHERE scraper_name = 'Scraper API' AND raw_api_data->>'_vertical' = 'Boat' AND LOWER(vertical) = 'rv'
        LIMIT 5000
      `);
    } else if (category === 'multi') {
      misclassifiedVehicles = await db.execute(sql`
        SELECT id, raw_api_data->>'_vertical' as api_vertical,
               raw_api_data->>'Type (Main)' as type_main, raw_api_data->>'Make' as make
        FROM vehicles 
        WHERE scraper_name = 'Scraper API' AND raw_api_data->>'_vertical' = 'ATV, Boat, Snowmobile, Cycle' AND LOWER(vertical) = 'rv'
        LIMIT 5000
      `);
    } else {
      return NextResponse.json({ success: false, error: "Invalid category. Use: auto, boat, or multi" }, { status: 400 });
    }
    
    const vehiclesToFix = misclassifiedVehicles.rows as Array<{
      id: string;
      api_vertical: string;
      type_main: string;
      make: string;
    }>;
    
    const stats: Record<string, number> = {};
    let processed = 0;
    
    if (dryRun) {
      for (const v of vehiclesToFix) {
        const correctVertical = classifyVertical(v.api_vertical, v.type_main, v.make);
        stats[correctVertical] = (stats[correctVertical] || 0) + 1;
      }
      
      return NextResponse.json({
        success: true,
        dryRun: true,
        totalToFix: vehiclesToFix.length,
        breakdown: stats,
        message: "Dry run complete. Pass dryRun: false to apply changes."
      });
    }
    
    for (let i = 0; i < vehiclesToFix.length; i += batchSize) {
      const batch = vehiclesToFix.slice(i, i + batchSize);
      
      for (const v of batch) {
        const correctVertical = classifyVertical(v.api_vertical, v.type_main, v.make);
        
        await db.update(vehicles)
          .set({ 
            vertical: correctVertical,
            rvTypeId: null,
            rvMakeId: null,
            rvModelId: null,
            rvFloorplanId: null,
            boatTypeId: null,
            boatMakeId: null,
            boatModelId: null,
            cycleTypeId: null,
            cycleMakeId: null,
            cycleModelId: null,
            atvTypeId: null,
            atvMakeId: null,
            atvModelId: null,
            autoTypeId: null,
            autoMakeId: null,
            autoModelId: null,
            snowmobileTypeId: null,
            snowmobileMakeId: null,
            snowmobileModelId: null,
          })
          .where(eq(vehicles.id, v.id));
        
        stats[correctVertical] = (stats[correctVertical] || 0) + 1;
        processed++;
      }
    }
    
    return NextResponse.json({
      success: true,
      dryRun: false,
      totalFixed: processed,
      breakdown: stats,
      message: `Successfully repaired ${processed} vehicles. Run normalization next to assign type/make/model IDs.`
    });
  } catch (error: any) {
    console.error("[REPAIR] Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
