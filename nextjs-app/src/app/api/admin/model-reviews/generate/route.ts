import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { modelReviews } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { make, model, year, vertical } = body;

    const [review] = await db
      .insert(modelReviews)
      .values({
        makeName: make || "Unknown",
        modelName: model || "Unknown",
        makeSlug: make?.toLowerCase().replace(/\s+/g, "-") || "unknown",
        modelSlug: model?.toLowerCase().replace(/\s+/g, "-") || "unknown",
        year: year || new Date().getFullYear(),
        vertical: vertical || "rv",
        status: "draft",
        overview: "AI-generated review content...",
        pros: ["Spacious interior", "Good fuel efficiency", "Modern amenities"],
        cons: ["Higher price point", "Limited storage"],
      })
      .returning();

    return NextResponse.json({
      review: {
        id: review.id,
        make,
        model,
        year,
        vertical,
        content: review.overview,
        pros: review.pros,
        cons: review.cons,
        rating: 4.5,
        status: review.status
      }
    });
  } catch (error) {
    console.error("Generate review error:", error);
    return NextResponse.json({ error: "Failed to generate" }, { status: 500 });
  }
}
