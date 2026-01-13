import { NextResponse } from "next/server";

// Ad viewable tracking - supports both GET (pixel) and POST (JSON)
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const lineItemId = url.searchParams.get("lineItemId");
    const creativeId = url.searchParams.get("creativeId");
    const zoneKey = url.searchParams.get("zoneKey");

    if (process.env.NODE_ENV === "development") {
      console.log("Ad viewable tracked (GET):", { lineItemId, creativeId, zoneKey });
    }

    return NextResponse.json({
      success: true,
      tracked: true
    });
  } catch (error) {
    return NextResponse.json({ success: true, tracked: false });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { impressionId, viewTime } = body;

    if (process.env.NODE_ENV === "development") {
      console.log("Ad viewable tracked (POST):", { impressionId, viewTime });
    }

    return NextResponse.json({
      success: true,
      tracked: true
    });
  } catch (error) {
    return NextResponse.json({ success: true, tracked: false });
  }
}
