import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const vertical = searchParams.get("vertical");

  const templates = [
    {
      id: 1,
      name: "Facebook Ad - Square",
      size: "1080x1080",
      vertical: "rv",
      previewUrl: null,
      fields: ["title", "price", "image", "dealerLogo"],
      enabled: true,
    },
    {
      id: 2,
      name: "Facebook Ad - Story",
      size: "1080x1920",
      vertical: "rv",
      previewUrl: null,
      fields: ["title", "price", "image", "cta"],
      enabled: true,
    },
    {
      id: 3,
      name: "Google Display - Leaderboard",
      size: "728x90",
      vertical: null,
      previewUrl: null,
      fields: ["title", "price", "dealerName"],
      enabled: true,
    },
  ];

  let filtered = templates;
  if (vertical) {
    filtered = templates.filter((t) => t.vertical === vertical || t.vertical === null);
  }

  return NextResponse.json({ templates: filtered });
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, templateId, vehicleId, customizations } = body;

    if (action === "generate") {
      if (!templateId || !vehicleId) {
        return NextResponse.json({ error: "templateId and vehicleId required" }, { status: 400 });
      }

      const [vehicle] = await db
        .select()
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId))
        .limit(1);

      const banner = {
        id: Date.now(),
        templateId,
        vehicleId,
        vehicleTitle: vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : "Vehicle",
        imageUrl: `https://placeholder.com/banner-${Date.now()}.png`,
        generatedAt: new Date().toISOString(),
        customizations,
      };

      return NextResponse.json({ banner });
    }

    if (action === "batch-generate") {
      const { vehicleIds, templateIds } = body;
      
      if (!vehicleIds || !templateIds) {
        return NextResponse.json({ error: "vehicleIds and templateIds required" }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        jobId: Date.now(),
        totalBanners: vehicleIds.length * templateIds.length,
        estimatedTime: `${vehicleIds.length * templateIds.length * 2} seconds`,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
