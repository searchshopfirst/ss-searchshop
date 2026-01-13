import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { adZones } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const zones = await db
      .select({ sizes: adZones.sizes })
      .from(adZones)
      .limit(50);

    const allSizes = new Map<string, { width: number; height: number; name: string }>();
    
    zones.forEach(z => {
      if (z.sizes) {
        try {
          const parsed = JSON.parse(z.sizes);
          if (Array.isArray(parsed)) {
            parsed.forEach((size: any) => {
              const key = `${size.width}x${size.height}`;
              if (!allSizes.has(key)) {
                allSizes.set(key, {
                  width: size.width,
                  height: size.height,
                  name: size.name || key
                });
              }
            });
          }
        } catch {}
      }
    });

    const standardSizes = [
      { id: "facebook-square", name: "Facebook Square", width: 1080, height: 1080, platform: "facebook" },
      { id: "facebook-story", name: "Facebook Story", width: 1080, height: 1920, platform: "facebook" },
      { id: "facebook-landscape", name: "Facebook Landscape", width: 1200, height: 628, platform: "facebook" },
      { id: "instagram-square", name: "Instagram Square", width: 1080, height: 1080, platform: "instagram" },
      { id: "instagram-story", name: "Instagram Story", width: 1080, height: 1920, platform: "instagram" },
      { id: "google-leaderboard", name: "Google Leaderboard", width: 728, height: 90, platform: "google" },
      { id: "google-rectangle", name: "Google Rectangle", width: 300, height: 250, platform: "google" },
      { id: "google-skyscraper", name: "Google Skyscraper", width: 160, height: 600, platform: "google" },
    ];

    return NextResponse.json({ sizes: standardSizes });
  } catch (error) {
    console.error("Get ad sizes error:", error);
    return NextResponse.json({ sizes: [] });
  }
}
