import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendBuildMyDealEmail, VehicleInfo } from "@/lib/services/email";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      vehicleId, 
      dealerId,
      name, 
      email, 
      phone,
      downPayment,
      tradeInValue,
      monthlyBudget,
      creditScore,
      message 
    } = body;

    if (!vehicleId || !name || !email) {
      return NextResponse.json({ error: "vehicleId, name, and email are required" }, { status: 400 });
    }

    let targetDealerId = dealerId;
    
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

    const dealMessage = `Build My Deal Request
Down Payment: ${downPayment ? `$${downPayment}` : "Not specified"}
Trade-In Value: ${tradeInValue ? `$${tradeInValue}` : "None"}
Monthly Budget: ${monthlyBudget ? `$${monthlyBudget}` : "Not specified"}
Credit Score Range: ${creditScore || "Not specified"}
Additional Notes: ${message || "None"}`;

    if (targetDealerId) {
      await db.insert(leads).values({
        dealerId: targetDealerId,
        vehicleId,
        name,
        email,
        phone: phone || null,
        message: dealMessage,
        leadType: "financing"
      });

      try {
        const [dealer] = await db.select({ 
          email: dealers.email,
          leadRoutingBuildMyDeal: dealers.leadRoutingBuildMyDeal 
        }).from(dealers).where(eq(dealers.id, targetDealerId)).limit(1);
        
        const targetEmail = dealer?.leadRoutingBuildMyDeal || dealer?.email;
        if (targetEmail) {
          await sendBuildMyDealEmail(
            targetEmail, 
            vehicleInfo, 
            name, 
            email, 
            phone || "Not provided",
            downPayment,
            tradeInValue,
            monthlyBudget,
            creditScore,
            message
          );
        }
      } catch (emailError) {
        console.error("Failed to send build my deal email:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      dealId: Date.now(),
      vehicleId,
      dealerId: targetDealerId,
      status: "submitted",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Build my deal error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
