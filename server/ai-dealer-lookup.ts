import { GoogleGenAI } from "@google/genai";

// Known listing aggregator domains to skip (not dealer websites)
const AGGREGATOR_DOMAINS = [
  'rvtrader.com', 'rvusa.com', 'motorhome.com', 'lazydays.com',
  'boattrader.com', 'boats.com', 'yachtworld.com',
  'cycletrader.com', 'motorcycles.autotrader.com',
  'atvtrader.com', 'pwctrader.com',
  'autotrader.com', 'cars.com', 'cargurus.com', 'carfax.com',
  'facebook.com', 'craigslist.org', 'ebay.com',
  'rvt.com', 'generalrv.com', 'camping-world.com', 'campingworld.com'
];

// Check if a domain is a listing aggregator (not a dealer's own website)
function isAggregatorDomain(domain: string): boolean {
  const lowerDomain = domain.toLowerCase();
  return AGGREGATOR_DOMAINS.some(agg => lowerDomain.includes(agg));
}

// Fetch dealer website and extract location info using AI
async function extractLocationFromWebsite(sourceUrl: string): Promise<{
  businessName?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  phone?: string;
  extractedFrom: string;
} | null> {
  try {
    // Extract domain from source URL
    const urlObj = new URL(sourceUrl);
    const domain = urlObj.hostname.replace(/^www\./, '');
    
    // Skip aggregator sites - they won't have dealer-specific location
    if (isAggregatorDomain(domain)) {
      console.log(`  Skipping aggregator domain: ${domain}`);
      return null;
    }
    
    console.log(`  Fetching dealer website: ${domain}`);
    
    // Fetch the homepage with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
    
    const response = await fetch(`https://${domain}`, {
      method: 'GET',
      signal: controller.signal,
      headers: { 
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html'
      },
      redirect: 'follow',
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      console.log(`  Website returned ${response.status}`);
      return null;
    }
    
    const html = await response.text();
    
    // Limit HTML size to avoid overwhelming AI
    const truncatedHtml = html.substring(0, 50000);
    
    // Use AI to extract location info from the page
    console.log(`  Extracting location from website content...`);
    
    const extractionResult = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{
          text: `Extract the business name and location/address information from this website HTML. Look for business name in the header, logo, title tag, or schema markup. Look for address, city, state, zip code, and phone number in the footer, header, contact section, or schema markup.

WEBSITE DOMAIN: ${domain}

HTML CONTENT:
${truncatedHtml}

Extract ONLY what you can find on this page. Return JSON:
{
  "businessName": "the actual business name from the website (not from URL)",
  "address": "street address if found",
  "city": "city if found", 
  "state": "2-letter state code if found",
  "zip": "zip code if found",
  "phone": "phone number if found",
  "found": true/false
}

If you cannot find location info, return {"found": false}`
        }]
      }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      }
    });
    
    const extractText = response.text || "";
    let extractParsed;
    try {
      let cleanText = (extractionResult.text || "").trim();
      if (cleanText.startsWith("```")) {
        cleanText = cleanText.replace(/^```json?\s*/, "").replace(/```\s*$/, "");
      }
      extractParsed = JSON.parse(cleanText);
    } catch {
      console.log(`  Failed to parse extraction result`);
      return null;
    }
    
    if (!extractParsed.found) {
      console.log(`  No location info found on website`);
      return null;
    }
    
    console.log(`  ✓ Extracted from website: ${extractParsed.city || '?'}, ${extractParsed.state || '?'} ${extractParsed.zip || ''}`);
    if (extractParsed.businessName) {
      console.log(`  ✓ Business name from website: ${extractParsed.businessName}`);
    }
    
    return {
      businessName: extractParsed.businessName || undefined,
      address: extractParsed.address || undefined,
      city: extractParsed.city || undefined,
      state: extractParsed.state || undefined,
      zip: extractParsed.zip || undefined,
      phone: extractParsed.phone || undefined,
      extractedFrom: domain
    };
    
  } catch (error: any) {
    console.log(`  Website extraction failed: ${error.message}`);
    return null;
  }
}

// Helper function to validate URL format and check for suspicious patterns
function basicUrlCheck(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  
  // Reject URLs that are too long
  if (url.length > 300) return null;
  
  // Reject URLs with repeated characters (likely AI hallucination)
  if (/(.)\1{5,}/.test(url) || /(-\d+){3,}/.test(url) || /(121){2,}/.test(url)) return null;
  
  // Basic URL format check
  if (!url.startsWith('http://') && !url.startsWith('https://')) return null;
  
  // Reject URLs with obviously fake placeholder patterns
  if (/0{6,}|9{6,}/.test(url)) return null;
  
  // Reject URLs with nonsense paths
  if (/fckimages|placeholder|example\.com/i.test(url)) return null;
  
  return url;
}

// Fast HTTP check with short timeout - returns null if unreachable
async function verifyUrl(url: string | null | undefined, label: string): Promise<string | null> {
  const checked = basicUrlCheck(url);
  if (!checked) return null;
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500); // 1.5 second timeout
    
    const response = await fetch(checked, {
      method: 'HEAD',
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Bot/1.0)' },
      redirect: 'follow',
    });
    
    clearTimeout(timeoutId);
    
    if (response.status >= 200 && response.status < 400) {
      console.log(`  ✓ ${label}: verified`);
      return checked;
    } else {
      console.log(`  ✗ ${label}: HTTP ${response.status}`);
      return null;
    }
  } catch (error) {
    console.log(`  ✗ ${label}: unreachable`);
    return null;
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export interface DealerLookupResult {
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
  
  // Extended contact information
  salesPhone: string | null;
  servicePhone: string | null;
  partsPhone: string | null;
  customerServicePhone: string | null;
  salesEmail: string | null;
  serviceEmail: string | null;
  partsEmail: string | null;
  customerServiceEmail: string | null;
  
  // Operating hours (JSON string)
  operatingHours: string | null;
  
  // Primary review site URLs
  reviewUrlGoogle: string | null;
  reviewUrlYelp: string | null;
  reviewUrlFacebook: string | null;
  reviewUrlBbb: string | null;
  reviewUrlTrustpilot: string | null;
  reviewUrlDealerrater: string | null;
  reviewUrlCarsCom: string | null;
  reviewUrlCargurus: string | null;
  reviewUrlRvTrader: string | null;
  reviewUrlBoatTrader: string | null;
  reviewUrlEdmunds: string | null;
  
  // Secondary review/directory sites
  reviewUrlYellowpages: string | null;
  reviewUrlMapquest: string | null;
  
  // Logo URL if found
  logoUrl: string | null;
}

export interface DealerLookupContext {
  sourceUrl?: string;
  city?: string;
  state?: string;
  zip?: string;
  vehicleTypes?: string[];
}

export async function lookupDealerInfo(dealerName: string, context?: DealerLookupContext): Promise<DealerLookupResult> {
  try {
    console.log(`\n=== AI Dealer Lookup: ${dealerName} ===`);
    if (context) {
      console.log(`  Context: ${JSON.stringify(context)}`);
    }

    // STEP 1: Extract dealer website domain from Source_URL (if available and not an aggregator)
    let dealerWebsiteDomain: string | null = null;
    let websiteExtraction: {
      address?: string;
      city?: string;
      state?: string;
      zip?: string;
      phone?: string;
      extractedFrom: string;
    } | null = null;
    
    if (context?.sourceUrl) {
      // Extract domain from Source_URL
      const urlMatch = context.sourceUrl.match(/https?:\/\/(?:www\.)?([^\/]+)/);
      if (urlMatch) {
        const domain = urlMatch[1];
        console.log(`  Source URL domain: ${domain}`);
        
        // Check if it's a dealer website (not an aggregator)
        const aggregators = [
          'rvtrader.com', 'rvusa.com', 'autotrader.com', 'cars.com', 'cargurus.com',
          'boattrader.com', 'boats.com', 'cycletrader.com', 'atvtrader.com',
          'truecar.com', 'carmax.com', 'vroom.com', 'carvana.com', 'shift.com',
          'facebook.com', 'craigslist.org', 'ebay.com', 'kijiji.ca'
        ];
        
        const isAggregator = aggregators.some(agg => domain.toLowerCase().includes(agg));
        
        if (!isAggregator) {
          dealerWebsiteDomain = domain;
          console.log(`  ✓ Detected dealer website: ${domain}`);
          
          // Fetch and extract location from dealer's actual website
          console.log(`  Fetching dealer homepage to extract address/phone...`);
          websiteExtraction = await extractLocationFromWebsite(`https://www.${domain}/`);
          
          if (!websiteExtraction) {
            // Try without www
            websiteExtraction = await extractLocationFromWebsite(`https://${domain}/`);
          }
          
          if (websiteExtraction) {
            console.log(`  ✓ EXTRACTED FROM DEALER WEBSITE (${websiteExtraction.extractedFrom}):`);
            console.log(`    Address: ${websiteExtraction.address || 'not found'}`);
            console.log(`    City: ${websiteExtraction.city || 'not found'}`);
            console.log(`    State: ${websiteExtraction.state || 'not found'}`);
            console.log(`    ZIP: ${websiteExtraction.zip || 'not found'}`);
            console.log(`    Phone: ${websiteExtraction.phone || 'not found'}`);
          } else {
            console.log(`  ✗ Could not extract data from dealer website`);
          }
        } else {
          console.log(`  ✗ Source URL is an aggregator (${domain}), skipping extraction`);
        }
      }
    }

    // STEP 2: Build context hints for AI (include website extraction if found)
    let contextHints = "";
    const hints: string[] = [];
    
    // If we extracted from website, tell AI to use that data
    if (websiteExtraction) {
      hints.push(`VERIFIED FROM THEIR ACTUAL WEBSITE (${websiteExtraction.extractedFrom}):`);
      if (websiteExtraction.address) hints.push(`  - Street Address: ${websiteExtraction.address}`);
      if (websiteExtraction.city) hints.push(`  - City: ${websiteExtraction.city}`);
      if (websiteExtraction.state) hints.push(`  - State: ${websiteExtraction.state}`);
      if (websiteExtraction.zip) hints.push(`  - ZIP: ${websiteExtraction.zip}`);
      if (websiteExtraction.phone) hints.push(`  - Phone: ${websiteExtraction.phone}`);
      if (dealerWebsiteDomain) hints.push(`  - Website: https://www.${dealerWebsiteDomain}/`);
      hints.push(`  USE THIS DATA - it was extracted directly from their website!`);
    } else if (context) {
      // Fall back to scraper hints
      if (context.city || context.state || context.zip) {
        const locationParts = [context.city, context.state, context.zip].filter(Boolean);
        hints.push(`Known location hints: ${locationParts.join(", ")}`);
      }
    }
    
    if (context?.vehicleTypes && context.vehicleTypes.length > 0) {
      hints.push(`They sell these vehicle types: ${context.vehicleTypes.join(", ")}`);
    }
    
    if (hints.length > 0) {
      contextHints = `\n\nADDITIONAL CONTEXT (use these hints to find the correct dealer):\n${hints.map(h => `- ${h}`).join("\n")}`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{
          text: `You are a business information lookup assistant. Find basic information about this vehicle dealership.

DEALER NAME TO LOOK UP: "${dealerName}"${contextHints}

TASK:
Find the following information about this dealership:

BASIC INFO:
1. Full business name
2. Street address
3. City
4. State (2-letter code)
5. ZIP code
6. Main phone number
7. Email address (REQUIRED - find it or derive from website domain, e.g., info@domain.com, sales@domain.com)
8. Website URL
9. Latitude and longitude coordinates
10. Types of vehicles they sell (from: RV, Boat, Cycle, ATV, Auto, Snowmobile, PWC)
11. Brief description (1-2 sentences)

OPERATING HOURS:
12. Business hours for each day of the week

GUIDELINES:
- Use the context hints provided to identify the correct business
- For email: This field is REQUIRED. If you cannot find the actual email, derive one from the website domain using common patterns like info@, sales@, contact@, or service@
- Use standard US phone format: (XXX) XXX-XXXX
- For coordinates, provide decimal degrees (e.g., 35.7796, -78.6382)
- For operating hours, use format like "9:00 AM - 5:00 PM" or "Closed"
- Set confidence to "high" if verified, "medium" if reasonably confident, "low" if inferred
- DO NOT generate or guess review site URLs - leave those fields null (we use a separate search service for that)

RESPONSE FORMAT (JSON only, no markdown):
{
  "name": "Full Business Name",
  "address": "123 Main Street",
  "city": "City Name",
  "state": "XX",
  "zipcode": "12345",
  "phone": "(XXX) XXX-XXXX",
  "email": "info@domain.com",
  "website": "https://www.example.com",
  "latitude": "35.7796",
  "longitude": "-78.6382",
  "shopTypes": ["RV"],
  "description": "Brief description",
  "confidence": "high|medium|low",
  "source": "Primary source of this information",
  "operatingHours": {
    "monday": "9:00 AM - 5:00 PM",
    "tuesday": "9:00 AM - 5:00 PM",
    "wednesday": "9:00 AM - 5:00 PM",
    "thursday": "9:00 AM - 5:00 PM",
    "friday": "9:00 AM - 5:00 PM",
    "saturday": "9:00 AM - 3:00 PM",
    "sunday": "Closed"
  }
}`
        }]
      }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      }
    });

    const text = response.text || "";
    console.log("AI Response:", text.substring(0, 2000) + (text.length > 2000 ? "..." : ""));

    let cleanedText = text.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.replace(/^```json\s*/, "").replace(/```\s*$/, "");
    } else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.replace(/^```\s*/, "").replace(/```\s*$/, "");
    }

    // Truncate if response is too long (likely malformed)
    if (cleanedText.length > 10000) {
      console.warn("AI response too long, likely malformed. Truncating...");
      // Try to find a valid JSON end point
      const lastBrace = cleanedText.lastIndexOf("}");
      if (lastBrace > 0 && lastBrace < 10000) {
        cleanedText = cleanedText.substring(0, lastBrace + 1);
      } else {
        throw new Error("AI response too long and malformed");
      }
    }

    let parsed;
    try {
      parsed = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error("Failed to parse AI response, attempting to extract valid JSON...");
      // Try to find the first complete JSON object
      const jsonMatch = cleanedText.match(/\{[\s\S]*?\}(?=\s*$)/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw parseError;
      }
    }
    
    // Validate website URL only (simplified - no review URL discovery)
    console.log("  Validating website URL...");
    const website = await verifyUrl(parsed.website, 'Website');

    // Derive email from website domain if not provided
    let email = parsed.email || "";
    if (!email && parsed.website) {
      try {
        const urlObj = new URL(parsed.website);
        const domain = urlObj.hostname.replace(/^www\./, '');
        email = `info@${domain}`;
        console.log(`  Derived email from website: ${email}`);
      } catch {
        // URL parsing failed, leave email empty
      }
    }

    // Process operating hours from AI
    let operatingHours: string | null = null;
    if (parsed.operatingHours && typeof parsed.operatingHours === 'object') {
      operatingHours = JSON.stringify(parsed.operatingHours);
    }

    // PRIORITIZE website-extracted data over AI data
    const finalAddress = websiteExtraction?.address || parsed.address || "";
    const finalCity = websiteExtraction?.city || parsed.city || context?.city || "";
    const finalState = websiteExtraction?.state || parsed.state || context?.state || "";
    const finalZip = websiteExtraction?.zip || parsed.zipcode || context?.zip || "";
    const finalPhone = websiteExtraction?.phone || parsed.phone || "";
    const finalWebsite = dealerWebsiteDomain ? `https://www.${dealerWebsiteDomain}/` : website;
    
    // Track data source
    const dataSource = websiteExtraction 
      ? `Extracted from ${websiteExtraction.extractedFrom} + AI supplemented`
      : (parsed.source || "AI inference");

    const result: DealerLookupResult = {
      name: parsed.name || dealerName,
      address: finalAddress,
      city: finalCity,
      state: finalState,
      zipcode: finalZip,
      phone: finalPhone,
      email,
      website: finalWebsite,
      mainPhone: finalPhone || null,
      mainEmail: email || null,
      latitude: parsed.latitude || null,
      longitude: parsed.longitude || null,
      shopTypes: parsed.shopTypes || context?.vehicleTypes || inferShopTypes(dealerName),
      description: parsed.description || null,
      confidence: websiteExtraction ? "high" : (parsed.confidence || "low"),
      source: dataSource,
      
      // Extended contact
      salesPhone: null,
      servicePhone: null,
      partsPhone: null,
      customerServicePhone: null,
      salesEmail: null,
      serviceEmail: null,
      partsEmail: null,
      customerServiceEmail: null,
      operatingHours,
      
      // Review URLs - always null here, will be populated by SerpAPI enrichment
      // (AI cannot reliably generate these without real-time web access)
      reviewUrlGoogle: null,
      reviewUrlYelp: null,
      reviewUrlFacebook: null,
      reviewUrlBbb: null,
      reviewUrlTrustpilot: null,
      reviewUrlDealerrater: null,
      reviewUrlCarsCom: null,
      reviewUrlCargurus: null,
      reviewUrlRvTrader: null,
      reviewUrlBoatTrader: null,
      reviewUrlEdmunds: null,
      reviewUrlYellowpages: null,
      reviewUrlMapquest: null,
      logoUrl: null, // Will be populated by SerpAPI enrichment
    };

    console.log(`✓ Dealer lookup complete (${result.confidence} confidence)`);
    console.log(`  Address: ${result.address}, ${result.city}, ${result.state} ${result.zipcode}`);
    console.log(`  Phone: ${result.phone}`);
    console.log(`  Shop Types: ${result.shopTypes.join(", ")}`);
    if (result.operatingHours) console.log(`  Operating Hours: Found by AI`);
    console.log(`  Review URLs & Logo: Will be fetched via SerpAPI enrichment`);

    // STEP 3: Website Verification - Extract address/phone/name from the AI-found website
    let websiteVerification: {
      verified: boolean;
      extractedFrom?: string;
      businessName?: string;
      address?: string;
      city?: string;
      state?: string;
      zip?: string;
      phone?: string;
      matchesAI?: {
        address: boolean;
        city: boolean;
        state: boolean;
        phone: boolean;
      };
    } = { verified: false };

    if (result.website) {
      console.log(`\n  === Website Verification ===`);
      console.log(`  Fetching dealer website: ${result.website}`);
      
      const extraction = await extractLocationFromWebsite(result.website);
      
      if (extraction) {
        websiteVerification = {
          verified: true,
          extractedFrom: extraction.extractedFrom,
          businessName: extraction.businessName,
          address: extraction.address,
          city: extraction.city,
          state: extraction.state,
          zip: extraction.zip,
          phone: extraction.phone,
          matchesAI: {
            address: !extraction.address || extraction.address.toLowerCase().includes(result.address?.toLowerCase()?.split(' ')[0] || '___'),
            city: !extraction.city || extraction.city.toLowerCase() === result.city?.toLowerCase(),
            state: !extraction.state || extraction.state.toLowerCase() === result.state?.toLowerCase(),
            phone: !extraction.phone || extraction.phone.replace(/\D/g, '').includes(result.phone?.replace(/\D/g, '').slice(-7) || '___'),
          }
        };
        
        console.log(`  ✓ Website data extracted from: ${extraction.extractedFrom}`);
        if (extraction.businessName) console.log(`    Website Business Name: ${extraction.businessName}`);
        console.log(`    Website Address: ${extraction.address || 'not found'}`);
        console.log(`    Website City: ${extraction.city || 'not found'}`);
        console.log(`    Website State: ${extraction.state || 'not found'}`);
        console.log(`    Website ZIP: ${extraction.zip || 'not found'}`);
        console.log(`    Website Phone: ${extraction.phone || 'not found'}`);
        
        // Check for mismatches
        const mismatches: string[] = [];
        if (extraction.city && extraction.city.toLowerCase() !== result.city?.toLowerCase()) {
          mismatches.push(`City: AI=${result.city} vs Website=${extraction.city}`);
        }
        if (extraction.state && extraction.state.toLowerCase() !== result.state?.toLowerCase()) {
          mismatches.push(`State: AI=${result.state} vs Website=${extraction.state}`);
        }
        
        if (mismatches.length > 0) {
          console.log(`  ⚠ MISMATCHES DETECTED:`);
          mismatches.forEach(m => console.log(`    - ${m}`));
          // If website says different city/state, prefer website data AND use website business name
          if (extraction.city && extraction.state) {
            console.log(`  → Using website-verified location`);
            result.city = extraction.city;
            result.state = extraction.state;
            if (extraction.zip) result.zipcode = extraction.zip;
            if (extraction.address) result.address = extraction.address;
            if (extraction.phone) result.phone = extraction.phone;
            // CRITICAL: Update the name if website extracted a different business name
            if (extraction.businessName && extraction.businessName.toLowerCase() !== result.name.toLowerCase()) {
              console.log(`  → Using website business name: ${extraction.businessName} (was: ${result.name})`);
              result.name = extraction.businessName;
            }
            result.source = `${result.source} (verified from website: ${extraction.extractedFrom})`;
          }
        } else {
          console.log(`  ✓ Website data matches AI data`);
          result.source = `${result.source} (confirmed by website)`;
        }
      } else {
        console.log(`  ✗ Could not extract data from website`);
      }
    }

    // Add website verification to result
    (result as any).websiteVerification = websiteVerification;

    return result;

  } catch (error) {
    console.error("Error looking up dealer:", error);

    return {
      name: dealerName,
      address: "",
      city: context?.city || "",
      state: context?.state || "",
      zipcode: context?.zip || "",
      phone: "",
      email: "",
      website: null,
      mainPhone: null,
      mainEmail: null,
      latitude: null,
      longitude: null,
      shopTypes: context?.vehicleTypes || inferShopTypes(dealerName),
      description: null,
      confidence: "low",
      source: "Unable to find information - manual entry required",
      
      salesPhone: null,
      servicePhone: null,
      partsPhone: null,
      customerServicePhone: null,
      salesEmail: null,
      serviceEmail: null,
      partsEmail: null,
      customerServiceEmail: null,
      operatingHours: null,
      reviewUrlGoogle: null,
      reviewUrlYelp: null,
      reviewUrlFacebook: null,
      reviewUrlBbb: null,
      reviewUrlTrustpilot: null,
      reviewUrlDealerrater: null,
      reviewUrlCarsCom: null,
      reviewUrlCargurus: null,
      reviewUrlRvTrader: null,
      reviewUrlBoatTrader: null,
      reviewUrlEdmunds: null,
      reviewUrlYellowpages: null,
      reviewUrlMapquest: null,
      logoUrl: null,
    };
  }
}

function inferShopTypes(dealerName: string): string[] {
  const name = dealerName.toLowerCase();
  const types: string[] = [];

  if (name.includes("rv") || name.includes("camper") || name.includes("motorhome") || name.includes("trailer")) {
    types.push("RV");
  }
  if (name.includes("boat") || name.includes("marine") || name.includes("yacht")) {
    types.push("Boat");
  }
  if (name.includes("cycle") || name.includes("motorcycle") || name.includes("harley") || name.includes("honda") || name.includes("yamaha") || name.includes("kawasaki") || name.includes("suzuki")) {
    types.push("Cycle");
  }
  if (name.includes("atv") || name.includes("utv") || name.includes("side by side") || name.includes("polaris") || name.includes("can-am")) {
    types.push("ATV");
  }
  if (name.includes("auto") || name.includes("car") || name.includes("truck") || name.includes("ford") || name.includes("chevy") || name.includes("toyota")) {
    types.push("Auto");
  }
  if (name.includes("snowmobile") || name.includes("ski-doo") || name.includes("arctic cat")) {
    types.push("Snowmobile");
  }
  if (name.includes("pwc") || name.includes("jet ski") || name.includes("waverunner") || name.includes("sea-doo")) {
    types.push("PWC");
  }

  if (types.length === 0) {
    types.push("RV");
  }

  return types;
}
