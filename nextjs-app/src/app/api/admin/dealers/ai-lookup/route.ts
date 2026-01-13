import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { GoogleGenAI } from "@google/genai";
import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { ilike, or } from "drizzle-orm";

// Use the correct Replit AI integration environment variables
const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "",
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

interface DealerContext {
  sourceUrl?: string;
  city?: string;
  state?: string;
  zip?: string;
  vehicleTypes?: string[];
}

interface DealerLookupResult {
  name: string;
  address: string;
  city: string;
  state: string;
  zipcode: string;
  phone: string;
  email: string;
  website: string | null;
  mainPhone: string | null;
  mainEmail: string | null;
  latitude: string | null;
  longitude: string | null;
  shopTypes: string[];
  description: string | null;
  confidence: "high" | "medium" | "low";
  source: string;
  salesPhone?: string | null;
  servicePhone?: string | null;
  partsPhone?: string | null;
  operatingHours?: string | null;
  reviewUrlGoogle?: string | null;
  reviewUrlYelp?: string | null;
  reviewUrlFacebook?: string | null;
  reviewUrlBbb?: string | null;
}

// Extract domain from URL
function extractDomain(url: string): string | null {
  try {
    // Handle various URL formats
    let cleanUrl = url.trim();
    if (!cleanUrl.startsWith("http")) {
      cleanUrl = `https://${cleanUrl}`;
    }
    const urlObj = new URL(cleanUrl);
    return urlObj.hostname.replace("www.", "");
  } catch {
    return null;
  }
}

// Try to scrape basic contact info from dealer website
async function scrapeWebsiteContactInfo(websiteUrl: string): Promise<{
  phone?: string;
  email?: string;
  address?: string;
}> {
  try {
    let cleanUrl = websiteUrl.trim();
    if (!cleanUrl.startsWith("http")) {
      cleanUrl = `https://${cleanUrl}`;
    }
    
    // Try to fetch the homepage and contact page
    const pages = [cleanUrl, `${cleanUrl}/contact`, `${cleanUrl}/about`, `${cleanUrl}/contact-us`];
    const results: { phone?: string; email?: string; address?: string } = {};
    
    for (const pageUrl of pages) {
      try {
        const response = await fetch(pageUrl, {
          signal: AbortSignal.timeout(5000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; SearchShop/1.0; +https://searchshop.com)',
          }
        });
        
        if (!response.ok) continue;
        
        const html = await response.text();
        
        // Extract phone numbers (US format)
        const phonePatterns = [
          /\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
          /\d{3}[-.\s]\d{3}[-.\s]\d{4}/g,
          /tel:([^"'\s]+)/gi,
        ];
        
        for (const pattern of phonePatterns) {
          const matches = html.match(pattern);
          if (matches && matches.length > 0) {
            // Get the first valid phone number
            for (const match of matches) {
              const cleaned = match.replace(/tel:/i, '').replace(/\D/g, '');
              if (cleaned.length === 10 || cleaned.length === 11) {
                results.phone = cleaned.length === 11 ? cleaned.slice(1) : cleaned;
                break;
              }
            }
            if (results.phone) break;
          }
        }
        
        // Extract email addresses
        const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        const emails = html.match(emailPattern);
        if (emails && emails.length > 0) {
          // Filter out common non-contact emails
          const validEmails = emails.filter(e => 
            !e.includes('example.com') && 
            !e.includes('placeholder') &&
            !e.includes('sentry') &&
            !e.includes('google') &&
            !e.includes('facebook')
          );
          if (validEmails.length > 0) {
            results.email = validEmails[0];
          }
        }
        
        // Look for structured data (JSON-LD)
        const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi);
        if (jsonLdMatch) {
          for (const match of jsonLdMatch) {
            try {
              const jsonContent = match.replace(/<script[^>]*>/i, '').replace(/<\/script>/i, '');
              const data = JSON.parse(jsonContent);
              
              // Handle arrays and objects
              const items = Array.isArray(data) ? data : [data];
              for (const item of items) {
                if (item['@type'] === 'LocalBusiness' || item['@type'] === 'AutoDealer' || item['@type']?.includes('Dealer')) {
                  if (item.telephone && !results.phone) results.phone = item.telephone.replace(/\D/g, '');
                  if (item.email && !results.email) results.email = item.email;
                  if (item.address) {
                    if (typeof item.address === 'string') {
                      results.address = item.address;
                    } else if (item.address.streetAddress) {
                      results.address = [
                        item.address.streetAddress,
                        item.address.addressLocality,
                        item.address.addressRegion,
                        item.address.postalCode
                      ].filter(Boolean).join(', ');
                    }
                  }
                }
              }
            } catch {
              // Ignore JSON parse errors
            }
          }
        }
        
        if (results.phone && results.email) break; // We have what we need
      } catch {
        // Continue to next page
      }
    }
    
    return results;
  } catch (error) {
    console.error('[AI-Lookup] Website scrape error:', error);
    return {};
  }
}

// Geocode an address to get coordinates
async function geocodeAddress(address: string, city: string, state: string, zipcode: string): Promise<{ lat: string; lng: string } | null> {
  try {
    const query = [address, city, state, zipcode, 'USA'].filter(Boolean).join(', ');
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1&countrycodes=us`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'SearchShop/1.0 (Vehicle Marketplace)',
      },
      signal: AbortSignal.timeout(5000),
    });
    
    if (!response.ok) return null;
    
    const results = await response.json();
    if (results && results.length > 0) {
      return {
        lat: parseFloat(results[0].lat).toFixed(7),
        lng: parseFloat(results[0].lon).toFixed(7),
      };
    }
    return null;
  } catch (error) {
    console.error('[AI-Lookup] Geocode error:', error);
    return null;
  }
}

// Search for dealer's Google Maps listing using SerpAPI
async function searchGoogleMaps(dealerName: string, city?: string, state?: string): Promise<any> {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) {
    return null;
  }

  try {
    const searchQuery = city && state 
      ? `${dealerName} ${city} ${state}`
      : dealerName;
    
    const params = new URLSearchParams({
      api_key: apiKey,
      engine: "google_maps",
      q: searchQuery,
      type: "search",
    });

    const response = await fetch(`https://serpapi.com/search?${params}`, {
      signal: AbortSignal.timeout(10000),
    });
    
    if (!response.ok) {
      console.error("[AI-Lookup] Google Maps API error:", response.status);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error("[AI-Lookup] Google Maps error:", error);
    return null;
  }
}

// Search for dealer using regular Google search
async function searchGoogle(dealerName: string, website?: string): Promise<any> {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) return null;

  try {
    const domain = website ? extractDomain(website) : null;
    const searchQuery = domain 
      ? `"${dealerName}" OR site:${domain}`
      : `"${dealerName}" RV dealer`;
    
    const params = new URLSearchParams({
      api_key: apiKey,
      engine: "google",
      q: searchQuery,
      num: "5",
    });

    const response = await fetch(`https://serpapi.com/search?${params}`, {
      signal: AbortSignal.timeout(10000),
    });
    
    if (!response.ok) {
      console.error("[AI-Lookup] Google search error:", response.status);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("[AI-Lookup] Google search error:", error);
    return null;
  }
}

// Search for business using DataForSEO Business Data API
async function searchDataForSEO(dealerName: string, city?: string, state?: string): Promise<any> {
  const login = process.env.DATAFORSEO_LOGIN;
  const password = process.env.DATAFORSEO_PASSWORD;
  
  if (!login || !password) {
    return null;
  }

  try {
    const searchQuery = city && state 
      ? `${dealerName} ${city} ${state}`
      : dealerName;
    
    // Use Google Maps endpoint for business data
    const response = await fetch("https://api.dataforseo.com/v3/business_data/google/my_business_info/task_post", {
      method: "POST",
      headers: {
        "Authorization": "Basic " + Buffer.from(`${login}:${password}`).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify([{
        keyword: searchQuery,
        location_name: "United States",
        language_name: "English",
      }]),
      signal: AbortSignal.timeout(15000),
    });
    
    if (!response.ok) {
      console.error("[AI-Lookup] DataForSEO API error:", response.status);
      return null;
    }

    const result = await response.json();
    
    // DataForSEO returns tasks - we need to get the result
    if (result?.tasks?.[0]?.result?.[0]) {
      const business = result.tasks[0].result[0];
      return business;
    }
    
    return null;
  } catch (error) {
    console.error("[AI-Lookup] DataForSEO error:", error);
    return null;
  }
}

// Search for business using TomTom Places API
async function searchTomTom(dealerName: string, city?: string, state?: string): Promise<any> {
  const apiKey = process.env.TOMTOM_API_KEY;
  
  if (!apiKey) {
    return null;
  }

  try {
    const searchQuery = city && state 
      ? `${dealerName} ${city} ${state}`
      : dealerName;
    
    // Use Fuzzy Search API for business lookup
    const params = new URLSearchParams({
      key: apiKey,
      countrySet: "US",
      categorySet: "9361,7311,9160", // Auto dealers, Car dealers, Vehicle dealers
      limit: "5",
    });
    
    const response = await fetch(
      `https://api.tomtom.com/search/2/search/${encodeURIComponent(searchQuery)}.json?${params}`,
      { signal: AbortSignal.timeout(10000) }
    );
    
    if (!response.ok) {
      console.error("[AI-Lookup] TomTom API error:", response.status);
      return null;
    }

    const data = await response.json();
    
    if (data?.results?.length > 0) {
      const place = data.results[0];
      return {
        name: place.poi?.name || dealerName,
        address: place.address?.streetNumber && place.address?.streetName 
          ? `${place.address.streetNumber} ${place.address.streetName}` 
          : place.address?.freeformAddress || "",
        city: place.address?.municipality || place.address?.localName || "",
        state: place.address?.countrySubdivision || "",
        zipcode: place.address?.postalCode || "",
        phone: place.poi?.phone || "",
        website: place.poi?.url || "",
        latitude: place.position?.lat?.toString() || "",
        longitude: place.position?.lon?.toString() || "",
      };
    }
    
    return null;
  } catch (error) {
    console.error("[AI-Lookup] TomTom error:", error);
    return null;
  }
}

// Infer vertical/shopType from dealer name
function inferVerticalFromName(dealerName: string): string {
  const nameUpper = dealerName.toUpperCase();
  
  // Check for RV indicators
  if (nameUpper.includes("RV") || nameUpper.includes("MOTORHOME") || nameUpper.includes("CAMPER") || 
      nameUpper.includes("CAMPING WORLD") || nameUpper.includes("TRAILER") || nameUpper.includes("FIFTH WHEEL") ||
      nameUpper.includes("WINNEBAGO") || nameUpper.includes("AIRSTREAM") || nameUpper.includes("LAZYDAYS")) {
    return "RV";
  }
  // Check for Boat/Marine indicators  
  if (nameUpper.includes("MARINE") || nameUpper.includes("BOAT") || nameUpper.includes("YACHT") ||
      nameUpper.includes("WATERCRAFT") || nameUpper.includes("PONTOON") || nameUpper.includes("FISHING") ||
      nameUpper.includes("SEA DOO") || nameUpper.includes("MARINEMAX") || nameUpper.includes("BASS PRO")) {
    return "Boat";
  }
  // Check for Motorcycle/Cycle indicators
  if (nameUpper.includes("MOTORCYCLE") || nameUpper.includes("HARLEY") || nameUpper.includes("HONDA POWERSPORTS") ||
      nameUpper.includes("CYCLE") || nameUpper.includes("KAWASAKI") || nameUpper.includes("SUZUKI") || 
      nameUpper.includes("DUCATI") || nameUpper.includes("BMW MOTORRAD") || nameUpper.includes("TRIUMPH") || 
      nameUpper.includes("INDIAN MOTORCYCLE")) {
    return "Cycle";
  }
  // Check for ATV/UTV indicators
  if (nameUpper.includes("ATV") || nameUpper.includes("UTV") || nameUpper.includes("POLARIS") ||
      nameUpper.includes("CAN-AM") || nameUpper.includes("SIDE BY SIDE") || nameUpper.includes("POWERSPORTS") ||
      nameUpper.includes("OFF-ROAD") || nameUpper.includes("OFFROAD") || nameUpper.includes("ARCTIC CAT")) {
    return "ATV";
  }
  // Check for Snowmobile indicators
  if (nameUpper.includes("SNOWMOBILE") || nameUpper.includes("SKI-DOO") || nameUpper.includes("SNOW")) {
    return "Snowmobile";
  }
  // Default to Auto (includes car brands check)
  return "Auto";
}

// Parse a US address string into components
function parseAddressString(addressStr: string): { streetAddress: string; city: string; state: string; zipcode: string } {
  const result = { streetAddress: "", city: "", state: "", zipcode: "" };
  if (!addressStr) return result;
  
  // Common format: "123 Main St, City, ST 12345" or "123 Main St, City, ST"
  const parts = addressStr.split(",").map(p => p.trim());
  
  if (parts.length >= 3) {
    result.streetAddress = parts[0];
    result.city = parts[1];
    // Last part might be "SC 29824" or just "SC"
    const stateZipPart = parts[parts.length - 1];
    const stateZipMatch = stateZipPart.match(/^([A-Z]{2})\s*(\d{5})?/);
    if (stateZipMatch) {
      result.state = stateZipMatch[1];
      result.zipcode = stateZipMatch[2] || "";
    }
  } else if (parts.length === 2) {
    result.streetAddress = parts[0];
    const stateZipMatch = parts[1].match(/^(.+?)\s+([A-Z]{2})\s*(\d{5})?$/);
    if (stateZipMatch) {
      result.city = stateZipMatch[1];
      result.state = stateZipMatch[2];
      result.zipcode = stateZipMatch[3] || "";
    } else {
      result.city = parts[1];
    }
  }
  
  return result;
}

// Use AI to analyze and structure dealer information
async function analyzeWithAI(
  dealerName: string, 
  context: DealerContext,
  mapsResults: any,
  googleResults: any
): Promise<DealerLookupResult> {
  // Extract info from Google Maps results first (most reliable)
  let mapsData = "";
  let parsedAddress = { streetAddress: "", city: "", state: "", zipcode: "" };
  let gpsCoords = { lat: "", lng: "" };
  let mapsPhone = "";
  
  if (mapsResults?.local_results?.length > 0) {
    const place = mapsResults.local_results[0];
    
    // Parse the address string into components
    if (place.address) {
      parsedAddress = parseAddressString(place.address);
    }
    
    // Get GPS coordinates
    if (place.gps_coordinates) {
      gpsCoords.lat = place.gps_coordinates.latitude?.toString() || "";
      gpsCoords.lng = place.gps_coordinates.longitude?.toString() || "";
    }
    
    // Get phone
    mapsPhone = place.phone || "";
    
    mapsData = `
Google Maps Business Data:
- Name: ${place.title || ""}
- Full Address: ${place.address || ""}
- Street Address: ${parsedAddress.streetAddress}
- City: ${parsedAddress.city}
- State: ${parsedAddress.state}
- ZIP Code: ${parsedAddress.zipcode}
- Phone: ${mapsPhone}
- Website: ${place.website || ""}
- Rating: ${place.rating || ""} (${place.reviews || 0} reviews)
- GPS Latitude: ${gpsCoords.lat}
- GPS Longitude: ${gpsCoords.lng}
`;
  }
  
  // Also try to parse address from knowledge graph if Maps didn't have it
  if (!parsedAddress.streetAddress && googleResults?.knowledge_graph?.address) {
    const kgAddress = parseAddressString(googleResults.knowledge_graph.address);
    if (kgAddress.streetAddress) {
      parsedAddress = kgAddress;
    }
  }

  // Extract from Google search knowledge graph
  let searchData = "";
  if (googleResults?.knowledge_graph) {
    const kg = googleResults.knowledge_graph;
    searchData = `
Google Knowledge Graph:
- Title: ${kg.title || ""}
- Type: ${kg.type || ""}
- Address: ${kg.address || ""}
- Phone: ${kg.phone || ""}
- Website: ${kg.website || ""}
- Description: ${kg.description || ""}
`;
  }

  // Add organic search snippets
  if (googleResults?.organic_results?.length > 0) {
    searchData += "\n\nSearch Results:\n";
    googleResults.organic_results.slice(0, 3).forEach((r: any) => {
      searchData += `- ${r.title}: ${r.snippet || ""}\n`;
    });
  }

  // Determine likely vertical from dealer name
  const nameUpper = dealerName.toUpperCase();
  let inferredVertical = "Auto"; // Default
  
  // Check for RV indicators
  if (nameUpper.includes("RV") || nameUpper.includes("MOTORHOME") || nameUpper.includes("CAMPER") || 
      nameUpper.includes("CAMPING WORLD") || nameUpper.includes("TRAILER") || nameUpper.includes("FIFTH WHEEL") ||
      nameUpper.includes("WINNEBAGO") || nameUpper.includes("AIRSTREAM") || nameUpper.includes("LAZYDAYS")) {
    inferredVertical = "RV";
  }
  // Check for Boat/Marine indicators  
  else if (nameUpper.includes("MARINE") || nameUpper.includes("BOAT") || nameUpper.includes("YACHT") ||
           nameUpper.includes("WATERCRAFT") || nameUpper.includes("PONTOON") || nameUpper.includes("FISHING") ||
           nameUpper.includes("SEA DOO") || nameUpper.includes("MARINEMAX") || nameUpper.includes("BASS PRO")) {
    inferredVertical = "Boat";
  }
  // Check for Motorcycle/Cycle indicators
  else if (nameUpper.includes("MOTORCYCLE") || nameUpper.includes("HARLEY") || nameUpper.includes("HONDA POWERSPORTS") ||
           nameUpper.includes("CYCLE") || nameUpper.includes("YAMAHA") && !nameUpper.includes("MOTOR") ||
           nameUpper.includes("KAWASAKI") || nameUpper.includes("SUZUKI") || nameUpper.includes("DUCATI") ||
           nameUpper.includes("BMW MOTORRAD") || nameUpper.includes("TRIUMPH") || nameUpper.includes("INDIAN MOTORCYCLE")) {
    inferredVertical = "Cycle";
  }
  // Check for ATV/UTV indicators
  else if (nameUpper.includes("ATV") || nameUpper.includes("UTV") || nameUpper.includes("POLARIS") ||
           nameUpper.includes("CAN-AM") || nameUpper.includes("SIDE BY SIDE") || nameUpper.includes("POWERSPORTS") ||
           nameUpper.includes("OFF-ROAD") || nameUpper.includes("OFFROAD") || nameUpper.includes("ARCTIC CAT")) {
    inferredVertical = "ATV";
  }
  // Check for Snowmobile indicators
  else if (nameUpper.includes("SNOWMOBILE") || nameUpper.includes("SKI-DOO") || nameUpper.includes("SNOW")) {
    inferredVertical = "Snowmobile";
  }
  // Check for Auto indicators (car brands)
  else if (nameUpper.includes("BMW") || nameUpper.includes("MERCEDES") || nameUpper.includes("AUDI") ||
           nameUpper.includes("TOYOTA") || nameUpper.includes("HONDA") || nameUpper.includes("FORD") ||
           nameUpper.includes("CHEVROLET") || nameUpper.includes("CHEVY") || nameUpper.includes("NISSAN") ||
           nameUpper.includes("HYUNDAI") || nameUpper.includes("KIA") || nameUpper.includes("LEXUS") ||
           nameUpper.includes("PORSCHE") || nameUpper.includes("VOLKSWAGEN") || nameUpper.includes("VW") ||
           nameUpper.includes("JEEP") || nameUpper.includes("DODGE") || nameUpper.includes("RAM") ||
           nameUpper.includes("SUBARU") || nameUpper.includes("MAZDA") || nameUpper.includes("INFINITI") ||
           nameUpper.includes("ACURA") || nameUpper.includes("CADILLAC") || nameUpper.includes("BUICK") ||
           nameUpper.includes("GMC") || nameUpper.includes("AUTO") || nameUpper.includes("CAR")) {
    inferredVertical = "Auto";
  }
  
  // Use context vehicleTypes if provided, otherwise use inferred
  const suggestedVertical = context.vehicleTypes?.[0] || inferredVertical;

  const prompt = `You are a data extraction assistant. Extract ONLY information that is EXPLICITLY present in the provided data.

CRITICAL RULES:
1. NEVER fabricate, guess, or infer phone numbers, email addresses, street addresses, or zip codes
2. If a field is not EXPLICITLY stated in the data below, you MUST use an empty string "" for that field
3. Only extract data that you can directly quote from the information provided
4. For coordinates, only use values if GPS coordinates are explicitly provided

DEALER NAME: ${dealerName}
WEBSITE: ${context.sourceUrl || "Unknown"}
INFERRED VERTICAL: ${suggestedVertical}

${mapsData || "No Google Maps data available."}

${searchData || "No search data available."}

Extract ONLY what is explicitly stated above. For any field not found, use empty string "".
For shopTypes, use the INFERRED VERTICAL provided above, or determine from the business type in search results.
Valid shopTypes are: "RV", "Auto", "Boat", "Cycle", "ATV", "Snowmobile"

Return JSON:
{
  "name": "Business name from data, or dealer name if not found",
  "address": "ONLY if street address explicitly shown, otherwise empty string",
  "city": "ONLY if city explicitly shown, otherwise empty string", 
  "state": "ONLY if state explicitly shown, otherwise empty string",
  "zipcode": "ONLY if ZIP explicitly shown, otherwise empty string",
  "phone": "ONLY if phone number explicitly shown, otherwise empty string",
  "email": "ONLY if email explicitly shown, otherwise empty string",
  "website": "${context.sourceUrl || ""}",
  "latitude": "ONLY if GPS latitude explicitly shown, otherwise null",
  "longitude": "ONLY if GPS longitude explicitly shown, otherwise null",
  "shopTypes": ["${suggestedVertical}"],
  "description": "Brief description if available, otherwise empty string",
  "confidence": "high if from Google Maps, medium if from search, low if minimal data"
}

Return ONLY valid JSON, no markdown.`;

  try {
    const response = await gemini.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.text?.trim() || "";
    // Clean up potential markdown code blocks
    const jsonText = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    
    const parsed = JSON.parse(jsonText);
    return {
      ...parsed,
      source: mapsData ? "Google Maps + AI" : searchData ? "Google Search + AI" : "AI inference",
      mainPhone: parsed.phone || null,
      mainEmail: parsed.email || null,
    };
  } catch (error) {
    console.error("[AI-Lookup] AI analysis error:", error);
    
    // If AI fails but we have Google Maps data, extract directly
    if (mapsResults?.local_results?.length > 0) {
      const place = mapsResults.local_results[0];
      
      // Parse address components
      let address = "", city = "", state = "", zipcode = "";
      if (place.address) {
        const parts = place.address.split(",").map((p: string) => p.trim());
        if (parts.length >= 3) {
          address = parts[0];
          city = parts[1];
          const stateZip = parts[2].split(" ");
          state = stateZip[0] || "";
          zipcode = stateZip[1] || "";
        }
      }
      
      return {
        name: place.title || dealerName,
        address,
        city,
        state,
        zipcode,
        phone: place.phone || "",
        email: "",
        website: place.website || context.sourceUrl || null,
        mainPhone: place.phone || null,
        mainEmail: null,
        latitude: place.gps_coordinates?.latitude?.toString() || null,
        longitude: place.gps_coordinates?.longitude?.toString() || null,
        shopTypes: context.vehicleTypes || [inferVerticalFromName(dealerName)],
        description: place.type || null,
        confidence: "high",
        source: "Google Maps (direct)",
      };
    }
    
    throw error;
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { dealerName, context = {} } = body as { dealerName: string; context?: DealerContext };

    if (!dealerName) {
      return NextResponse.json({ error: "dealerName required" }, { status: 400 });
    }

    // Check if sourceUrl is valid (not a relative URL)
    const sourceUrl = context.sourceUrl;
    const isValidUrl = sourceUrl && !sourceUrl.startsWith('/') && !sourceUrl.startsWith('?');

    // First, check if dealer already exists in database by website domain
    const websiteDomain = isValidUrl ? extractDomain(sourceUrl) : null;
    
    if (websiteDomain) {
      const existingByWebsite = await db
        .select()
        .from(dealers)
        .where(ilike(dealers.website, `%${websiteDomain}%`))
        .limit(1);

      if (existingByWebsite.length > 0) {
        const found = existingByWebsite[0];
        return NextResponse.json({
          name: found.name,
          address: found.address || "",
          city: found.city || "",
          state: found.state || "",
          zipcode: found.zipcode || "",
          phone: found.phone || "",
          email: found.email || "",
          website: found.website,
          mainPhone: found.mainPhone || found.phone || null,
          mainEmail: found.mainEmail || found.email || null,
          latitude: found.latitude || null,
          longitude: found.longitude || null,
          shopTypes: found.shopTypes || ["RV"],
          description: found.description || null,
          confidence: "high",
          source: "Database match",
        });
      }
    }

    // Run primary searches in parallel (SerpAPI Google Maps + Google Search)
    // Only pass valid URLs to the search functions
    const [mapsResults, googleResults] = await Promise.all([
      searchGoogleMaps(dealerName, context.city, context.state),
      searchGoogle(dealerName, isValidUrl ? sourceUrl : undefined),
    ]);

    // Check if Google Maps returned usable address data
    const hasGoodMapsData = mapsResults?.local_results?.[0]?.address;
    
    // If Google Maps didn't return address, try TomTom as fallback
    let tomtomResult = null;
    if (!hasGoodMapsData) {
      tomtomResult = await searchTomTom(dealerName, context.city, context.state);
    }

    // If we found Google Maps results, use AI to structure them
    if (mapsResults?.local_results?.length > 0 || googleResults?.knowledge_graph || googleResults?.organic_results?.length > 0) {
      const result = await analyzeWithAI(dealerName, context, mapsResults, googleResults);
      
      // If AI result is missing address but TomTom has it, merge TomTom data
      if (tomtomResult && (!result.address || !result.city || !result.state)) {
        if (!result.address && tomtomResult.address) result.address = tomtomResult.address;
        if (!result.city && tomtomResult.city) result.city = tomtomResult.city;
        if (!result.state && tomtomResult.state) result.state = tomtomResult.state;
        if (!result.zipcode && tomtomResult.zipcode) result.zipcode = tomtomResult.zipcode;
        if (!result.phone && tomtomResult.phone) result.phone = tomtomResult.phone;
        if (!result.latitude && tomtomResult.latitude) result.latitude = tomtomResult.latitude;
        if (!result.longitude && tomtomResult.longitude) result.longitude = tomtomResult.longitude;
        result.source = result.source + " + TomTom";
      }
      
      // If we have address but no coordinates, geocode them
      if (result.address && result.city && result.state && (!result.latitude || !result.longitude)) {
        const coords = await geocodeAddress(result.address, result.city, result.state, result.zipcode || '');
        if (coords) {
          result.latitude = coords.lat;
          result.longitude = coords.lng;
        }
      }
      
      return NextResponse.json(result);
    }
    
    // If TomTom found something but SerpAPI didn't, use TomTom data directly
    if (tomtomResult) {
      const inferredVertical = inferVerticalFromName(dealerName);
      return NextResponse.json({
        name: tomtomResult.name || dealerName,
        address: tomtomResult.address || "",
        city: tomtomResult.city || "",
        state: tomtomResult.state || "",
        zipcode: tomtomResult.zipcode || "",
        phone: tomtomResult.phone || "",
        email: "",
        website: tomtomResult.website || (isValidUrl ? sourceUrl : null),
        mainPhone: tomtomResult.phone || null,
        mainEmail: null,
        latitude: tomtomResult.latitude || null,
        longitude: tomtomResult.longitude || null,
        shopTypes: context.vehicleTypes || [inferredVertical],
        description: null,
        confidence: "medium",
        source: "TomTom Places API",
      });
    }

    // No data found - return minimal result with inferred vertical
    const inferredVertical = inferVerticalFromName(dealerName);
    return NextResponse.json({
      name: dealerName,
      address: "",
      city: context.city || "",
      state: context.state || "",
      zipcode: context.zip || "",
      phone: "",
      email: "",
      website: isValidUrl ? sourceUrl : null,
      mainPhone: null,
      mainEmail: null,
      latitude: null,
      longitude: null,
      shopTypes: context.vehicleTypes || [inferredVertical],
      description: null,
      confidence: "low",
      source: "No data found - please fill manually",
    });

  } catch (error) {
    console.error("[AI-Lookup] Error:", error);
    return NextResponse.json({ 
      error: "Lookup failed",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}
