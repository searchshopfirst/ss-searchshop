import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { siteSettings } from "@/lib/db/schema";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({
      success: true,
      cleared: { images: 0, scripts: 0, stylesheets: 0 },
      clearedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Clear asset loading error:", error);
    return NextResponse.json({ error: "Failed to clear" }, { status: 500 });
  }
}
