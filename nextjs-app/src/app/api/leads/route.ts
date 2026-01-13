import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { sendDealerInquiry } from "@/lib/services/email";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || ((session.user as any).role !== "admin" && session.user.role !== "dealer_user")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");

    const conditions = [];
    if (status) {
      conditions.push(eq(leads.status, status as "new" | "contacted" | "qualified" | "converted" | "lost"));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const leadsList = await db
      .select({
        id: leads.id,
        vehicleId: leads.vehicleId,
        vehicleTitle: vehicles.title,
        name: leads.name,
        email: leads.email,
        phone: leads.phone,
        message: leads.message,
        status: leads.status,
        leadType: leads.leadType,
        createdAt: leads.createdAt,
      })
      .from(leads)
      .leftJoin(vehicles, eq(leads.vehicleId, vehicles.id))
      .where(whereClause)
      .orderBy(desc(leads.createdAt))
      .limit(limit)
      .offset(offset);

    return NextResponse.json({ leads: leadsList });
  } catch (error) {
    console.error("Leads fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleId, dealerId, name, email, phone, message, leadType = "request_info" } = body;

    if (!email) {
      return NextResponse.json({ error: "Email required" }, { status: 400 });
    }

    const session = await auth();

    // Auto-lookup dealer from vehicle if not provided
    let targetDealerId = dealerId || null;
    if (!targetDealerId && vehicleId) {
      const [vehicle] = await db.select({ dealerId: vehicles.dealerId }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);
      targetDealerId = vehicle?.dealerId || null;
    }

    const newLead = await db
      .insert(leads)
      .values({
        vehicleId: vehicleId || null,
        dealerId: targetDealerId,
        userId: session?.user?.id || null,
        name: name || "",
        email,
        phone: phone || null,
        message: message || null,
        leadType,
        status: "new",
      })
      .returning();

    // Send email notification to dealer with routing support
    if (targetDealerId) {
      try {
        const [dealer] = await db.select({ 
          email: dealers.email,
          leadRoutingRequestInfo: dealers.leadRoutingRequestInfo 
        }).from(dealers).where(eq(dealers.id, targetDealerId)).limit(1);
        
        let vehicleTitle = "General Inquiry";
        if (vehicleId) {
          const [vehicle] = await db.select({ title: vehicles.title }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1);
          vehicleTitle = vehicle?.title || "Vehicle Inquiry";
        }
        
        const targetEmail = dealer?.leadRoutingRequestInfo || dealer?.email;
        if (targetEmail) {
          await sendDealerInquiry(targetEmail, vehicleTitle, name || "Customer", email, phone || "Not provided", message || "No message");
        }
      } catch (emailError) {
        console.error("Failed to send lead notification email:", emailError);
      }
    }

    return NextResponse.json({ lead: newLead[0] }, { status: 201 });
  } catch (error) {
    console.error("Lead create error:", error);
    return NextResponse.json({ error: "Failed to create lead" }, { status: 500 });
  }
}
