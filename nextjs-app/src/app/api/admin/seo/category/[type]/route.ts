import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { seoMissingMeta, seoBrokenLinks, seoPageMetadata } from "@/lib/db/schema";
import { auth } from "@/lib/auth/config";
import { eq, desc, or, and, sql, like } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ type: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { type } = await params;
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const search = searchParams.get("search") || "";

    let items: any[] = [];
    let total = 0;

    switch (type) {
      case "missing_meta": {
        // Get pages with missing meta
        let query = db.select().from(seoMissingMeta)
          .where(or(
            eq(seoMissingMeta.missingTitle, true),
            eq(seoMissingMeta.missingDescription, true),
            eq(seoMissingMeta.missingOgTitle, true),
            eq(seoMissingMeta.missingOgDescription, true),
            eq(seoMissingMeta.missingOgImage, true),
            eq(seoMissingMeta.missingH1, true)
          ));
        
        if (search) {
          query = query.where(like(seoMissingMeta.pagePath, `%${search}%`)) as typeof query;
        }
        
        const allMissing = await query.orderBy(desc(seoMissingMeta.lastChecked));
        total = allMissing.length;
        items = allMissing.slice((page - 1) * limit, page * limit).map(m => ({
          id: m.id,
          path: m.pagePath,
          issues: [
            m.missingTitle && "Missing title",
            m.missingDescription && "Missing description",
            m.missingOgTitle && "Missing OG title",
            m.missingOgDescription && "Missing OG description",
            m.missingOgImage && "Missing OG image",
            m.missingH1 && "Missing H1",
          ].filter(Boolean),
          actualTitle: m.actualTitle,
          actualDescription: m.actualDescription,
          titleLength: m.titleLength,
          descriptionLength: m.descriptionLength,
          lastChecked: m.lastChecked,
        }));
        break;
      }

      case "broken_links": {
        let query = db.select().from(seoBrokenLinks)
          .where(eq(seoBrokenLinks.isFixed, false));
        
        if (search) {
          query = query.where(or(
            like(seoBrokenLinks.sourceUrl, `%${search}%`),
            like(seoBrokenLinks.brokenUrl, `%${search}%`)
          )) as typeof query;
        }
        
        const allBroken = await query.orderBy(desc(seoBrokenLinks.lastChecked));
        total = allBroken.length;
        items = allBroken.slice((page - 1) * limit, page * limit).map(b => ({
          id: b.id,
          sourceUrl: b.sourceUrl,
          brokenUrl: b.brokenUrl,
          linkText: b.linkText,
          statusCode: b.statusCode,
          errorType: b.errorType,
          lastChecked: b.lastChecked,
        }));
        break;
      }

      case "pages": {
        let query = db.select().from(seoPageMetadata);
        
        if (search) {
          query = query.where(like(seoPageMetadata.pagePath, `%${search}%`)) as typeof query;
        }
        
        const allPages = await query.orderBy(desc(seoPageMetadata.lastAnalyzed));
        total = allPages.length;
        items = allPages.slice((page - 1) * limit, page * limit).map(p => ({
          id: p.id,
          path: p.pagePath,
          title: p.pageTitle,
          description: p.metaDescription,
          ogTitle: p.ogTitle,
          ogDescription: p.ogDescription,
          ogImage: p.ogImage,
          h1: p.h1Text,
          canonical: p.canonicalUrl,
          score: p.seoScore,
          isManualOverride: p.isManualOverride,
          noindex: p.noindex,
          nofollow: p.nofollow,
          lastAnalyzed: p.lastAnalyzed,
        }));
        break;
      }

      case "low_score": {
        const allPages = await db.select().from(seoPageMetadata)
          .where(sql`${seoPageMetadata.seoScore} < 50`)
          .orderBy(seoPageMetadata.seoScore);
        
        total = allPages.length;
        items = allPages.slice((page - 1) * limit, page * limit).map(p => ({
          id: p.id,
          path: p.pagePath,
          title: p.pageTitle,
          description: p.metaDescription,
          score: p.seoScore,
          lastAnalyzed: p.lastAnalyzed,
        }));
        break;
      }

      default:
        return NextResponse.json({ error: "Unknown category type" }, { status: 400 });
    }

    return NextResponse.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      type,
    });
  } catch (error) {
    console.error("Error fetching category data:", error);
    return NextResponse.json({ error: "Failed to fetch data" }, { status: 500 });
  }
}

// Mark item as fixed/resolved
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ type: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { type } = await params;
    const body = await request.json();
    const { id, action } = body;

    if (type === "broken_links" && action === "mark_fixed") {
      await db.update(seoBrokenLinks)
        .set({ isFixed: true })
        .where(eq(seoBrokenLinks.id, id));
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("Error updating item:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
