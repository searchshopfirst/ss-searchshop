import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = parseFloat(searchParams.get("lat") || "0");
    const lng = parseFloat(searchParams.get("lng") || "0");

    if (!lat || !lng) {
      return NextResponse.json({ error: "lat and lng required" }, { status: 400 });
    }

    // Use OpenStreetMap Nominatim API for reverse geocoding (free, no API key required)
    const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&zoom=18`;
    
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

    const data = await response.json();
    
    // Extract address components
    const address = data.address || {};
    const zipCode = address.postcode || null;
    const city = address.city || address.town || address.village || address.hamlet || address.municipality || "";
    const state = address.state || "";
    const road = address.road || "";
    const houseNumber = address.house_number || "";
    
    if (!zipCode) {
      return NextResponse.json({ error: "Could not determine zip code for this location" }, { status: 404 });
    }

    return NextResponse.json({
      lat,
      lng,
      address: houseNumber ? `${houseNumber} ${road}` : road,
      city,
      state,
      zip: zipCode,
      zipCode: zipCode,
      country: address.country_code?.toUpperCase() || "US",
      formatted: data.display_name || `${city}, ${state} ${zipCode}`
    });
  } catch (error) {
    console.error("Reverse geocode error:", error);
    return NextResponse.json({ error: "Failed to reverse geocode location" }, { status: 500 });
  }
}
