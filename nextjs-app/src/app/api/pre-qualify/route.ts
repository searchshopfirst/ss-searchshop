import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendPreQualifyEmail, VehicleInfo } from "@/lib/services/email";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      vehicleId, 
      dealerId,
      name, 
      email, 
      phone,
      annualIncome,
      employmentStatus,
      creditScore,
      downPaymentAmount,
      message 
    } = body;

    if (!name || !email) {
      return NextResponse.json({ error: "name and email are required" }, { status: 400 });
    }

    let targetDealerId = dealerId;
    let vehicleInfo: VehicleInfo = { id: vehicleId || "", title: "Pre-Qualification" };
    
    if (vehicleId) {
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
      if (vehicle) {
        vehicleInfo = {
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
      }
    }

    const preQualifyMessage = `Pre-Qualification Request
Annual Income: ${annualIncome ? `$${annualIncome}` : "Not specified"}
Employment Status: ${employmentStatus || "Not specified"}
Credit Score Range: ${creditScore || "Not specified"}
Down Payment Available: ${downPaymentAmount ? `$${downPaymentAmount}` : "Not specified"}
Additional Notes: ${message || "None"}`;

    if (targetDealerId) {
      await db.insert(leads).values({
        dealerId: targetDealerId,
        vehicleId: vehicleId || null,
        name,
        email,
        phone: phone || null,
        message: preQualifyMessage,
        leadType: "financing"
      });

      try {
        const [dealer] = await db.select({ 
          email: dealers.email,
          leadRoutingPreQualify: dealers.leadRoutingPreQualify 
        }).from(dealers).where(eq(dealers.id, targetDealerId)).limit(1);
        
        const targetEmail = dealer?.leadRoutingPreQualify || dealer?.email;
        if (targetEmail) {
          await sendPreQualifyEmail(
            targetEmail, 
            vehicleInfo, 
            name, 
            email, 
            phone || "Not provided",
            annualIncome,
            employmentStatus,
            creditScore,
            downPaymentAmount,
            message
          );
        }
      } catch (emailError) {
        console.error("Failed to send pre-qualify email:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      applicationId: Date.now(),
      vehicleId: vehicleId || null,
      dealerId: targetDealerId,
      status: "submitted",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Pre-qualify error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
