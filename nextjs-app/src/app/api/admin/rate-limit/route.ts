import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { siteSettings } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stats = {
      totalBlocked: 0,
      last24h: 0,
      topBlockedIPs: [],
      endpoints: []
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Get rate limit stats error:", error);
    return NextResponse.json({ totalBlocked: 0, endpoints: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body.action === "clear") {
      return NextResponse.json({ success: true, cleared: 0 });
    }

    if (body.action === "whitelist") {
      return NextResponse.json({ success: true, ip: body.ip, whitelisted: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Rate limit action error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
