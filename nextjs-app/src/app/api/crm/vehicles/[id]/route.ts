import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const apiKey = request.headers.get("x-api-key");
  
  if (!apiKey || apiKey !== process.env.CRM_API_KEY) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);

    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    let dealer = null;
    if (vehicle.dealerId) {
      const [d] = await db.select().from(dealers).where(eq(dealers.id, vehicle.dealerId)).limit(1);
      dealer = d;
    }

    return NextResponse.json({
      vehicle: { ...vehicle, dealer }
    });
  } catch (error) {
    console.error("CRM vehicle error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
