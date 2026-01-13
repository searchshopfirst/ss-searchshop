import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { scraperFieldMappings } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

const DEFAULT_FIELD_MAPPINGS = [
  { scraperFieldName: "vin", targetFieldName: "vin", transformationRule: null, notes: "Vehicle Identification Number" },
  { scraperFieldName: "VIN", targetFieldName: "vin", transformationRule: null, notes: "Vehicle Identification Number (alternate case)" },
  { scraperFieldName: "Make", targetFieldName: "make", transformationRule: null, notes: "Vehicle manufacturer" },
  { scraperFieldName: "Model", targetFieldName: "model", transformationRule: null, notes: "Vehicle model name" },
  { scraperFieldName: "Year", targetFieldName: "year", transformationRule: "parseInt", notes: "Vehicle model year" },
  { scraperFieldName: "Body_Style", targetFieldName: "type", transformationRule: null, notes: "Vehicle type/body style" },
  { scraperFieldName: "Stock_Number", targetFieldName: "stockNumber", transformationRule: null, notes: "Dealer stock number" },
  { scraperFieldName: "Price", targetFieldName: "advertisedPrice", transformationRule: "parsePrice", notes: "Advertised sale price" },
  { scraperFieldName: "MSRP", targetFieldName: "retailPrice", transformationRule: "parsePrice", notes: "Manufacturer suggested retail price" },
  { scraperFieldName: "Condition", targetFieldName: "condition", transformationRule: "normalizeCondition", notes: "New/Used condition" },
  { scraperFieldName: "Mileage", targetFieldName: "mileage", transformationRule: "parseMileage", notes: "Odometer reading" },
  { scraperFieldName: "Dealer_City", targetFieldName: "_dealerCity", transformationRule: null, notes: "Used to build location field" },
  { scraperFieldName: "Dealer_State", targetFieldName: "_dealerState", transformationRule: null, notes: "Used to build location field" },
  { scraperFieldName: "Images", targetFieldName: "imageUrls", transformationRule: "parseImages", notes: "Vehicle image URLs" },
  { scraperFieldName: "Description", targetFieldName: "description", transformationRule: null, notes: "Vehicle description" },
  { scraperFieldName: "Title", targetFieldName: "title", transformationRule: null, notes: "Listing title" },
  { scraperFieldName: "Source_URL", targetFieldName: "sourceUrl", transformationRule: null, notes: "Original listing URL" },
  { scraperFieldName: "Exterior_Color", targetFieldName: "exteriorColor", transformationRule: null, notes: "Exterior color" },
  { scraperFieldName: "Interior_Color", targetFieldName: "interiorColor", transformationRule: null, notes: "Interior color" },
  { scraperFieldName: "Fuel_Type", targetFieldName: "fuelType", transformationRule: null, notes: "Fuel type" },
  { scraperFieldName: "Engine", targetFieldName: "engine", transformationRule: null, notes: "Engine specifications" },
  { scraperFieldName: "Transmission", targetFieldName: "transmission", transformationRule: null, notes: "Transmission type" },
  { scraperFieldName: "Drive_Train", targetFieldName: "driveTrain", transformationRule: null, notes: "Drive train type" },
  { scraperFieldName: "Sleeps", targetFieldName: "sleeps", transformationRule: "parseInt", notes: "Number of sleeping positions (RV)" },
  { scraperFieldName: "Length", targetFieldName: "length", transformationRule: null, notes: "Vehicle length" },
  { scraperFieldName: "Features", targetFieldName: "features", transformationRule: "parseArray", notes: "Vehicle features list" },
  { scraperFieldName: "Floorplan", targetFieldName: "floorplan", transformationRule: null, notes: "RV floorplan name" },
];

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const replace = searchParams.get("replace") === "true";

    if (replace) {
      await db.delete(scraperFieldMappings);
    }

    const existingMappings = await db
      .select({ scraperFieldName: scraperFieldMappings.scraperFieldName })
      .from(scraperFieldMappings);
    
    const existingFields = new Set(existingMappings.map(m => m.scraperFieldName));

    const newMappings = DEFAULT_FIELD_MAPPINGS.filter(
      m => !existingFields.has(m.scraperFieldName)
    );

    if (newMappings.length === 0) {
      return NextResponse.json({ 
        success: true, 
        message: "All default mappings already exist",
        created: 0,
        skipped: DEFAULT_FIELD_MAPPINGS.length 
      });
    }

    const inserted = await db
      .insert(scraperFieldMappings)
      .values(newMappings.map(m => ({
        scraperFieldName: m.scraperFieldName,
        targetFieldName: m.targetFieldName,
        targetFieldType: "standard",
        transformationRule: m.transformationRule,
        isRequired: false,
        status: "active" as const,
        notes: m.notes,
      })))
      .returning();

    return NextResponse.json({ 
      success: true, 
      message: `Created ${inserted.length} default field mappings`,
      created: inserted.length,
      skipped: DEFAULT_FIELD_MAPPINGS.length - newMappings.length,
      mappings: inserted.map(m => ({
        id: m.id,
        scraperFieldName: m.scraperFieldName,
        targetFieldName: m.targetFieldName,
        transformationRule: m.transformationRule,
      }))
    });
  } catch (error) {
    console.error("Seed defaults error:", error);
    return NextResponse.json({ 
      error: "Failed to seed default mappings",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ 
    defaults: DEFAULT_FIELD_MAPPINGS,
    count: DEFAULT_FIELD_MAPPINGS.length 
  });
}
