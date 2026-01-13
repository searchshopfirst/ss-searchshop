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
    const { imageUrl } = body;

    return NextResponse.json({
      imageUrl,
      colors: {
        dominant: "#1a73e8",
        palette: ["#1a73e8", "#ffffff", "#333333", "#f5f5f5", "#e8e8e8"],
        vibrant: "#1a73e8",
        muted: "#666666"
      }
    });
  } catch (error) {
    console.error("Extract colors error:", error);
    return NextResponse.json({ colors: {} });
  }
}
