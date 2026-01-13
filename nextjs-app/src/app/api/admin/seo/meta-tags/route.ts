import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoMetaTags } from "@/lib/db/schema";
import { eq, desc, or, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const conditions = vertical 
      ? or(eq(seoMetaTags.vertical, vertical), isNull(seoMetaTags.vertical))
      : undefined;

    const metaTags = await db
      .select({
        id: seoMetaTags.id,
        pageType: seoMetaTags.pageType,
        path: seoMetaTags.pagePath,
        title: seoMetaTags.metaTitle,
        description: seoMetaTags.metaDescription,
        vertical: seoMetaTags.vertical,
      })
      .from(seoMetaTags)
      .where(conditions)
      .orderBy(desc(seoMetaTags.createdAt));

    return NextResponse.json({ metaTags });
  } catch (error) {
    console.error("Meta tags error:", error);
    return NextResponse.json({ metaTags: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [metaTag] = await db
      .insert(seoMetaTags)
      .values({
        pageType: body.pageType || "custom",
        pagePath: body.path,
        vertical: body.vertical,
        metaTitle: body.title,
        metaDescription: body.description,
      })
      .returning();

    return NextResponse.json({ metaTag }, { status: 201 });
  } catch (error) {
    console.error("Create meta tag error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
