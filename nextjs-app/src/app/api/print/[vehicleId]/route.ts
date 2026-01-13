import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  try {
    const { vehicleId } = await params;

    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);

    if (!vehicle) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    let dealer = null;
    if (vehicle.dealerId) {
      const [d] = await db.select().from(dealers).where(eq(dealers.id, vehicle.dealerId)).limit(1);
      dealer = d;
    }

    return NextResponse.json({
      vehicleId,
      printData: {
        title: vehicle.title || `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        price: vehicle.advertisedPrice ? `$${vehicle.advertisedPrice.toLocaleString()}` : "Contact for Price",
        specs: { year: vehicle.year, make: vehicle.make, model: vehicle.model },
        images: vehicle.imageUrls || [],
        dealer: dealer ? { name: dealer.name, phone: dealer.phone } : null
      }
    });
  } catch (error) {
    console.error("Print data error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
