import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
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

    return NextResponse.json({ images });
  } catch (error) {
    console.error("Error fetching vehicle images:", error);
    return NextResponse.json({ images: DEFAULT_IMAGES });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleType, imageUrl } = body;

    if (!vehicleType || !VEHICLE_TYPES.includes(vehicleType)) {
      return NextResponse.json({ error: "Invalid vehicle type" }, { status: 400 });
    }

    if (!imageUrl || typeof imageUrl !== 'string') {
      return NextResponse.json({ error: "Image URL required" }, { status: 400 });
    }

    const key = `vehicle_image_${vehicleType}`;
    
    const existing = await db.query.seoSettings.findFirst({
      where: eq(seoSettings.settingKey, key),
    });

    if (existing) {
      await db
        .update(seoSettings)
        .set({ settingValue: imageUrl, updatedAt: new Date() })
        .where(eq(seoSettings.settingKey, key));
    } else {
      await db.insert(seoSettings).values({
        settingKey: key,
        settingValue: imageUrl,
        settingType: "text",
        description: `Vehicle type image for ${vehicleType}`,
        isSystem: false,
      });
    }

    return NextResponse.json({
      success: true,
      vehicleType,
      imageUrl,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error updating vehicle image:", error);
    return NextResponse.json({ error: "Failed to update image" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vehicleType = searchParams.get("vehicleType");

    if (!vehicleType || !VEHICLE_TYPES.includes(vehicleType as any)) {
      return NextResponse.json({ error: "Invalid vehicle type" }, { status: 400 });
    }

    const key = `vehicle_image_${vehicleType}`;
    await db.delete(seoSettings).where(eq(seoSettings.settingKey, key));

    return NextResponse.json({
      success: true,
      vehicleType,
      message: "Reset to default image",
    });
  } catch (error) {
    console.error("Error resetting vehicle image:", error);
    return NextResponse.json({ error: "Failed to reset image" }, { status: 500 });
  }
}
