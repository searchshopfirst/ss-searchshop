import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoRedirects } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    let query = db
      .select()
      .from(seoRedirects)
      .where(eq(seoRedirects.isActive, true))
      .orderBy(desc(seoRedirects.createdAt));

    const redirects = await query;

    let filtered = redirects;
    if (type) {
      filtered = redirects.filter((r) => r.redirectType === parseInt(type));
    }

    const stats = await db
      .select({
        total: sql<number>`count(*)::int`,
        permanent: sql<number>`count(*) filter (where ${seoRedirects.redirectType} = 301)::int`,
        temporary: sql<number>`count(*) filter (where ${seoRedirects.redirectType} = 302)::int`,
        totalHits: sql<number>`coalesce(sum(${seoRedirects.hitCount}), 0)::int`,
      })
      .from(seoRedirects)
      .where(eq(seoRedirects.isActive, true));

    return NextResponse.json({
      redirects: filtered.map(r => ({
        id: r.id,
        fromPath: r.sourceUrl,
        toPath: r.targetUrl,
        type: r.redirectType,
        hits: r.hitCount,
        createdAt: r.createdAt,
      })),
      stats: stats[0],
    });
  } catch (error) {
    console.error("Redirects fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch redirects" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { fromPath, toPath, type = 301, notes } = body;

    if (!fromPath || !toPath) {
      return NextResponse.json({ error: "fromPath and toPath required" }, { status: 400 });
    }

    const redirect = await db
      .insert(seoRedirects)
      .values({
        sourceUrl: fromPath,
        targetUrl: toPath,
        redirectType: type,
        notes: notes || null,
        isActive: true,
      })
      .returning();

    return NextResponse.json({ 
      redirect: {
        id: redirect[0].id,
        fromPath: redirect[0].sourceUrl,
        toPath: redirect[0].targetUrl,
        type: redirect[0].redirectType,
        hits: 0,
        createdAt: redirect[0].createdAt,
      }
    }, { status: 201 });
  } catch (error) {
    console.error("Redirect create error:", error);
    return NextResponse.json({ error: "Failed to create redirect" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    await db
      .update(seoRedirects)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(seoRedirects.id, id));

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Redirect delete error:", error);
    return NextResponse.json({ error: "Failed to delete redirect" }, { status: 500 });
  }
}
