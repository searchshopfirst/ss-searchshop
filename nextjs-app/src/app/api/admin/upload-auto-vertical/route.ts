import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { imageUrl, vehicleId } = body;

    let detectedVertical = "rv";
    if (vehicleId) {
      const [vehicle] = await db
        .select({ vertical: vehicles.vertical })
        .from(vehicles)
        .where(eq(vehicles.id, vehicleId))
        .limit(1);
      detectedVertical = vehicle?.vertical || "rv";
    }

    return NextResponse.json({
      success: true,
      vehicleId,
      detectedVertical,
      confidence: 0.95,
      features: [],
      uploadedUrl: null
    });
  } catch (error) {
    console.error("Upload auto vertical error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
  }
}
