import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leads, dealers, vehicles } from "@/lib/db/schema";
import { auth } from "@/lib/auth/config";
import { eq, desc } from "drizzle-orm";
import { sendDealerInquiry } from "@/lib/services/email";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const body = await request.json();
    
    const { dealerId, vehicleId, name, email, phone, message } = body;

    if (!dealerId || !name || !email || !message) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify dealer exists
    const dealer = await db
      .select({ id: dealers.id, name: dealers.name })
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (!dealer.length) {
      return NextResponse.json(
        { error: "Dealer not found" },
        { status: 404 }
      );
    }

    // Create lead/inquiry
    const [lead] = await db
      .insert(leads)
      .values({
        dealerId,
        vehicleId: vehicleId || null,
        userId: (session?.user as any)?.id || null,
        name,
        email,
        phone: phone || null,
        message,
        leadType: "request_info",
        status: "new",
      })
      .returning();

    // Send email notification to dealer with routing support
    try {
      const [dealerInfo] = await db.select({ 
        email: dealers.email,
        leadRoutingContactDealer: dealers.leadRoutingContactDealer 
      }).from(dealers).where(eq(dealers.id, dealerId)).limit(1);
      
      let vehicleTitle = "General Inquiry";
      if (vehicleId) {
        const [vehicle] = await db.select({ title: vehicles.title }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);
        vehicleTitle = vehicle?.title || "Vehicle Inquiry";
      }
      
      const targetEmail = dealerInfo?.leadRoutingContactDealer || dealerInfo?.email;
      if (targetEmail) {
        await sendDealerInquiry(targetEmail, vehicleTitle, name, email, phone || "Not provided", message);
      }
    } catch (emailError) {
      console.error("Failed to send dealer inquiry email:", emailError);
    }

    return NextResponse.json({ 
      message: "Inquiry submitted successfully",
      inquiryId: lead.id 
    });
  } catch (error) {
    console.error("Dealer inquiry error:", error);
    return NextResponse.json(
      { error: "Failed to submit inquiry" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id;
    
    // Get user's inquiries
    const inquiries = await db
      .select({
        id: leads.id,
        dealerId: leads.dealerId,
        vehicleId: leads.vehicleId,
        message: leads.message,
        status: leads.status,
        createdAt: leads.createdAt,
        dealerName: dealers.name,
      })
      .from(leads)
      .leftJoin(dealers, eq(leads.dealerId, dealers.id))
      .where(eq(leads.userId, userId))
      .orderBy(desc(leads.createdAt))
      .limit(50);

    return NextResponse.json({ inquiries });
  } catch (error) {
    console.error("Get inquiries error:", error);
    return NextResponse.json(
      { error: "Failed to fetch inquiries" },
      { status: 500 }
    );
  }
}
