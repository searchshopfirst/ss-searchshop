import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ width: string; height: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { width, height } = await params;

    const templates = await db.select().from(bannerTemplates).where(and(eq(bannerTemplates.width, parseInt(width)), eq(bannerTemplates.height, parseInt(height))));

    return NextResponse.json({ width: parseInt(width), height: parseInt(height), templates });
  } catch (error) {
    console.error("Banner templates by size error:", error);
    return NextResponse.json({ templates: [] });
  }
}
