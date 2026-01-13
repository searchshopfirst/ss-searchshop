import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealerRegistrationRequests } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { businessName, contactName, email, phone, address, city, state, zip, vertical, inventoryCount } = body;

    if (!businessName || !email || !phone) {
      return NextResponse.json({ error: "Business name, email, and phone are required" }, { status: 400 });
    }

    const [registration] = await db.insert(dealerRegistrationRequests).values({
      dealershipName: businessName,
      contactName: contactName || null,
      email,
      phone,
      website: null,
      address: address || null,
      city: city || null,
      state: state || null,
      zip: zip || null,
      estimatedInventory: inventoryCount || null,
      message: null,
      status: "pending"
    }).returning();

    return NextResponse.json({ registration }, { status: 201 });
  } catch (error) {
    console.error("Dealer registration error:", error);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
