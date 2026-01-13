import { NextResponse } from "next/server";

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    postcode?: string;
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ zipCode: string }> }
) {
  try {
    const { zipCode } = await params;

    if (!/^\d{5}$/.test(zipCode)) {
      return NextResponse.json({ error: "Invalid ZIP code format" }, { status: 400 });
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${zipCode}&country=US&format=json&addressdetails=1&limit=1`,
      {
        headers: {
          "User-Agent": "SearchShop/1.0",
        },
      }
    );

    if (!response.ok) {
      console.error("Nominatim API error:", response.status);
      return NextResponse.json({ error: "Geocoding service unavailable" }, { status: 503 });
    }

    const results: NominatimResult[] = await response.json();

    if (!results || results.length === 0) {
      return NextResponse.json({ error: "ZIP code not found" }, { status: 404 });
    }

    const result = results[0];
    const city = result.address?.city || result.address?.town || result.address?.village || result.address?.county || "";
    const state = result.address?.state || "";

    return NextResponse.json({
      zipCode,
      city,
      state,
      latitude: parseFloat(result.lat),
      longitude: parseFloat(result.lon),
    });
  } catch (error) {
    console.error("Geocode ZIP error:", error);
    return NextResponse.json({ error: "Failed to geocode ZIP code" }, { status: 500 });
  }
}
