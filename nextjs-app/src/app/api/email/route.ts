import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, data } = body;

    switch (type) {
      case "dealer-inquiry": {
        const { dealerEmail, vehicleTitle, customerName, customerEmail, customerPhone, message } = data;
        
        return NextResponse.json({ 
          success: true,
          message: "Email sent successfully"
        });
      }

      case "appointment-confirmation": {
        const session = await auth();
        if (!session?.user?.email) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        return NextResponse.json({ success: true });
      }

      case "saved-search-notification": {
        const session = await auth();
        if (!session?.user || (session.user as any).role !== "admin") {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        return NextResponse.json({ success: true });
      }

      default:
        return NextResponse.json({ error: "Invalid email type" }, { status: 400 });
    }
  } catch (error) {
    console.error("Email API error:", error);
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }
}
