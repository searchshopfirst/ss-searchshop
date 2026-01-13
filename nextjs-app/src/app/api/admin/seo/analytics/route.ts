import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { 
  seoPageMetadata, 
  seo404Errors, 
  seoRedirects, 
  seoMetaTags,
  seoHealthChecks,
  seoBrokenLinks,
  seoMissingMeta 
} from "@/lib/db/schema";
import { auth } from "@/lib/auth/config";
import { eq, desc, sql, or } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      pagesResult,
      avgScoreResult,
      redirectsResult,
      activeRedirectsResult,
      errorsResult,
      unresolvedErrorsResult,
      totalHitsResult,
      templatesResult,
      healthChecksResult,
      brokenLinksResult,
      missingMetaResult,
      pagesByVertical
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(seoPageMetadata),
      db.select({ 
        avg: sql<number>`COALESCE(AVG(${seoPageMetadata.seoScore}), 0)` 
      }).from(seoPageMetadata),
      db.select({ count: sql<number>`count(*)` }).from(seoRedirects),
      db.select({ count: sql<number>`count(*)` })
        .from(seoRedirects)
        .where(eq(seoRedirects.isActive, true)),
      db.select({ count: sql<number>`count(*)` }).from(seo404Errors),
      db.select({ count: sql<number>`count(*)` })
        .from(seo404Errors)
        .where(eq(seo404Errors.isResolved, false)),
      db.select({ sum: sql<number>`COALESCE(SUM(${seo404Errors.hitCount}), 0)` })
        .from(seo404Errors),
      db.select({ count: sql<number>`count(*)` }).from(seoMetaTags),
      db.select().from(seoHealthChecks).orderBy(desc(seoHealthChecks.checkedAt)),
      db.select({ count: sql<number>`count(*)` })
        .from(seoBrokenLinks)
        .where(eq(seoBrokenLinks.isFixed, false)),
      db.select({ count: sql<number>`count(*)` })
        .from(seoMissingMeta)
        .where(or(
          eq(seoMissingMeta.missingTitle, true),
          eq(seoMissingMeta.missingDescription, true)
        )),
      db.select({
        vertical: sql<string>`CASE 
          WHEN ${seoPageMetadata.pagePath} LIKE '/rv%' THEN 'RV'
          WHEN ${seoPageMetadata.pagePath} LIKE '/boat%' THEN 'Boat'
          WHEN ${seoPageMetadata.pagePath} LIKE '/cycle%' THEN 'Cycle'
          WHEN ${seoPageMetadata.pagePath} LIKE '/atv%' THEN 'ATV'
          WHEN ${seoPageMetadata.pagePath} LIKE '/auto%' THEN 'Auto'
          WHEN ${seoPageMetadata.pagePath} LIKE '/snowmobile%' THEN 'Snowmobile'
          ELSE 'Other'
        END`,
        count: sql<number>`count(*)`,
        avgScore: sql<number>`COALESCE(AVG(${seoPageMetadata.seoScore}), 0)`
      })
        .from(seoPageMetadata)
        .groupBy(sql`CASE 
          WHEN ${seoPageMetadata.pagePath} LIKE '/rv%' THEN 'RV'
          WHEN ${seoPageMetadata.pagePath} LIKE '/boat%' THEN 'Boat'
          WHEN ${seoPageMetadata.pagePath} LIKE '/cycle%' THEN 'Cycle'
          WHEN ${seoPageMetadata.pagePath} LIKE '/atv%' THEN 'ATV'
          WHEN ${seoPageMetadata.pagePath} LIKE '/auto%' THEN 'Auto'
          WHEN ${seoPageMetadata.pagePath} LIKE '/snowmobile%' THEN 'Snowmobile'
          ELSE 'Other'
        END`)
    ]);

    const pagesScanned = Number(pagesResult[0]?.count || 0);
    const avgPageScore = Math.round(Number(avgScoreResult[0]?.avg || 0));
    const totalRedirects = Number(redirectsResult[0]?.count || 0);
    const activeRedirects = Number(activeRedirectsResult[0]?.count || 0);
    const total404Errors = Number(errorsResult[0]?.count || 0);
    const unresolved404Errors = Number(unresolvedErrorsResult[0]?.count || 0);
    const total404Hits = Number(totalHitsResult[0]?.sum || 0);
    const metaTemplates = Number(templatesResult[0]?.count || 0);
    const brokenLinks = Number(brokenLinksResult[0]?.count || 0);
    const missingMeta = Number(missingMetaResult[0]?.count || 0);

    const scoredChecks = healthChecksResult.filter(c => c.score !== null);
    const overallHealthScore = scoredChecks.length > 0
      ? Math.round(scoredChecks.reduce((sum, c) => sum + (c.score || 0), 0) / scoredChecks.length)
      : avgPageScore || 0;

    const topPages = await db.select({
      path: seoPageMetadata.pagePath,
      title: seoPageMetadata.pageTitle,
      score: seoPageMetadata.seoScore,
      hasOgTags: sql<boolean>`${seoPageMetadata.ogTitle} IS NOT NULL`,
      updatedAt: seoPageMetadata.updatedAt
    })
      .from(seoPageMetadata)
      .orderBy(desc(seoPageMetadata.seoScore))
      .limit(10);

    const lowScorePages = await db.select({
      path: seoPageMetadata.pagePath,
      title: seoPageMetadata.pageTitle,
      score: seoPageMetadata.seoScore,
      issues: sql<string[]>`ARRAY[]::text[]`
    })
      .from(seoPageMetadata)
      .where(sql`${seoPageMetadata.seoScore} < 70`)
      .orderBy(seoPageMetadata.seoScore)
      .limit(10);

    const recent404s = await db.select()
      .from(seo404Errors)
      .where(eq(seo404Errors.isResolved, false))
      .orderBy(desc(seo404Errors.hitCount))
      .limit(5);

    const verticalStats = await db.execute(sql`
      SELECT 
        CASE 
          WHEN page_path LIKE '/rv%' THEN 'RV'
          WHEN page_path LIKE '/boat%' THEN 'Boat'
          WHEN page_path LIKE '/cycle%' THEN 'Cycle'
          WHEN page_path LIKE '/atv%' THEN 'ATV'
          WHEN page_path LIKE '/auto%' THEN 'Auto'
          WHEN page_path LIKE '/snowmobile%' THEN 'Snowmobile'
          ELSE 'Other'
        END as vertical,
        COUNT(*) as page_count,
        ROUND(AVG(seo_score)) as avg_score
      FROM seo_page_metadata
      WHERE seo_score IS NOT NULL
      GROUP BY 1
      ORDER BY page_count DESC
    `);

    const healthItems = healthChecksResult.map(check => ({
      name: check.checkName,
      type: check.checkType,
      status: check.status,
      score: check.score,
      message: check.message,
      checkedAt: check.checkedAt
    }));

    return NextResponse.json({
      overview: {
        overallScore: overallHealthScore,
        pagesScanned,
        avgPageScore,
        lastScanDate: topPages[0]?.updatedAt || null
      },
      pages: {
        total: pagesScanned,
        withGoodScore: await db.select({ count: sql<number>`count(*)` })
          .from(seoPageMetadata)
          .where(sql`${seoPageMetadata.seoScore} >= 70`)
          .then(r => Number(r[0]?.count || 0)),
        withIssues: missingMeta + brokenLinks
      },
      redirects: {
        total: totalRedirects,
        active: activeRedirects
      },
      errors404: {
        total: total404Errors,
        unresolved: unresolved404Errors,
        totalHits: total404Hits
      },
      metaTemplates: {
        total: metaTemplates
      },
      healthChecks: {
        items: healthItems,
        brokenLinks,
        missingMeta
      },
      topPages,
      lowScorePages,
      recent404s,
      verticalStats: verticalStats.rows || [],
      googleSearchConsole: {
        connected: false,
        message: "Connect Google Search Console to view impressions, clicks, and keyword rankings"
      }
    });
  } catch (error) {
    console.error("Error fetching SEO analytics:", error);
    return NextResponse.json({ error: "Failed to fetch analytics data" }, { status: 500 });
  }
}
