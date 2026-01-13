import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleId, method, recipientEmail } = body;

    if (!vehicleId || !method) {
      return NextResponse.json({ error: "vehicleId and method are required" }, { status: 400 });
    }

    const [vehicle] = await db.select({ vertical: vehicles.vertical }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);

    return NextResponse.json({
      success: true,
      vehicleId,
      method,
      shareUrl: `/${vehicle?.vertical || "rv"}/${vehicleId}`,
      sharedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Share error:", error);
    return NextResponse.json({ error: "Failed to share" }, { status: 500 });
  }
}
