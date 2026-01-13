import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { url, folder } = body;

    if (!url) {
      return NextResponse.json({ error: "URL required" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      originalUrl: url,
      uploadedUrl: null,
      folder: folder || "uploads",
      uploadedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Upload from URL error:", error);
    return NextResponse.json({ error: "Failed to upload" }, { status: 500 });
  }
}
