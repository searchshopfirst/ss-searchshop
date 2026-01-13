import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { generateAdInsights } from "@/lib/services/ai";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { adData } = body;

    if (!adData) {
      return NextResponse.json(
        { error: "Ad data is required" },
        { status: 400 }
      );
    }

    const insights = await generateAdInsights(adData);

    return NextResponse.json({ insights });
  } catch (error: any) {
    console.error("AI insights error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate insights" },
      { status: 500 }
    );
  }
}
