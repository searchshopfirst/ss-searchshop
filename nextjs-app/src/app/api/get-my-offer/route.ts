import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { sendDealerInquiry } from "@/lib/services/email";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { 
      vehicleId, 
      dealerId,
      name, 
      email, 
      phone,
      tradeInYear,
      tradeInMake,
      tradeInModel,
      tradeInMileage,
      tradeInCondition,
      message 
    } = body;

    if (!name || !email) {
      return NextResponse.json({ error: "name and email are required" }, { status: 400 });
    }

    let targetDealerId = dealerId;
    let vehicleTitle = "Trade-In Offer Request";
    
    if (vehicleId) {
      const [vehicle] = await db.select({ dealerId: vehicles.dealerId, title: vehicles.title }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);
      if (!targetDealerId && vehicle?.dealerId) {
        targetDealerId = vehicle.dealerId;
      }
      if (vehicle?.title) {
        vehicleTitle = `Trade-In for ${vehicle.title}`;
      }
    }

    const tradeInVehicle = tradeInYear && tradeInMake && tradeInModel 
      ? `${tradeInYear} ${tradeInMake} ${tradeInModel}` 
      : "Not specified";

    const offerMessage = `Get My Offer / Trade-In Request
Trade-In Vehicle: ${tradeInVehicle}
Mileage: ${tradeInMileage ? `${tradeInMileage} miles` : "Not specified"}
Condition: ${tradeInCondition || "Not specified"}
Additional Notes: ${message || "None"}`;

    if (targetDealerId) {
      await db.insert(leads).values({
        dealerId: targetDealerId,
        vehicleId: vehicleId || null,
        name,
        email,
        phone: phone || null,
        message: offerMessage,
        leadType: "trade_in"
      });

      try {
        const [dealer] = await db.select({ 
          email: dealers.email,
          leadRoutingGetMyOffer: dealers.leadRoutingGetMyOffer 
        }).from(dealers).where(eq(dealers.id, targetDealerId)).limit(1);
        
        const targetEmail = dealer?.leadRoutingGetMyOffer || dealer?.email;
        if (targetEmail) {
          await sendDealerInquiry(targetEmail, vehicleTitle, name, email, phone || "Not provided", offerMessage);
        }
      } catch (emailError) {
        console.error("Failed to send get my offer email:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      offerId: Date.now(),
      vehicleId: vehicleId || null,
      dealerId: targetDealerId,
      status: "submitted",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Get my offer error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
