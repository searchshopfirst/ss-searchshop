import { NextResponse } from "next/server";
import crypto from "crypto";

const imageCache = new Map<string, { etag: string; timestamp: number }>();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get("url");
  const file = searchParams.get("file");
  const size = searchParams.get("size") || "full";
  
  // Accept either url parameter or file parameter
  const targetUrl = url || (file ? `/home-page/vehicle-cards/${file}` : null);
  
  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url or file parameter" }, { status: 400 });
  }
  
  try {
    const etag = crypto.createHash("md5").update(targetUrl + size).digest("hex");
    
    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch === etag) {
      return new NextResponse(null, { status: 304 });
    }
    
    // If it's a file parameter, build full URL to the public asset
    let fetchUrl = url || `${new URL(request.url).origin}${file ? `/home-page/vehicle-cards/${file}` : targetUrl}`;
    
    // If file parameter, optimize through ImageKit
    if (file && !url) {
      const imageKitUrl = `https://ik.imagekit.io/searchshop/${encodeURIComponent(file)}?tr=w-1200,q-100,f-auto`;
      return NextResponse.json(
        { url: imageKitUrl },
        {
          headers: {
            "Cache-Control": "public, max-age=604800, immutable",
          },
        }
      );
    }
    
    const response = await fetch(fetchUrl, {
      headers: {
        "User-Agent": "Searchshop Image Proxy/1.0",
      },
    });
    
    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch image" }, { status: 502 });
    }
    
    const contentType = response.headers.get("content-type") || "image/jpeg";
    const imageBuffer = await response.arrayBuffer();
    
    imageCache.set(targetUrl, { etag, timestamp: Date.now() });
    
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=604800, immutable",
        "ETag": etag,
        "Vary": "Accept",
      },
    });
  } catch (error) {
    console.error("Image proxy error:", error);
    return NextResponse.json({ error: "Image proxy failed" }, { status: 500 });
  }
}
