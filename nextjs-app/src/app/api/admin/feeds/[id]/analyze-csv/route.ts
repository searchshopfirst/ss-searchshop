import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { feedConfigs, columnMappings, mappingDictionary } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const VEHICLE_TARGET_FIELDS = [
  { value: "title", label: "Title" },
  { value: "make", label: "Make" },
  { value: "model", label: "Model" },
  { value: "year", label: "Year" },
  { value: "price", label: "Price" },
  { value: "mileage", label: "Mileage" },
  { value: "vin", label: "VIN" },
  { value: "stockNumber", label: "Stock Number" },
  { value: "condition", label: "Condition" },
  { value: "type", label: "Type" },
  { value: "vertical", label: "Vertical" },
  { value: "imageUrls", label: "Image URLs" },
  { value: "description", label: "Description" },
  { value: "exteriorColor", label: "Exterior Color" },
  { value: "interiorColor", label: "Interior Color" },
  { value: "fuelType", label: "Fuel Type" },
  { value: "transmission", label: "Transmission" },
  { value: "drivetrain", label: "Drivetrain" },
  { value: "engineSize", label: "Engine Size" },
  { value: "doors", label: "Doors" },
  { value: "seats", label: "Seats" },
  { value: "bodyStyle", label: "Body Style" },
  { value: "trim", label: "Trim" },
  { value: "length", label: "Length" },
  { value: "width", label: "Width" },
  { value: "height", label: "Height" },
  { value: "weight", label: "Weight" },
  { value: "sleeps", label: "Sleeps" },
  { value: "slideouts", label: "Slideouts" },
  { value: "features", label: "Features" },
  { value: "city", label: "City" },
  { value: "state", label: "State" },
  { value: "zipCode", label: "Zip Code" },
  { value: "latitude", label: "Latitude" },
  { value: "longitude", label: "Longitude" },
];

function suggestTargetField(sourceColumn: string): string | null {
  const normalized = sourceColumn.toLowerCase().replace(/[_\s-]/g, "");
  
  const mappings: Record<string, string> = {
    // Title variations
    "title": "title",
    "name": "title",
    "vehicletitle": "title",
    "unittitle": "title",
    // Make variations
    "make": "make",
    "manufacturer": "make",
    "brand": "make",
    "makename": "make",
    // Model variations
    "model": "model",
    "modelname": "model",
    "modelno": "model",
    // Year variations
    "year": "year",
    "modelyear": "year",
    "yr": "year",
    // Price variations
    "price": "price",
    "saleprice": "price",
    "askingprice": "price",
    "listprice": "price",
    "msrp": "price",
    "internetprice": "price",
    "sellingprice": "price",
    "retailprice": "price",
    "advertisedprice": "price",
    // Mileage variations
    "mileage": "mileage",
    "odometer": "mileage",
    "miles": "mileage",
    // VIN variations
    "vin": "vin",
    "vinumber": "vin",
    "vinnumber": "vin",
    "serialnumber": "vin",
    // Stock number variations
    "stocknumber": "stockNumber",
    "stock": "stockNumber",
    "stockno": "stockNumber",
    "stockid": "stockNumber",
    "unitnumber": "stockNumber",
    // Condition variations
    "condition": "condition",
    "newused": "condition",
    "isnew": "condition",
    "status": "condition",
    // Type variations
    "vehicletype": "type",
    "type": "type",
    "category": "type",
    "rvtype": "type",
    "boattype": "type",
    "unittype": "type",
    "class": "type",
    // Vertical
    "vertical": "vertical",
    // Image variations
    "image": "imageUrls",
    "images": "imageUrls",
    "imageurl": "imageUrls",
    "imageurls": "imageUrls",
    "photo": "imageUrls",
    "photos": "imageUrls",
    "photourl": "imageUrls",
    "photourls": "imageUrls",
    "picture": "imageUrls",
    "pictures": "imageUrls",
    "photolist": "imageUrls",
    "imagelist": "imageUrls",
    // Description variations
    "description": "description",
    "desc": "description",
    "comments": "description",
    "sellercomments": "description",
    "dealercomments": "description",
    "notes": "description",
    // Color variations
    "exteriorcolor": "exteriorColor",
    "extcolor": "exteriorColor",
    "color": "exteriorColor",
    "interiorcolor": "interiorColor",
    "intcolor": "interiorColor",
    // Fuel variations
    "fueltype": "fuelType",
    "fuel": "fuelType",
    // Transmission variations
    "transmission": "transmission",
    "trans": "transmission",
    // Drivetrain variations
    "drivetrain": "drivetrain",
    "drive": "drivetrain",
    // Engine variations
    "enginesize": "engineSize",
    "engine": "engineSize",
    "enginetype": "engineSize",
    // Doors/Seats
    "doors": "doors",
    "numberofdoors": "doors",
    "seats": "seats",
    "seating": "seats",
    "passengercount": "seats",
    // Body style
    "bodystyle": "bodyStyle",
    "body": "bodyStyle",
    // Trim/Floorplan
    "trim": "trim",
    "trimlevel": "trim",
    "floorplan": "trim",
    "floorplanname": "trim",
    // Dimensions
    "length": "length",
    "overalllength": "length",
    "exteriorlength": "length",
    "width": "width",
    "exteriorwidth": "width",
    "height": "height",
    "exteriorheight": "height",
    "weight": "weight",
    "gvwr": "weight",
    "dryweight": "weight",
    // RV-specific
    "sleeps": "sleeps",
    "sleeping": "sleeps",
    "sleepingcapacity": "sleeps",
    "slideouts": "slideouts",
    "slides": "slideouts",
    "slidecount": "slideouts",
    "numberofslides": "slideouts",
    // Features
    "features": "features",
    "options": "features",
    "standardfeatures": "features",
    // Location
    "city": "city",
    "state": "state",
    "zipcode": "zipCode",
    "zip": "zipCode",
    "postalcode": "zipCode",
    "latitude": "latitude",
    "lat": "latitude",
    "longitude": "longitude",
    "lng": "longitude",
    "lon": "longitude",
  };
  
  return mappings[normalized] || null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: feedId } = await params;

    const [feed] = await db
      .select()
      .from(feedConfigs)
      .where(eq(feedConfigs.id, feedId))
      .limit(1);

    if (!feed) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    // Check if feed has a URL to fetch data from - stored in connectionConfig
    const feedUrl = feed.connectionConfig as string | null;
    if (!feedUrl) {
      return NextResponse.json({ 
        error: "This feed does not have a source URL configured. Please add a feed URL in the Configuration tab." 
      }, { status: 400 });
    }

    // Fetch the CSV directly from the feed URL
    console.log(`[Analyze CSV] Fetching feed from: ${feedUrl}`);
    const response = await fetch(feedUrl, {
      headers: {
        'Accept': 'text/csv, application/json, */*',
      },
    });

    if (!response.ok) {
      return NextResponse.json({ 
        error: `Failed to fetch feed data: ${response.status} ${response.statusText}` 
      }, { status: 400 });
    }

    const contentType = response.headers.get('content-type') || '';
    const rawText = await response.text();
    
    let sampleRows: Record<string, any>[] = [];
    
    if (contentType.includes('json') || rawText.trim().startsWith('[') || rawText.trim().startsWith('{')) {
      // Parse as JSON
      try {
        // Sanitize JSON - handle control characters and invalid escape sequences
        let sanitizedText = rawText;
        
        // Step 1: Remove control characters (except in valid escape sequences)
        sanitizedText = sanitizedText.replace(/[\x00-\x1F\x7F]/g, (char) => {
          if (char === '\n' || char === '\r' || char === '\t') {
            return ' '; // Replace with space
          }
          return ''; // Remove other control characters
        });
        
        // Step 2: Fix invalid escape sequences (like \x, \0, etc.)
        // Valid JSON escapes are: \", \\, \/, \b, \f, \n, \r, \t, \uXXXX
        // Replace invalid escapes with escaped backslash
        sanitizedText = sanitizedText.replace(/\\([^"\\/bfnrtu])/g, '\\\\$1');
        
        const jsonData = JSON.parse(sanitizedText);
        
        // Handle nested RVOne-style JSON: { name, id, locations: [{ name, units: [...] }] }
        if (jsonData && !Array.isArray(jsonData) && jsonData.locations && Array.isArray(jsonData.locations)) {
          // Extract dealer-level info
          const dealerName = jsonData.name || '';
          const dealerId = jsonData.id || '';
          const dealerEmail = jsonData.contactEmail || '';
          const primaryLot = jsonData.primaryLot || '';
          
          // Flatten units from all locations - collect up to 25 samples
          for (const location of jsonData.locations) {
            const locationName = location.name || '';
            const locationId = location.id || '';
            const locationAddress = location.address || '';
            const locationCity = location.city || '';
            const locationState = location.state || '';
            const locationZip = location.zip || '';
            const locationCountry = location.country || '';
            const locationEmail = location.email || '';
            const locationPhone = location.phone || '';
            
            if (location.units && Array.isArray(location.units)) {
              for (const unit of location.units) {
                // Flatten assets into the unit
                let flattenedAssets: Record<string, any> = {};
                if (unit.assets && Array.isArray(unit.assets) && unit.assets.length > 0) {
                  const firstAsset = unit.assets[0];
                  flattenedAssets = {
                    assetsId: firstAsset.id,
                    assetsAlias: firstAsset.alias,
                    assetsDescription: firstAsset.description,
                    assetsAssetType: firstAsset.assetType,
                    assetsModifyDate: firstAsset.modifyDate,
                    assetsUrl: unit.assets.map((a: any) => a.url).join('|'),
                  };
                }
                
                // Merge dealer, location, and unit data with flattened field names
                const flatRow: Record<string, any> = {
                  // Dealer-level fields (root of JSON)
                  dealerName: dealerName,
                  dealerId: dealerId,
                  dealerEmail: dealerEmail,
                  primaryLot: primaryLot,
                  // Location-level fields
                  locationName: locationName,
                  locationId: locationId,
                  locationAddress: locationAddress,
                  locationCity: locationCity,
                  locationState: locationState,
                  locationZip: locationZip,
                  locationCountry: locationCountry,
                  locationEmail: locationEmail,
                  locationPhone: locationPhone,
                  // Unit-level fields (spread all unit properties except assets)
                  ...Object.fromEntries(
                    Object.entries(unit).filter(([key]) => key !== 'assets')
                  ),
                  // Flattened assets
                  ...flattenedAssets,
                };
                
                sampleRows.push(flatRow);
                if (sampleRows.length >= 25) break;
              }
            }
            if (sampleRows.length >= 25) break;
          }
          
          console.log(`[Analyze CSV] Parsed nested JSON feed: ${sampleRows.length} units extracted, dealer: ${dealerName}`);
        } else {
          // Standard flat JSON array or single object
          sampleRows = Array.isArray(jsonData) ? jsonData.slice(0, 25) : [jsonData];
        }
      } catch (e) {
        console.error('[Analyze CSV] JSON parse error:', e);
        console.error('[Analyze CSV] Raw text preview:', rawText.substring(0, 500));
        return NextResponse.json({ error: `Failed to parse JSON feed data: ${e instanceof Error ? e.message : 'Unknown error'}` }, { status: 400 });
      }
    } else {
      // Parse as CSV
      const lines = rawText.split('\n').filter(line => line.trim());
      if (lines.length < 2) {
        return NextResponse.json({ error: "CSV file appears to be empty or has no data rows" }, { status: 400 });
      }
      
      // Parse header row - handle quoted values
      const parseCSVLine = (line: string): string[] => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        result.push(current.trim());
        return result;
      };
      
      const headers = parseCSVLine(lines[0]);
      
      // Parse up to 25 data rows
      for (let i = 1; i < Math.min(lines.length, 26); i++) {
        const values = parseCSVLine(lines[i]);
        const row: Record<string, any> = {};
        headers.forEach((header, idx) => {
          row[header] = values[idx] || '';
        });
        sampleRows.push(row);
      }
    }

    if (sampleRows.length === 0) {
      return NextResponse.json({ 
        error: "No data rows found in the feed" 
      }, { status: 400 });
    }

    const allColumns = new Set<string>();
    const columnSamples: Record<string, string[]> = {};

    for (const row of sampleRows) {
      for (const [key, value] of Object.entries(row)) {
        allColumns.add(key);
        if (!columnSamples[key]) {
          columnSamples[key] = [];
        }
        if (value !== null && value !== undefined && value !== "" && columnSamples[key].length < 3) {
          const strValue = typeof value === "object" ? JSON.stringify(value) : String(value);
          if (!columnSamples[key].includes(strValue)) {
            columnSamples[key].push(strValue.substring(0, 200));
          }
        }
      }
    }

    const dictEntries = await db
      .select()
      .from(mappingDictionary)
      .where(eq(mappingDictionary.feedType, feed.feedType || "csv"));

    const dictionaryMap = new Map<string, string>();
    for (const entry of dictEntries) {
      if (entry.sourceFieldName && entry.targetField) {
        dictionaryMap.set(entry.sourceFieldName.toLowerCase(), entry.targetField);
      }
    }

    const existingMappings = await db
      .select()
      .from(columnMappings)
      .where(eq(columnMappings.feedConfigId, feedId));

    const existingMap = new Map<string, any>();
    for (const mapping of existingMappings) {
      existingMap.set(mapping.sourceColumn, mapping);
    }

    const suggestions: any[] = [];

    for (const column of allColumns) {
      const existing = existingMap.get(column);
      const dictionaryMatch = dictionaryMap.get(column.toLowerCase());
      const autoSuggestion = suggestTargetField(column);

      let targetField: string | null = null;
      let source = "none";

      if (existing && existing.targetField) {
        targetField = existing.targetField;
        source = "existing";
      } else if (dictionaryMatch) {
        targetField = dictionaryMatch;
        source = "dictionary";
      } else if (autoSuggestion) {
        targetField = autoSuggestion;
        source = "suggestion";
      }

      suggestions.push({
        sourceColumn: column,
        targetField,
        sampleValues: columnSamples[column] || [],
        source,
        isAutoSuggested: source === "suggestion",
      });
    }

    suggestions.sort((a, b) => a.sourceColumn.localeCompare(b.sourceColumn));

    return NextResponse.json({
      suggestions: {
        suggestions,
        totalColumns: suggestions.length,
        feedId,
        dealerId: feed.dealerId,
      }
    });
  } catch (error) {
    console.error("Analyze CSV error:", error);
    return NextResponse.json({ error: "Failed to analyze feed" }, { status: 500 });
  }
}
