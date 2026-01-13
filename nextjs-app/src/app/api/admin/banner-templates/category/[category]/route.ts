import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ category: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { category } = await params;

    const templates = await db.select().from(bannerTemplates).where(eq(bannerTemplates.category, category));

    return NextResponse.json({ category, templates });
  } catch (error) {
    console.error("Banner templates by category error:", error);
    return NextResponse.json({ category: (await params).category, templates: [] });
  }
}
