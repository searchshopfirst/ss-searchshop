import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { modelReviews } from "@/lib/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as "draft" | "published" | "archived" | null;
    const vertical = searchParams.get("vertical");

    const conditions = [];
    if (status) conditions.push(eq(modelReviews.status, status));
    if (vertical) conditions.push(eq(modelReviews.vertical, vertical));

    const reviews = await db
      .select()
      .from(modelReviews)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(modelReviews.createdAt))
      .limit(50);

    const formatted = reviews.map(r => ({
      id: r.id,
      makeModel: `${r.makeName} ${r.modelName}`,
      make: r.makeName,
      model: r.modelName,
      year: r.year,
      vertical: r.vertical,
      status: r.status,
      createdAt: r.createdAt?.toISOString().split("T")[0],
    }));

    return NextResponse.json({ reviews: formatted, total: formatted.length });
  } catch (error) {
    console.error("Model reviews error:", error);
    return NextResponse.json({ reviews: [], total: 0 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [review] = await db
      .insert(modelReviews)
      .values({
        makeName: body.make,
        modelName: body.model,
        makeSlug: body.make?.toLowerCase().replace(/\s+/g, "-"),
        modelSlug: body.model?.toLowerCase().replace(/\s+/g, "-"),
        year: body.year || new Date().getFullYear(),
        vertical: body.vertical || "rv",
        status: "draft",
        overview: body.content,
      })
      .returning();

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    console.error("Create review error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
