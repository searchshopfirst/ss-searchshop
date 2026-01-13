import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const flags = [
      { id: "ai_chat", name: "AI Chatbot", enabled: true },
      { id: "vehiscore", name: "Vehiscore Matching", enabled: true },
      { id: "build_my_deal", name: "Build My Deal", enabled: false },
      { id: "facebook_ads", name: "Facebook Ads Integration", enabled: true },
    ];
    return NextResponse.json({ flags });
  } catch (error) {
    console.error("Get feature flags error:", error);
    return NextResponse.json({ flags: [] });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({ flag: body });
  } catch (error) {
    console.error("Update feature flag error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
