import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility, fieldVisibilitySyncMetadata, attributeDefinitions } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const vehicleFieldDefinitions = [
      { fieldName: 'id', displayLabel: 'Vehicle ID', category: 'System', exclude: true },
      { fieldName: 'dealer_id', displayLabel: 'Dealer ID', category: 'System', exclude: true },
      { fieldName: 'status', displayLabel: 'Status', category: 'System', exclude: true },
      { fieldName: 'sold_date', displayLabel: 'Sold Date', category: 'System', exclude: true },
      { fieldName: 'created_at', displayLabel: 'Created At', category: 'System', exclude: true },
      { fieldName: 'updated_at', displayLabel: 'Updated At', category: 'System', exclude: true },
      { fieldName: 'views', displayLabel: 'View Count', category: 'System', exclude: true },
      { fieldName: 'saves', displayLabel: 'Save Count', category: 'System', exclude: true },
      { fieldName: 'search_vector', displayLabel: 'Search Vector', category: 'System', exclude: true },
      
      { fieldName: 'vertical', displayLabel: 'Vertical', category: 'General Information', order: 1 },
      { fieldName: 'title', displayLabel: 'Title', category: 'General Information', order: 2 },
      { fieldName: 'type', displayLabel: 'Type', category: 'General Information', order: 3 },
      { fieldName: 'stock_number', displayLabel: 'Stock Number', category: 'General Information', order: 4 },
      { fieldName: 'condition', displayLabel: 'Condition', category: 'General Information', order: 5 },
      { fieldName: 'year', displayLabel: 'Year', category: 'General Information', order: 6 },
      { fieldName: 'make', displayLabel: 'Make', category: 'General Information', order: 7 },
      { fieldName: 'model', displayLabel: 'Model', category: 'General Information', order: 8 },
      { fieldName: 'floorplan', displayLabel: 'Floorplan', category: 'General Information', order: 9 },
      { fieldName: 'trim', displayLabel: 'Trim', category: 'General Information', order: 10 },
      { fieldName: 'mileage', displayLabel: 'Mileage', category: 'General Information', order: 11 },
      
      { fieldName: 'rv_type_id', displayLabel: 'RV Type (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'rv_make_id', displayLabel: 'RV Make (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'rv_model_id', displayLabel: 'RV Model (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'rv_floorplan_id', displayLabel: 'RV Floorplan (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'boat_type_id', displayLabel: 'Boat Type (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'boat_make_id', displayLabel: 'Boat Make (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'boat_model_id', displayLabel: 'Boat Model (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'cycle_type_id', displayLabel: 'Cycle Type (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'cycle_make_id', displayLabel: 'Cycle Make (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'cycle_model_id', displayLabel: 'Cycle Model (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'atv_type_id', displayLabel: 'ATV Type (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'atv_make_id', displayLabel: 'ATV Make (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'atv_model_id', displayLabel: 'ATV Model (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'auto_type_id', displayLabel: 'Auto Type (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'auto_make_id', displayLabel: 'Auto Make (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'auto_model_id', displayLabel: 'Auto Model (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'snowmobile_type_id', displayLabel: 'Snowmobile Type (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'snowmobile_make_id', displayLabel: 'Snowmobile Make (Normalized)', category: 'Internal Fields', exclude: true },
      { fieldName: 'snowmobile_model_id', displayLabel: 'Snowmobile Model (Normalized)', category: 'Internal Fields', exclude: true },
      
      { fieldName: 'price', displayLabel: 'Price', category: 'Pricing', order: 1 },
      { fieldName: 'retail_price', displayLabel: 'Retail Price', category: 'Pricing', order: 2 },
      { fieldName: 'advertised_price', displayLabel: 'Advertised Price', category: 'Pricing', order: 3 },
      { fieldName: 'invoice_price', displayLabel: 'Invoice Price', category: 'Pricing', order: 4 },
      { fieldName: 'msrp', displayLabel: 'MSRP', category: 'Pricing', order: 5 },
      { fieldName: 'sticker_price', displayLabel: 'Sticker Price', category: 'Pricing', order: 6 },
      
      { fieldName: 'vin', displayLabel: 'VIN', category: 'Identification', order: 1 },
      { fieldName: 'model_code', displayLabel: 'Model Code', category: 'Identification', order: 2 },
      
      { fieldName: 'length', displayLabel: 'Length', category: 'Dimensions', order: 1 },
      { fieldName: 'width', displayLabel: 'Width', category: 'Dimensions', order: 2 },
      { fieldName: 'interior_height', displayLabel: 'Interior Height', category: 'Dimensions', order: 3 },
      { fieldName: 'exterior_height', displayLabel: 'Exterior Height', category: 'Dimensions', order: 4 },
      { fieldName: 'seat_height', displayLabel: 'Seat Height', category: 'Dimensions', order: 5 },
      { fieldName: 'ground_clearance', displayLabel: 'Ground Clearance', category: 'Dimensions', order: 6 },
      { fieldName: 'wheelbase', displayLabel: 'Wheelbase', category: 'Dimensions', order: 7 },
      { fieldName: 'weight', displayLabel: 'Weight', category: 'Dimensions', order: 8 },
      
      { fieldName: 'sleeps', displayLabel: 'Sleeps', category: 'Capacity & Interior', order: 1 },
      { fieldName: 'doors', displayLabel: 'Doors', category: 'Capacity & Interior', order: 2 },
      
      { fieldName: 'engine', displayLabel: 'Engine', category: 'Engine / Powertrain / Performance', order: 1 },
      { fieldName: 'engine_type', displayLabel: 'Engine Type', category: 'Engine / Powertrain / Performance', order: 2 },
      { fieldName: 'engine_description', displayLabel: 'Engine Description', category: 'Engine / Powertrain / Performance', order: 3 },
      { fieldName: 'engine_cc', displayLabel: 'Engine CC', category: 'Engine / Powertrain / Performance', order: 4 },
      { fieldName: 'horsepower', displayLabel: 'Horsepower', category: 'Engine / Powertrain / Performance', order: 5 },
      { fieldName: 'transmission', displayLabel: 'Transmission', category: 'Engine / Powertrain / Performance', order: 6 },
      { fieldName: 'drive_train', displayLabel: 'Drive Train', category: 'Engine / Powertrain / Performance', order: 7 },
      { fieldName: 'drive', displayLabel: 'Drive', category: 'Engine / Powertrain / Performance', order: 8 },
      { fieldName: 'starter', displayLabel: 'Starter', category: 'Engine / Powertrain / Performance', order: 9 },
      { fieldName: 'fuel_type', displayLabel: 'Fuel Type', category: 'Engine / Powertrain / Performance', order: 10 },
      { fieldName: 'mpg_city', displayLabel: 'MPG City', category: 'Engine / Powertrain / Performance', order: 11 },
      { fieldName: 'mpg_highway', displayLabel: 'MPG Highway', category: 'Engine / Powertrain / Performance', order: 12 },
      
      { fieldName: 'interior_color', displayLabel: 'Interior Color', category: 'Colors', order: 1 },
      { fieldName: 'exterior_color', displayLabel: 'Exterior Color', category: 'Colors', order: 2 },
      
      { fieldName: 'description', displayLabel: 'Description', category: 'Features', order: 1 },
      { fieldName: 'features', displayLabel: 'Features', category: 'Features', order: 2 },
      { fieldName: 'standard_features', displayLabel: 'Standard Features', category: 'Features', order: 3 },
      { fieldName: 'optional_features', displayLabel: 'Optional Features', category: 'Features', order: 4 },
      
      { fieldName: 'image_urls', displayLabel: 'Image URLs', category: 'Media & Marketing', order: 1 },
      { fieldName: 'video_link', displayLabel: 'Video Link', category: 'Media & Marketing', order: 2 },
      { fieldName: 'video_embed_code', displayLabel: 'Video Embed Code', category: 'Media & Marketing', order: 3 },
      { fieldName: 'inventory_url', displayLabel: 'Inventory URL', category: 'Media & Marketing', order: 4 },
      
      { fieldName: 'oem_certified', displayLabel: 'OEM Certified', category: 'Special Attributes', order: 1 },
      { fieldName: 'carfax_highlights', displayLabel: 'CARFAX Highlights', category: 'Special Attributes', order: 2 },
      
      { fieldName: 'location', displayLabel: 'Location', category: 'Location & Dealer', order: 1 },
      { fieldName: 'inventory_since', displayLabel: 'Inventory Since', category: 'Location & Dealer', order: 2 },
      
      { fieldName: 'featured', displayLabel: 'Featured', category: 'Marketing Flags', order: 1 },
      { fieldName: 'home_delivery', displayLabel: 'Home Delivery', category: 'Marketing Flags', order: 2 },
    ];

    const existingFields = await db.query.fieldVisibility.findMany();
    const existingFieldNames = new Set(existingFields.map(f => f.fieldName));

    const excludedFieldNames = vehicleFieldDefinitions
      .filter(f => f.exclude)
      .map(f => f.fieldName);

    let deletedCount = 0;
    for (const excludedFieldName of excludedFieldNames) {
      if (existingFieldNames.has(excludedFieldName)) {
        await db.delete(fieldVisibility)
          .where(eq(fieldVisibility.fieldName, excludedFieldName));
        deletedCount++;
      }
    }

    let addedCount = 0;
    for (const fieldDef of vehicleFieldDefinitions) {
      if (fieldDef.exclude) continue;
      if (existingFieldNames.has(fieldDef.fieldName)) continue;

      await db.insert(fieldVisibility).values({
        fieldName: fieldDef.fieldName,
        displayLabel: fieldDef.displayLabel,
        fieldCategory: fieldDef.category,
        fieldOrder: fieldDef.order || 0,
        description: null,
        enabledForRv: true,
        enabledForBoat: true,
        enabledForCycle: true,
        enabledForAtv: true,
        enabledForAuto: true,
        enabledForSnowmobile: true,
        isCustomField: false,
        isCoreField: true,
      });
      
      addedCount++;
    }

    const allCoreFieldNames = new Set(vehicleFieldDefinitions.map(f => f.fieldName));
    
    let orphanedCount = 0;
    for (const existingField of existingFields) {
      if (existingField.isCoreField && !allCoreFieldNames.has(existingField.fieldName)) {
        await db.delete(fieldVisibility)
          .where(eq(fieldVisibility.id, existingField.id));
        orphanedCount++;
      }
    }
    
    let extendedAddedCount = 0;
    let skippedDuplicates = 0;
    
    try {
      const extendedAttributes = await db.query.attributeDefinitions.findMany();
      
      for (const attr of extendedAttributes) {
        const conflictsWithCore = Array.from(allCoreFieldNames).some(
          coreName => coreName.toLowerCase() === attr.name.toLowerCase()
        );
        if (conflictsWithCore) {
          skippedDuplicates++;
          continue;
        }
        
        if (existingFieldNames.has(attr.name)) continue;

        await db.insert(fieldVisibility).values({
          fieldName: attr.name,
          displayLabel: attr.label || attr.name,
          fieldCategory: 'Other',
          fieldOrder: 0,
          description: attr.description,
          enabledForRv: true,
          enabledForBoat: true,
          enabledForCycle: true,
          enabledForAtv: true,
          enabledForAuto: true,
          enabledForSnowmobile: true,
          isCustomField: true,
          isCoreField: false,
        });
        
        extendedAddedCount++;
      }
    } catch (e) {
      console.log("No extended attributes found");
    }

    const totalAdded = addedCount + extendedAddedCount;
    const finalCount = await db.select({ count: sql<number>`count(*)` })
      .from(fieldVisibility);

    try {
      await db
        .insert(fieldVisibilitySyncMetadata)
        .values({ id: 1, lastSyncedAt: new Date() })
        .onConflictDoUpdate({
          target: fieldVisibilitySyncMetadata.id,
          set: { lastSyncedAt: new Date() }
        });
    } catch (e) {
      console.log("Sync metadata table might not exist");
    }

    return NextResponse.json({ 
      success: true,
      message: `Sync complete. Added ${addedCount} core fields, ${extendedAddedCount} extended attributes, removed ${deletedCount} excluded + ${orphanedCount} orphaned fields (${skippedDuplicates} duplicates skipped).`,
      totalFields: finalCount[0]?.count || 0,
      addedCoreFields: addedCount,
      addedExtendedAttributes: extendedAddedCount,
      deletedCount,
      orphanedCount,
      skippedDuplicates,
      existingCount: existingFields.length,
      syncedAt: new Date().toISOString()
    });
  } catch (error: any) {
    console.error("Sync error:", error);
    return NextResponse.json({ error: "Sync failed: " + error.message }, { status: 500 });
  }
}
