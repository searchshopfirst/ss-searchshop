import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, dealers, vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendContactDealerEmail, VehicleInfo } from "@/lib/services/email";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { dealerId, vehicleId, name, email, phone, message } = body;

    if (!dealerId || !name || !email) {
      return NextResponse.json({ error: "dealerId, name, and email are required" }, { status: 400 });
    }

    const [lead] = await db.insert(leads).values({
      dealerId,
      vehicleId: vehicleId || null,
      name,
      email,
      phone: phone || null,
      message: message || null,
      leadType: "request_info"
    }).returning();

    // Send email notification to dealer using routing email with fallback
    try {
      const [dealer] = await db.select({ 
        email: dealers.email, 
        name: dealers.name,
        leadRoutingContactDealer: dealers.leadRoutingContactDealer 
      }).from(dealers).where(eq(dealers.id, dealerId)).limit(1);
      
      let vehicleInfo: VehicleInfo = { id: vehicleId || "", title: "General Inquiry" };
      if (vehicleId) {
        const [vehicle] = await db.select({ 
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
        if (vehicle) {
          vehicleInfo = {
            id: vehicleId,
            title: vehicle.title || "Vehicle Inquiry",
            year: vehicle.year || undefined,
            make: vehicle.make || undefined,
            model: vehicle.model || undefined,
            price: vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined,
            mileage: vehicle.mileage || undefined,
            vin: vehicle.vin || undefined,
            stockNumber: vehicle.stockNumber || undefined,
            vertical: vehicle.vertical || undefined
          };
        }
      }
      
      // Use routing email if set, otherwise fall back to main dealer email
      const targetEmail = dealer?.leadRoutingContactDealer || dealer?.email;
      if (targetEmail) {
        await sendContactDealerEmail(targetEmail, vehicleInfo, name, email, phone || "Not provided", message || "No message");
      }
    } catch (emailError) {
      console.error("Failed to send dealer notification email:", emailError);
    }

    return NextResponse.json({
      success: true,
      leadId: lead?.id || Date.now(),
      dealerId,
      vehicleId,
      sentAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Contact dealer error:", error);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
