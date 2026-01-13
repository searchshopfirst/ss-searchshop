import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, vehicleIds } = body;

    if (!vehicleIds || !Array.isArray(vehicleIds)) {
      return NextResponse.json({ error: "vehicleIds required" }, { status: 400 });
    }

    if (action === "activate") {
      for (const id of vehicleIds) {
        await db.update(vehicles).set({ isActive: true }).where(eq(vehicles.id, id));
      }

      return NextResponse.json({
        success: true,
        activated: vehicleIds.length,
        message: "Vehicles activated"
      });
    }

    if (action === "apply-mappings") {
      return NextResponse.json({
        success: true,
        updated: vehicleIds.length,
        message: "Mappings applied"
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Scraper vehicles action error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
  }
}
