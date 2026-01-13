import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { eq, and, desc, sql, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const vertical = searchParams.get("vertical");
    const limit = parseInt(searchParams.get("limit") || "20");
    const sort = searchParams.get("sort") || "publishedAt";
    const onePerVertical = searchParams.get("onePerVertical") === "true";

    const conditions = [eq(articles.status, "published")];
    if (category) conditions.push(eq(articles.category, category));
    if (vertical) conditions.push(eq(articles.vertical, vertical));

    const orderColumn = sort === "createdAt" ? articles.createdAt : articles.publishedAt;

    let articleList;
    
    if (onePerVertical) {
      const verticals = ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];
      const results = await Promise.all(
        verticals.map(async (v) => {
          const [article] = await db
            .select({
              id: articles.id,
              title: articles.title,
              slug: articles.slug,
              description: articles.description,
              category: articles.category,
              imageUrl: articles.imageUrl,
              imageAlt: articles.imageAlt,
              readTime: articles.readTime,
              status: articles.status,
              publishedAt: articles.publishedAt,
              createdAt: articles.createdAt,
              vertical: articles.vertical,
            })
            .from(articles)
            .where(and(eq(articles.status, "published"), eq(articles.vertical, v)))
            .orderBy(desc(orderColumn))
            .limit(1);
          return article;
        })
      );
      articleList = results.filter(Boolean);
    } else {
      articleList = await db
        .select({
          id: articles.id,
          title: articles.title,
          slug: articles.slug,
          description: articles.description,
          category: articles.category,
          imageUrl: articles.imageUrl,
          imageAlt: articles.imageAlt,
          readTime: articles.readTime,
          status: articles.status,
          publishedAt: articles.publishedAt,
          createdAt: articles.createdAt,
          vertical: articles.vertical,
        })
        .from(articles)
        .where(and(...conditions))
        .orderBy(desc(orderColumn))
        .limit(limit);
    }

    return NextResponse.json({ articles: articleList });
  } catch (error) {
    console.error("Get articles error:", error);
    return NextResponse.json({ articles: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { title, content, category, description, imageUrl, readTime } = body;

    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    const [article] = await db
      .insert(articles)
      .values({
        title,
        slug,
        content: content || "",
        category: category || "general",
        description: description || "",
        imageUrl: imageUrl || "",
        readTime: readTime || "5 min read",
        status: "draft",
      })
      .returning();

    return NextResponse.json({ article }, { status: 201 });
  } catch (error) {
    console.error("Create article error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
