import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ipZipcodeMapping } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const zip = searchParams.get("zip");

  if (!zip) {
    return NextResponse.json({ error: "ZIP code required" }, { status: 400 });
  }

  try {
    const zipData: Record<string, { city: string; state: string; lat: number; lng: number }> = {
      "85001": { city: "Phoenix", state: "AZ", lat: 33.4484, lng: -112.0740 },
      "75001": { city: "Dallas", state: "TX", lat: 32.7767, lng: -96.7970 },
      "90210": { city: "Beverly Hills", state: "CA", lat: 34.0901, lng: -118.4065 },
      "10001": { city: "New York", state: "NY", lat: 40.7128, lng: -74.0060 },
      "33101": { city: "Miami", state: "FL", lat: 25.7617, lng: -80.1918 },
      "60601": { city: "Chicago", state: "IL", lat: 41.8781, lng: -87.6298 },
      "98101": { city: "Seattle", state: "WA", lat: 47.6062, lng: -122.3321 },
      "80201": { city: "Denver", state: "CO", lat: 39.7392, lng: -104.9903 },
    };

    const data = zipData[zip];
    if (!data) {
      return NextResponse.json({ 
        zip, 
        city: "Unknown", 
        state: "XX", 
        lat: 39.8283, 
        lng: -98.5795,
        valid: false
      });
    }

    return NextResponse.json({ zip, ...data, valid: true });
  } catch (error) {
    console.error("Zipcode lookup error:", error);
    return NextResponse.json({ error: "Failed to lookup ZIP code" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { zip, zipcode, ipAddress } = body;
    const zipCode = zip || zipcode;

    if (!zipCode) {
      return NextResponse.json({ error: "ZIP code required" }, { status: 400 });
    }

    if (ipAddress) {
      try {
        await db
          .insert(ipZipcodeMapping)
          .values({
            ipAddress,
            zipcode: zipCode,
            lastUsed: new Date(),
          })
          .onConflictDoUpdate({
            target: ipZipcodeMapping.ipAddress,
            set: {
              zipcode: zipCode,
              lastUsed: new Date(),
            }
          });
      } catch (e) {
        console.error("IP zipcode mapping error:", e);
      }
    }

    // Look up zip code data
    const zipData: Record<string, { city: string; state: string; lat: number; lng: number }> = {
      "85001": { city: "Phoenix", state: "AZ", lat: 33.4484, lng: -112.0740 },
      "75001": { city: "Dallas", state: "TX", lat: 32.7767, lng: -96.7970 },
      "90210": { city: "Beverly Hills", state: "CA", lat: 34.0901, lng: -118.4065 },
      "10001": { city: "New York", state: "NY", lat: 40.7128, lng: -74.0060 },
      "33101": { city: "Miami", state: "FL", lat: 25.7617, lng: -80.1918 },
      "60601": { city: "Chicago", state: "IL", lat: 41.8781, lng: -87.6298 },
      "98101": { city: "Seattle", state: "WA", lat: 47.6062, lng: -122.3321 },
      "80201": { city: "Denver", state: "CO", lat: 39.7392, lng: -104.9903 },
      "32256": { city: "Jacksonville", state: "FL", lat: 30.1801, lng: -81.5392 },
    };

    const data = zipData[zipCode] || { city: "Unknown", state: "XX", lat: 39.8283, lng: -98.5795 };

    return NextResponse.json({
      zip: zipCode,
      zipcode: zipCode,
      city: data.city,
      state: data.state,
      lat: data.lat,
      lng: data.lng,
      valid: !!zipData[zipCode]
    });
  } catch (error) {
    console.error("Zipcode save error:", error);
    return NextResponse.json({ error: "Failed to save ZIP code" }, { status: 500 });
  }
}
