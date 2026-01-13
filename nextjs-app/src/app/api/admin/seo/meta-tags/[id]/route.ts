import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoMetaTags } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [metaTag] = await db
      .select()
      .from(seoMetaTags)
      .where(eq(seoMetaTags.id, id))
      .limit(1);

    if (!metaTag) {
      return NextResponse.json({ error: "Meta tag not found" }, { status: 404 });
    }

    return NextResponse.json({
      metaTag: {
        id: metaTag.id,
        path: metaTag.pagePath,
        pageType: metaTag.pageType,
        title: metaTag.metaTitle,
        description: metaTag.metaDescription,
        vertical: metaTag.vertical,
      }
    });
  } catch (error) {
    console.error("Get meta tag error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function PATCH(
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

    const [metaTag] = await db
      .update(seoMetaTags)
      .set({
        pagePath: body.path,
        metaTitle: body.title,
        metaDescription: body.description,
        vertical: body.vertical,
        updatedAt: new Date(),
      })
      .where(eq(seoMetaTags.id, id))
      .returning();

    return NextResponse.json({ metaTag });
  } catch (error) {
    console.error("Update meta tag error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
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
      .delete(seoMetaTags)
      .where(eq(seoMetaTags.id, id));

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete meta tag error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
