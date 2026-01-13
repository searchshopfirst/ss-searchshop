import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

    const [template] = await db
      .select()
      .from(bannerTemplates)
      .where(eq(bannerTemplates.id, parseInt(id)))
      .limit(1);

    return NextResponse.json({
      success: true,
      templateId: parseInt(id),
      template,
      generatedUrl: null,
      options: body,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Generate banner error:", error);
    return NextResponse.json({ error: "Failed to generate" }, { status: 500 });
  }
}
