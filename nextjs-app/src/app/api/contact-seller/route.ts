import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { listingInquiries, leads, vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleId, listingId, name, email, phone, message } = body;

    if ((!vehicleId && !listingId) || !name || !email) {
      return NextResponse.json({ error: "vehicleId/listingId, name, and email are required" }, { status: 400 });
    }

    // If listingId is provided, insert into listingInquiries (private seller)
    // Otherwise, if vehicleId is provided, insert into leads (dealer vehicle)
    let inquiry: any = null;
    
    if (listingId) {
      // Private seller listing
      const [result] = await db.insert(listingInquiries).values({
        listingId: listingId,
        buyerName: name,
        buyerEmail: email,
        buyerPhone: phone || null,
        message: message || ""
      }).returning();
      inquiry = result;
    } else if (vehicleId) {
      // Dealer vehicle - get dealer ID and create lead
      const [vehicle] = await db.select({ dealerId: vehicles.dealerId }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);
      
      const [result] = await db.insert(leads).values({
        vehicleId,
        dealerId: vehicle?.dealerId || null,
        name,
        email,
        phone: phone || null,
        message: message || "Contact inquiry",
        leadType: "request_info"
      }).returning();
      inquiry = result;
    }

    return NextResponse.json({
      success: true,
      messageId: inquiry?.id || Date.now(),
      vehicleId: listingId || vehicleId,
      sentAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Contact seller error:", error);
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
