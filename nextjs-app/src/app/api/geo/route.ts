import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

interface GeoLocation {
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const zip = searchParams.get("zip");
    const ip = searchParams.get("ip");

    if (zip) {
      const location = lookupZip(zip);
      if (location) {
        return NextResponse.json({ location });
      }
      return NextResponse.json({ error: "ZIP not found" }, { status: 404 });
    }

    if (ip) {
      const location: GeoLocation = {
        city: "Phoenix",
        state: "AZ",
        zip: "85001",
        lat: 33.4484,
        lng: -112.074,
      };
      return NextResponse.json({ location });
    }

    const forwarded = request.headers.get("x-forwarded-for");
    const clientIp = forwarded?.split(",")[0] || "127.0.0.1";

    const location: GeoLocation = {
      city: "Phoenix",
      state: "AZ",
      zip: "85001",
      lat: 33.4484,
      lng: -112.074,
    };

    return NextResponse.json({ location, ip: clientIp });
  } catch (error) {
    console.error("Geo lookup error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

function lookupZip(zip: string): GeoLocation | null {
  const zipData: Record<string, GeoLocation> = {
    "85001": { city: "Phoenix", state: "AZ", zip: "85001", lat: 33.4484, lng: -112.074 },
    "75001": { city: "Dallas", state: "TX", zip: "75001", lat: 32.7767, lng: -96.797 },
    "80202": { city: "Denver", state: "CO", zip: "80202", lat: 39.7392, lng: -104.9903 },
    "90210": { city: "Beverly Hills", state: "CA", zip: "90210", lat: 34.0901, lng: -118.4065 },
    "10001": { city: "New York", state: "NY", zip: "10001", lat: 40.7484, lng: -73.9967 },
    "33101": { city: "Miami", state: "FL", zip: "33101", lat: 25.7617, lng: -80.1918 },
    "98101": { city: "Seattle", state: "WA", zip: "98101", lat: 47.6062, lng: -122.3321 },
  };

  return zipData[zip] || null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { lat, lng } = body;

    if (typeof lat !== "number" || typeof lng !== "number") {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }

    const location: GeoLocation = {
      city: "Phoenix",
      state: "AZ",
      zip: "85001",
      lat,
      lng,
    };

    return NextResponse.json({ location });
  } catch (error) {
    console.error("Reverse geocode error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
