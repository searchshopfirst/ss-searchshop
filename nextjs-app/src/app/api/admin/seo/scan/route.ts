import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { seoPageMetadata, seoMissingMeta } from "@/lib/db/schema";
import { auth } from "@/lib/auth/config";
import { eq, sql } from "drizzle-orm";

// Known routes to scan
const ROUTES_TO_SCAN = [
  "/",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/how-it-works",
  "/for-dealers",
  "/dealers",
  "/sell",
  "/financing",
  "/finance",
  "/compare",
  "/saved",
  "/explore",
  "/discover",
  "/articles",
  "/reviews",
  "/buyers-guide",
  "/pricing-tools",
  "/vehiscore",
  "/rv",
  "/rv/search",
  "/rv/all-categories",
  "/rv/vehiscore",
  "/boat",
  "/boat/search",
  "/boat/all-categories",
  "/atv",
  "/atv/search",
  "/atv/all-categories",
  "/cycle",
  "/cycle/search",
  "/cycle/all-categories",
  "/auto",
  "/auto/search",
  "/auto/all-categories",
  "/snowmobile",
  "/snowmobile/search",
  "/snowmobile/all-categories",
];

// Parse HTML for meta tags
function parseMetaTags(html: string): {
  title: string | null;
  description: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  canonical: string | null;
  h1: string | null;
} {
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const descMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i) 
    || html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);
  const ogTitleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["'][^>]*>/i)
    || html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:title["'][^>]*>/i);
  const ogDescMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']*)["'][^>]*>/i)
    || html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:description["'][^>]*>/i);
  const ogImageMatch = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["'][^>]*>/i)
    || html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:image["'][^>]*>/i);
  const canonicalMatch = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["'][^>]*>/i);
  const h1Match = html.match(/<h1[^>]*>([^<]*)<\/h1>/i);

  return {
    title: titleMatch?.[1]?.trim() || null,
    description: descMatch?.[1]?.trim() || null,
    ogTitle: ogTitleMatch?.[1]?.trim() || null,
    ogDescription: ogDescMatch?.[1]?.trim() || null,
    ogImage: ogImageMatch?.[1]?.trim() || null,
    canonical: canonicalMatch?.[1]?.trim() || null,
    h1: h1Match?.[1]?.trim() || null,
  };
}

// Calculate SEO score
function calculateSeoScore(meta: {
  title: string | null;
  description: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  h1: string | null;
  canonical: string | null;
}): number {
  let score = 0;
  
  // Title (30 points)
  if (meta.title) {
    const len = meta.title.length;
    if (len >= 30 && len <= 60) score += 30;
    else if (len > 0 && len < 30) score += 15;
    else if (len > 60) score += 20;
  }
  
  // Description (25 points)
  if (meta.description) {
    const len = meta.description.length;
    if (len >= 120 && len <= 160) score += 25;
    else if (len > 0 && len < 120) score += 12;
    else if (len > 160) score += 18;
  }
  
  // OG tags (10 + 10 + 10 = 30 points)
  if (meta.ogTitle || meta.title) score += 10;
  if (meta.ogDescription || meta.description) score += 10;
  if (meta.ogImage) score += 10;
  
  // H1 (10 points)
  if (meta.h1) score += 10;
  
  // Canonical (5 points)
  if (meta.canonical) score += 5;
  
  return score;
}

// Scan pages and update metadata
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { routes = ROUTES_TO_SCAN } = body;
    
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:5000";
    const results: Array<{ path: string; success: boolean; score?: number; error?: string }> = [];

    for (const route of routes.slice(0, 50)) { // Limit to 50 routes per scan
      try {
        const url = `${baseUrl}${route}`;
        const response = await fetch(url, {
          headers: { "User-Agent": "SEO-Scanner/1.0" },
        });
        
        if (!response.ok) {
          results.push({ path: route, success: false, error: `HTTP ${response.status}` });
          continue;
        }
        
        const html = await response.text();
        const meta = parseMetaTags(html);
        const score = calculateSeoScore(meta);
        
        // Upsert page metadata
        const existing = await db.select().from(seoPageMetadata).where(eq(seoPageMetadata.pagePath, route)).limit(1);
        
        if (existing.length > 0 && existing[0].isManualOverride) {
          // Don't overwrite manual overrides, just update score
          await db.update(seoPageMetadata)
            .set({ 
              seoScore: score, 
              lastAnalyzed: new Date(),
              updatedAt: new Date() 
            })
            .where(eq(seoPageMetadata.pagePath, route));
        } else if (existing.length > 0) {
          await db.update(seoPageMetadata)
            .set({
              pageTitle: meta.title,
              metaDescription: meta.description,
              ogTitle: meta.ogTitle,
              ogDescription: meta.ogDescription,
              ogImage: meta.ogImage,
              canonicalUrl: meta.canonical,
              h1Text: meta.h1,
              seoScore: score,
              lastAnalyzed: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(seoPageMetadata.pagePath, route));
        } else {
          await db.insert(seoPageMetadata).values({
            pagePath: route,
            pageTitle: meta.title,
            metaDescription: meta.description,
            ogTitle: meta.ogTitle,
            ogDescription: meta.ogDescription,
            ogImage: meta.ogImage,
            canonicalUrl: meta.canonical,
            h1Text: meta.h1,
            seoScore: score,
            lastAnalyzed: new Date(),
          });
        }
        
        // Upsert missing meta tracking
        const missingExisting = await db.select().from(seoMissingMeta).where(eq(seoMissingMeta.pagePath, route)).limit(1);
        const missingData = {
          pagePath: route,
          missingTitle: !meta.title,
          missingDescription: !meta.description,
          missingOgTitle: !meta.ogTitle && !meta.title,
          missingOgDescription: !meta.ogDescription && !meta.description,
          missingOgImage: !meta.ogImage,
          missingH1: !meta.h1,
          missingCanonical: !meta.canonical,
          actualTitle: meta.title,
          actualDescription: meta.description,
          titleLength: meta.title?.length || null,
          descriptionLength: meta.description?.length || null,
          lastChecked: new Date(),
        };
        
        if (missingExisting.length > 0) {
          await db.update(seoMissingMeta)
            .set(missingData)
            .where(eq(seoMissingMeta.pagePath, route));
        } else {
          await db.insert(seoMissingMeta).values(missingData);
        }
        
        results.push({ path: route, success: true, score });
      } catch (error) {
        results.push({ path: route, success: false, error: String(error) });
      }
    }
    
    const successCount = results.filter(r => r.success).length;
    const avgScore = successCount > 0 
      ? Math.round(results.filter(r => r.success && r.score).reduce((sum, r) => sum + (r.score || 0), 0) / successCount)
      : 0;

    return NextResponse.json({
      success: true,
      scanned: results.length,
      successful: successCount,
      failed: results.length - successCount,
      avgScore,
      results,
    });
  } catch (error) {
    console.error("Error scanning pages:", error);
    return NextResponse.json({ error: "Failed to scan pages" }, { status: 500 });
  }
}
