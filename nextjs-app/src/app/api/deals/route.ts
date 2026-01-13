import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({ deals: [] });
  } catch (error) {
    console.error("Get deals error:", error);
    return NextResponse.json({ deals: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleId, offerAmount, message } = body;

    if (!vehicleId || !offerAmount) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const newDeal = {
      id: Date.now().toString(),
      vehicleId,
      offerAmount,
      message,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({ deal: newDeal }, { status: 201 });
  } catch (error) {
    console.error("Create deal error:", error);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
