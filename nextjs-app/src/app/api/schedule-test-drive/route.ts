import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendTestDriveEmail, sendAppointmentConfirmation, VehicleInfo } from "@/lib/services/email";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleId, dealerId, name, email, phone, preferredDate, preferredTime } = body;

    if (!vehicleId || !name || !email) {
      return NextResponse.json({ error: "vehicleId, name, and email are required" }, { status: 400 });
    }

    let targetDealerId = dealerId;
    let dealerName = "Dealer";
    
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
    
    if (!targetDealerId && vehicle?.dealerId) {
      targetDealerId = vehicle.dealerId;
    }

    const vehicleInfo: VehicleInfo = {
      id: vehicleId,
      title: vehicle?.title || "Vehicle",
      year: vehicle?.year || undefined,
      make: vehicle?.make || undefined,
      model: vehicle?.model || undefined,
      price: vehicle?.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined,
      mileage: vehicle?.mileage || undefined,
      vin: vehicle?.vin || undefined,
      stockNumber: vehicle?.stockNumber || undefined,
      vertical: vehicle?.vertical || undefined
    };

    if (targetDealerId) {
      await db.insert(leads).values({
        dealerId: targetDealerId,
        vehicleId,
        name,
        email,
        phone: phone || null,
        message: `Test Drive Request\nPreferred Date: ${preferredDate || "TBD"}\nPreferred Time: ${preferredTime || "TBD"}`,
        leadType: "test_drive"
      });

      // Send email notifications using routing email with fallback
      try {
        const [dealer] = await db.select({ 
          email: dealers.email, 
          name: dealers.name,
          leadRoutingTestDrive: dealers.leadRoutingTestDrive 
        }).from(dealers).where(eq(dealers.id, targetDealerId)).limit(1);
        dealerName = dealer?.name || "Dealer";
        
        // Notify dealer using routing email if set, otherwise fall back to main dealer email
        const targetEmail = dealer?.leadRoutingTestDrive || dealer?.email;
        if (targetEmail) {
          await sendTestDriveEmail(targetEmail, vehicleInfo, name, email, phone || "Not provided", preferredDate || "TBD", preferredTime || "TBD");
        }
        
        // Confirm to customer
        await sendAppointmentConfirmation(email, dealerName, vehicleInfo.title, preferredDate || "To be confirmed", preferredTime || "To be confirmed");
      } catch (emailError) {
        console.error("Failed to send test drive emails:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      appointmentId: Date.now(),
      vehicleId,
      dealerId: targetDealerId,
      preferredDate,
      preferredTime,
      status: "pending",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Schedule test drive error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
