import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({
      maintenance: {
        enabled: false,
        message: null,
        scheduledFor: null
      }
    });
  } catch (error) {
    console.error("Get maintenance status error:", error);
    return NextResponse.json({ maintenance: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({
      success: true,
      maintenance: body
    });
  } catch (error) {
    console.error("Update maintenance status error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
