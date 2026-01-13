import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const category = searchParams.get("category");
    const limit = parseInt(searchParams.get("limit") || "1000");
    const offset = parseInt(searchParams.get("offset") || "0");

    const conditions = [];

    if (category) {
      conditions.push(eq(articles.category, category));
    }

    if (status === "published") {
      conditions.push(eq(articles.status, "published"));
    } else if (status === "draft") {
      conditions.push(eq(articles.status, "draft"));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const articleList = await db
      .select({
        id: articles.id,
        title: articles.title,
        slug: articles.slug,
        description: articles.description,
        category: articles.category,
        vertical: articles.vertical,
        imageUrl: articles.imageUrl,
        readTime: articles.readTime,
        status: articles.status,
        publishedAt: articles.publishedAt,
        createdAt: articles.createdAt,
        updatedAt: articles.updatedAt,
      })
      .from(articles)
      .where(whereClause)
      .orderBy(desc(articles.createdAt))
      .limit(limit)
      .offset(offset);

    const totalResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(articles)
      .where(whereClause);

    const result = articleList.map(a => ({
      ...a,
      published: a.status === "published",
    }));

    return NextResponse.json({
      articles: result,
      total: totalResult[0]?.count || 0,
    });
  } catch (error) {
    console.error("Articles fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch articles" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const newArticle = await db
      .insert(articles)
      .values({
        title: body.title,
        slug: body.slug || body.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
        description: body.description || "",
        content: body.content || "",
        category: body.category,
        imageUrl: body.imageUrl || "",
        readTime: body.readTime || "5 min",
        status: body.status || "draft",
      })
      .returning();

    return NextResponse.json({ article: newArticle[0] }, { status: 201 });
  } catch (error) {
    console.error("Article create error:", error);
    return NextResponse.json({ error: "Failed to create article" }, { status: 500 });
  }
}
