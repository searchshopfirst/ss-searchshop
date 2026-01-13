import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperFieldMappings } from "@/lib/db/schema";

const KNOWN_SCRAPER_FIELDS = [
  "vin", "VIN", "Make", "Model", "Year", "Body_Style", "Stock_Number", 
  "Price", "MSRP", "Condition", "Mileage", "Dealer_City", "Dealer_State",
  "Dealer_Name", "Images", "Description", "Title", "Source_URL",
  "Exterior_Color", "Interior_Color", "Fuel_Type", "Engine", "Transmission",
  "Drive_Train", "Sleeps", "Length", "Features", "Floorplan", "Dealer_Phone",
  "Dealer_Website", "Dealer_Address", "Trim", "Weight", "Horsepower"
];

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const mappings = await db
      .select({ 
        scraperFieldName: scraperFieldMappings.scraperFieldName, 
        targetFieldName: scraperFieldMappings.targetFieldName 
      })
      .from(scraperFieldMappings);

    const mappedFields = new Set(mappings.map(m => m.scraperFieldName));
    
    const allFields = [...new Set([...KNOWN_SCRAPER_FIELDS, ...mappedFields])];

    return NextResponse.json({ 
      fields: allFields,
      mappings: mappings.map(m => ({
        scraperFieldName: m.scraperFieldName,
        targetFieldName: m.targetFieldName,
      }))
    });
  } catch (error) {
    console.error("Get available fields error:", error);
    return NextResponse.json({ fields: KNOWN_SCRAPER_FIELDS, mappings: [] });
  }
}
