import { NextResponse } from "next/server";

interface IpApiResponse {
  status: string;
  city?: string;
  regionName?: string;
  region?: string;
  country?: string;
  countryCode?: string;
  zip?: string;
  lat?: number;
  lon?: number;
  timezone?: string;
  query?: string;
}

const locationCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  try {
    const forwardedFor = request.headers.get("x-forwarded-for");
    const realIp = request.headers.get("x-real-ip");
    const cfConnectingIp = request.headers.get("cf-connecting-ip");
    
    let ip = cfConnectingIp || forwardedFor?.split(",")[0]?.trim() || realIp || "unknown";
    
    if (ip === "127.0.0.1" || ip === "::1" || ip === "unknown" || ip.startsWith("10.") || ip.startsWith("172.") || ip.startsWith("192.168.")) {
      return NextResponse.json({
        ip,
        city: null,
        state: null,
        region: null,
        regionCode: null,
        country: "US",
        postal: null,
        zip: null,
        lat: null,
        lng: null,
        timezone: null,
        detected: false,
        message: "Could not detect location from local/private IP"
      });
    }

    const cached = locationCache.get(ip);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data);
    }

    const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,city,regionName,region,country,countryCode,zip,lat,lon,timezone,query`, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`IP API returned status ${response.status}`);
    }

    const data: IpApiResponse = await response.json();

    if (data.status !== "success") {
      return NextResponse.json({
        ip,
        city: null,
        state: null,
        region: null,
        regionCode: null,
        country: "US",
        postal: null,
        zip: null,
        lat: null,
        lng: null,
        timezone: null,
        detected: false,
        message: "IP geolocation lookup failed"
      });
    }

    const location = {
      ip: data.query || ip,
      city: data.city || null,
      state: data.regionName || null,
      region: data.regionName || null,
      regionCode: data.region || null,
      country: data.countryCode || data.country || "US",
      postal: data.zip || null,
      zip: data.zip || null,
      lat: data.lat || null,
      lng: data.lon || null,
      timezone: data.timezone || null,
      detected: true
    };

    locationCache.set(ip, { data: location, timestamp: Date.now() });

    if (locationCache.size > 10000) {
      const oldestKey = locationCache.keys().next().value;
      if (oldestKey) locationCache.delete(oldestKey);
    }

    return NextResponse.json(location);
  } catch (error) {
    console.error("Location detect error:", error);
    return NextResponse.json({
      ip: "unknown",
      city: null,
      state: null,
      region: null,
      regionCode: null,
      country: "US",
      postal: null,
      zip: null,
      lat: null,
      lng: null,
      timezone: null,
      detected: false,
      message: "Error detecting location"
    });
  }
}
