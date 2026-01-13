import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

function getOptimizedImageUrl(url: string, options: any = {}) {
  return url;
}

function getThumbnailUrl(url: string) {
  return url;
}

function filterValidImages(urls: string[]) {
  return urls.filter(u => u && typeof u === 'string');
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { url, urls, options } = body;

    if (url) {
      const optimized = getOptimizedImageUrl(url, options || {});
      const thumbnail = getThumbnailUrl(url);
      
      return NextResponse.json({
        original: url,
        optimized,
        thumbnail,
      });
    }

    if (urls && Array.isArray(urls)) {
      const validImages = filterValidImages(urls);
      const optimized = validImages.map((u) => ({
        original: u,
        optimized: getOptimizedImageUrl(u, options || {}),
        thumbnail: getThumbnailUrl(u),
      }));

      return NextResponse.json({
        images: optimized,
        validCount: validImages.length,
        filteredCount: urls.length - validImages.length,
      });
    }

    return NextResponse.json({ error: "Provide url or urls" }, { status: 400 });
  } catch (error) {
    console.error("Image processing error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vehicleId = searchParams.get("vehicleId");

    if (vehicleId) {
      const [vehicle] = await db
        .select({ images: vehicles.images })
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId))
        .limit(1);
      
      const images = ((vehicle?.images as string[]) || []).map((url: string, i: number) => ({
        url,
        order: i + 1,
        analyzed: true
      }));

      return NextResponse.json({ images, queue: { pending: 0, processing: 0, completed: 0, failed: 0 } });
    }

    return NextResponse.json({ queue: { pending: 0, processing: 0, completed: 0, failed: 0 } });
  } catch (error) {
    console.error("Get images error:", error);
    return NextResponse.json({ queue: {} });
  }
}
