import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { modelReviews } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as "draft" | "published" | "archived" | null;

    const conditions = status ? eq(modelReviews.status, status) : undefined;

    const reviews = await db
      .select()
      .from(modelReviews)
      .where(conditions)
      .orderBy(desc(modelReviews.createdAt))
      .limit(100);

    const formatted = reviews.map(r => ({
      id: r.id,
      vertical: r.vertical,
      makeSlug: r.makeSlug,
      modelSlug: r.modelSlug,
      makeName: r.makeName,
      modelName: r.modelName,
      status: r.status,
    }));

    return NextResponse.json({ reviews: formatted });
  } catch (error) {
    console.error("List reviews error:", error);
    return NextResponse.json({ reviews: [] });
  }
}
