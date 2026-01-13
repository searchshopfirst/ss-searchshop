import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { eq, or } from "drizzle-orm";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await context.params;
    const id = resolvedParams?.id;

    if (!id) {
      return NextResponse.json({ error: "ID or slug is required" }, { status: 400 });
    }

    const result = await db
      .select()
      .from(articles)
      .where(eq(articles.slug, id))
      .limit(1);

    const article = result?.[0];

    if (!article) {
      const byIdResult = await db
        .select()
        .from(articles)
        .where(eq(articles.id, id))
        .limit(1);
      
      if (byIdResult?.[0]) {
        const response = NextResponse.json({ article: byIdResult[0] });
        response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
        return response;
      }
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const response = NextResponse.json({ article });
    response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    return response;
  } catch (error) {
    console.error("Get article error:", error);
    return NextResponse.json({ error: "Failed to fetch article" }, { status: 500 });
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
    
    const [updated] = await db
      .update(articles)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(articles.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    return NextResponse.json({ article: updated });
  } catch (error) {
    console.error("Update article error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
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
      .delete(articles)
      .where(eq(articles.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete article error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
