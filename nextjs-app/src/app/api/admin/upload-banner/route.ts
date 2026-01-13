import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, zoneId, imageData } = body;

    const [banner] = await db
      .insert(bannerTemplates)
      .values({
        name,
        ...body
      })
      .returning();

    return NextResponse.json({ banner }, { status: 201 });
  } catch (error) {
    console.error("Upload banner error:", error);
    return NextResponse.json({ error: "Failed to upload" }, { status: 500 });
  }
}
