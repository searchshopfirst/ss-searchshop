import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const dealerId = session.user.dealerId;
    if (!dealerId) {
      return NextResponse.json({ settings: {} });
    }

    const [dealer] = await db.select().from(dealers).where(eq(dealers.id, dealerId)).limit(1);

    return NextResponse.json({
      settings: {
        leadNotifications: true,
        emailAlerts: true,
        smsAlerts: false,
        autoResponder: true,
        displayPhone: !!dealer?.phone
      }
    });
  } catch (error) {
    console.error("Dealer settings error:", error);
    return NextResponse.json({ settings: {} });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({ settings: { ...body } });
  } catch (error) {
    console.error("Update dealer settings error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
