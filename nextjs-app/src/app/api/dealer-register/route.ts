import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealerRegistrationRequests } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { dealerName, contactName, email, phone, address, city, state, zipCode } = body;

    if (!dealerName || !email || !phone) {
      return NextResponse.json({ error: "dealerName, email, and phone are required" }, { status: 400 });
    }

    const [registration] = await db.insert(dealerRegistrationRequests).values({
      businessName: dealerName,
      contactName: contactName || null,
      email,
      phone,
      address: address || null,
      city: city || null,
      state: state || null,
      zipCode: zipCode || null,
      status: "pending"
    }).returning();

    return NextResponse.json({
      success: true,
      registrationId: registration?.id || Date.now(),
      status: "pending",
      message: "Your registration has been submitted for review",
      createdAt: new Date().toISOString()
    }, { status: 201 });
  } catch (error) {
    console.error("Dealer registration error:", error);
    return NextResponse.json({ error: "Failed to submit registration" }, { status: 500 });
  }
}
