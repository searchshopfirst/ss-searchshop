import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { adZones } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const zones = await db
      .select()
      .from(adZones)
      .limit(100);

    return NextResponse.json({ zones });
  } catch (error) {
    console.error("Get ad zones error:", error);
    return NextResponse.json({ zones: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [zone] = await db
      .insert(adZones)
      .values({
        key: body.slug || body.key || `zone_${Date.now()}`,
        name: body.name,
        pagePattern: body.pagePattern,
        device: body.device || "all",
        sizes: JSON.stringify([{ width: body.width || 728, height: body.height || 90 }]),
        status: "active",
      })
      .returning();

    return NextResponse.json({ zone }, { status: 201 });
  } catch (error) {
    console.error("Create ad zone error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
