import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { modelReviews } from "@/lib/db/schema";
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

    await db
      .update(modelReviews)
      .set({
        status: "draft",
        updatedAt: new Date(),
      })
      .where(eq(modelReviews.id, id));

    return NextResponse.json({ success: true, id, status: "draft" });
  } catch (error) {
    console.error("Unpublish review error:", error);
    return NextResponse.json({ error: "Failed to unpublish" }, { status: 500 });
  }
}
