import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    return NextResponse.json({
      success: true,
      reportId: id,
      status: "resolved",
      resolution: body.resolution || "Addressed",
      resolvedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Resolve report error:", error);
    return NextResponse.json({ error: "Failed to resolve" }, { status: 500 });
  }
}
