import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const { address, city, state, zipcode } = body;

    if (!address && !city && !state && !zipcode) {
      return NextResponse.json({ error: "At least one address component required" }, { status: 400 });
    }

    const searchQuery = [address, city, state, zipcode, "USA"].filter(Boolean).join(", ");

    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&addressdetails=1&countrycodes=us`;
    
    const response = await fetch(nominatimUrl, {
      headers: {
        'User-Agent': 'SearchShop/1.0 (Vehicle Marketplace)',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });

    if (!response.ok) {
      console.error("Nominatim API error:", response.status);
      return NextResponse.json({ error: "Geocoding service unavailable" }, { status: 502 });
    }

    const results = await response.json();
    
    if (!results || results.length === 0) {
      const simpleQuery = [city, state, zipcode].filter(Boolean).join(", ");
      
      const retryUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(simpleQuery)}&limit=1&countrycodes=us`;
      const retryResponse = await fetch(retryUrl, {
        headers: {
          'User-Agent': 'SearchShop/1.0 (Vehicle Marketplace)',
          'Accept-Language': 'en-US,en;q=0.9'
        }
      });
      
      const retryResults = await retryResponse.json();
      if (!retryResults || retryResults.length === 0) {
        return NextResponse.json({ error: "Could not find coordinates for this address" }, { status: 404 });
      }
      
      const result = retryResults[0];
      return NextResponse.json({
        latitude: parseFloat(result.lat).toFixed(7),
        longitude: parseFloat(result.lon).toFixed(7),
        displayName: result.display_name,
        confidence: "low",
      });
    }

    const result = results[0];
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);

    return NextResponse.json({
      latitude: lat.toFixed(7),
      longitude: lng.toFixed(7),
      displayName: result.display_name,
      confidence: result.importance > 0.5 ? "high" : result.importance > 0.3 ? "medium" : "low",
    });
  } catch (error) {
    console.error("Forward geocode error:", error);
    return NextResponse.json({ error: "Failed to geocode address" }, { status: 500 });
  }
}
