import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seo404Errors } from "@/lib/db/schema";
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

    await db
      .update(seo404Errors)
      .set({ 
        isResolved: true,
        redirectTo: body.redirectTo || null,
        resolvedAt: new Date(),
      })
      .where(eq(seo404Errors.id, id));

    return NextResponse.json({
      success: true,
      errorId: id,
      resolved: true,
      resolution: body.resolution || "ignored"
    });
  } catch (error) {
    console.error("Resolve error:", error);
    return NextResponse.json({ error: "Failed to resolve" }, { status: 500 });
  }
}
