import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendPriceRequestEmail, VehicleInfo } from "@/lib/services/email";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleId, name, email, phone } = body;

    if (!vehicleId || !name || !email) {
      return NextResponse.json({ error: "vehicleId, name, and email are required" }, { status: 400 });
    }

    const [vehicle] = await db.select({ 
      dealerId: vehicles.dealerId, 
      title: vehicles.title,
      year: vehicles.year,
      make: vehicles.make,
      model: vehicles.model,
      advertisedPrice: vehicles.advertisedPrice,
      mileage: vehicles.mileage,
      vin: vehicles.vin,
      stockNumber: vehicles.stockNumber,
      vertical: vehicles.vertical
    }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);

    if (vehicle?.dealerId) {
      await db.insert(leads).values({
        dealerId: vehicle.dealerId,
        vehicleId,
        name,
        email,
        phone: phone || null,
        message: "Price Quote Request",
        leadType: "request_info"
      });

      // Send email notification to dealer using routing email with fallback
      try {
        const [dealer] = await db.select({ 
          email: dealers.email,
          leadRoutingRequestPrice: dealers.leadRoutingRequestPrice 
        }).from(dealers).where(eq(dealers.id, vehicle.dealerId)).limit(1);
        
        const vehicleInfo: VehicleInfo = {
          id: vehicleId,
          title: vehicle.title || "Vehicle",
          year: vehicle.year || undefined,
          make: vehicle.make || undefined,
          model: vehicle.model || undefined,
          price: vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined,
          mileage: vehicle.mileage || undefined,
          vin: vehicle.vin || undefined,
          stockNumber: vehicle.stockNumber || undefined,
          vertical: vehicle.vertical || undefined
        };
        
        // Use routing email if set, otherwise fall back to main dealer email
        const targetEmail = dealer?.leadRoutingRequestPrice || dealer?.email;
        if (targetEmail) {
          await sendPriceRequestEmail(targetEmail, vehicleInfo, name, email, phone || "Not provided");
        }
      } catch (emailError) {
        console.error("Failed to send price request email:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      requestId: Date.now(),
      vehicleId,
      status: "sent",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Request price error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
