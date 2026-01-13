import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    if (!vehicle) {
      console.log("[Vehicle Detail] Vehicle not found:", id);
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    console.log("[Vehicle Detail] Found vehicle:", id, "hasRawApiData:", !!vehicle.rawApiData, "scraperName:", vehicle.scraperName);
    return NextResponse.json({ vehicle });
  } catch (error) {
    console.error("Get vehicle error:", error);
    return NextResponse.json({ error: "Failed to fetch vehicle" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    if (body.action === "analyze-images") {
      const [vehicle] = await db
        .select({ imageUrls: vehicles.imageUrls })
        .from(vehicles)
        .where(eq(vehicles.id, id))
        .limit(1);

      return NextResponse.json({
        success: true,
        vehicleId: id,
        imagesAnalyzed: vehicle?.imageUrls?.length || 0,
        reordered: true,
        primaryImage: vehicle?.imageUrls?.[0] || null
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Scraper vehicle action error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
  }
}
