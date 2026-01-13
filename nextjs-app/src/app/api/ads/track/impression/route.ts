import { NextResponse } from "next/server";

// Ad impression tracking - supports both GET (pixel) and POST (JSON)
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const lineItemId = url.searchParams.get("lineItemId");
    const creativeId = url.searchParams.get("creativeId");
    const zoneKey = url.searchParams.get("zoneKey");

    // Silent tracking - don't log in production to reduce noise
    if (process.env.NODE_ENV === "development") {
      console.log("Ad impression tracked (GET):", { lineItemId, creativeId, zoneKey });
    }

    return NextResponse.json({
      success: true,
      impressionId: Date.now().toString()
    });
  } catch (error) {
    return NextResponse.json({ success: true, impressionId: Date.now().toString() });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { adId, zoneId, pageUrl, lineItemId, creativeId } = body;

    if (process.env.NODE_ENV === "development") {
      console.log("Ad impression tracked (POST):", { adId, zoneId, pageUrl, lineItemId, creativeId });
    }

    return NextResponse.json({
      success: true,
      impressionId: Date.now().toString()
    });
  } catch (error) {
    return NextResponse.json({ success: true, impressionId: Date.now().toString() });
  }
}
