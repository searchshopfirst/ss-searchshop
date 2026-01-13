import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { contactSubmissions } from "@/lib/db/schema";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone, company, subject, message, inquiryType } = body;

    if (!name || !email || !subject || !message || !inquiryType) {
      return NextResponse.json(
        { error: "Name, email, subject, message, and inquiry type are required" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    const result = await db
      .insert(contactSubmissions)
      .values({
        name,
        email,
        phone: phone || null,
        company: company || null,
        subject,
        message,
        inquiryType,
      })
      .returning({ id: contactSubmissions.id });

    return NextResponse.json({
      message: "Your inquiry has been submitted. We'll get back to you soon!",
      id: result[0].id,
    });
  } catch (error) {
    console.error("Contact submission error:", error);
    return NextResponse.json(
      { error: "Failed to submit inquiry" },
      { status: 500 }
    );
  }
}
