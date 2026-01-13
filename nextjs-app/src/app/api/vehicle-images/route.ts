import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { seoSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const VEHICLE_TYPES = ['atv', 'auto', 'boat', 'cycle', 'rv', 'snowmobile'] as const;
const DEFAULT_IMAGES: Record<string, string> = {
  atv: "/home-page/vehicle-cards/atv-card.jpg",
  auto: "/home-page/vehicle-cards/auto-card.jpg",
  boat: "/home-page/vehicle-cards/boat-card.jpg",
  cycle: "/home-page/vehicle-cards/motorcycle-card.jpg",
  rv: "/home-page/vehicle-cards/rv-card.jpg",
  snowmobile: "/home-page/vehicle-cards/snowmobile-card.jpg",
};

export async function GET() {
  try {
    const images: Record<string, string> = { ...DEFAULT_IMAGES };

    for (const type of VEHICLE_TYPES) {
      const key = `vehicle_image_${type}`;
      const setting = await db.query.seoSettings.findFirst({
        where: eq(seoSettings.settingKey, key),
      });
      if (setting?.settingValue) {
        images[type] = setting.settingValue;
      }
    }

    return NextResponse.json({ images }, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error("Error fetching vehicle images:", error);
    return NextResponse.json({ images: DEFAULT_IMAGES });
  }
}
