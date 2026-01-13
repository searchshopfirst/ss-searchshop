import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { seoPageMetadata } from "@/lib/db/schema";
import { auth } from "@/lib/auth/config";
import { eq, desc, asc, sql, like, or } from "drizzle-orm";
import fs from "fs";
import path from "path";

// Define known routes with their patterns
const STATIC_ROUTES = [
  { path: "/", category: "main", description: "Homepage" },
  { path: "/about", category: "main", description: "About page" },
  { path: "/contact", category: "main", description: "Contact page" },
  { path: "/privacy", category: "main", description: "Privacy policy" },
  { path: "/terms", category: "main", description: "Terms of service" },
  { path: "/how-it-works", category: "main", description: "How it works" },
  { path: "/for-dealers", category: "main", description: "For dealers" },
  { path: "/dealers", category: "main", description: "Dealer directory" },
  { path: "/sell", category: "main", description: "Sell your vehicle" },
  { path: "/financing", category: "main", description: "Financing options" },
  { path: "/finance", category: "main", description: "Finance page" },
  { path: "/compare", category: "main", description: "Compare vehicles" },
  { path: "/saved", category: "user", description: "Saved vehicles" },
  { path: "/saved-vehicles", category: "user", description: "Saved vehicles (alt)" },
  { path: "/saved-searches", category: "user", description: "Saved searches" },
  { path: "/recent-searches", category: "user", description: "Recent searches" },
  { path: "/account", category: "user", description: "Account settings" },
  { path: "/my-deals", category: "user", description: "My deals" },
  { path: "/create-listing", category: "user", description: "Create listing" },
  { path: "/seller-dashboard", category: "user", description: "Seller dashboard" },
  { path: "/login", category: "auth", description: "Login page" },
  { path: "/signup", category: "auth", description: "Signup page" },
  { path: "/search", category: "search", description: "Global search" },
  { path: "/ai-search", category: "search", description: "AI search" },
  { path: "/explore", category: "content", description: "Explore page" },
  { path: "/discover", category: "content", description: "Discover page" },
  { path: "/articles", category: "content", description: "Articles index" },
  { path: "/reviews", category: "content", description: "Reviews" },
  { path: "/buyers-guide", category: "content", description: "Buyers guide" },
  { path: "/pricing-tools", category: "content", description: "Pricing tools" },
  { path: "/resources", category: "content", description: "Resources" },
  { path: "/collections", category: "content", description: "Collections" },
  { path: "/categories", category: "content", description: "Categories" },
  { path: "/vehiscore", category: "tools", description: "Vehiscore tool" },
  { path: "/vehiscore/quiz", category: "tools", description: "Vehiscore quiz" },
  { path: "/vehiscore/results", category: "tools", description: "Vehiscore results" },
  { path: "/vehiscore/saved", category: "tools", description: "Saved Vehiscore" },
  { path: "/coming-soon", category: "misc", description: "Coming soon" },
];

// Vertical-specific routes
const VERTICALS = ["rv", "boat", "atv", "cycle", "auto", "snowmobile"];
const VERTICAL_ROUTES = [
  { pathTemplate: "/{vertical}", category: "vertical", description: "{Vertical} homepage" },
  { pathTemplate: "/{vertical}/search", category: "vertical", description: "{Vertical} search" },
  { pathTemplate: "/{vertical}/all-categories", category: "vertical", description: "{Vertical} categories" },
  { pathTemplate: "/{vertical}/dealers/{id}", category: "vertical_dynamic", description: "{Vertical} dealer page" },
  { pathTemplate: "/{vertical}/vehicle/{id}", category: "vertical_dynamic", description: "{Vertical} vehicle detail" },
  { pathTemplate: "/{vertical}/article/{slug}", category: "vertical_dynamic", description: "{Vertical} article" },
  { pathTemplate: "/{vertical}/articles/{slug}", category: "vertical_dynamic", description: "{Vertical} article (alt)" },
];

// Calculate SEO score based on metadata
function calculateSeoScore(metadata: {
  pageTitle?: string | null;
  metaDescription?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  h1Text?: string | null;
  canonicalUrl?: string | null;
  keywords?: string | null;
}): { score: number; issues: string[] } {
  let score = 0;
  const issues: string[] = [];
  
  // Title (30 points max)
  if (metadata.pageTitle) {
    const titleLen = metadata.pageTitle.length;
    if (titleLen >= 30 && titleLen <= 60) {
      score += 30;
    } else if (titleLen > 0 && titleLen < 30) {
      score += 15;
      issues.push("Title too short (aim for 30-60 characters)");
    } else if (titleLen > 60) {
      score += 20;
      issues.push("Title too long (aim for 30-60 characters)");
    }
  } else {
    issues.push("Missing page title");
  }
  
  // Meta description (25 points max)
  if (metadata.metaDescription) {
    const descLen = metadata.metaDescription.length;
    if (descLen >= 120 && descLen <= 160) {
      score += 25;
    } else if (descLen > 0 && descLen < 120) {
      score += 12;
      issues.push("Meta description too short (aim for 120-160 characters)");
    } else if (descLen > 160) {
      score += 18;
      issues.push("Meta description too long (aim for 120-160 characters)");
    }
  } else {
    issues.push("Missing meta description");
  }
  
  // Open Graph title (10 points)
  if (metadata.ogTitle || metadata.pageTitle) {
    score += 10;
  } else {
    issues.push("Missing Open Graph title");
  }
  
  // Open Graph description (10 points)
  if (metadata.ogDescription || metadata.metaDescription) {
    score += 10;
  } else {
    issues.push("Missing Open Graph description");
  }
  
  // Open Graph image (10 points)
  if (metadata.ogImage) {
    score += 10;
  } else {
    issues.push("Missing Open Graph image");
  }
  
  // H1 text (10 points)
  if (metadata.h1Text) {
    score += 10;
  } else {
    issues.push("H1 heading not specified");
  }
  
  // Canonical URL (5 points)
  if (metadata.canonicalUrl) {
    score += 5;
  }
  
  return { score, issues };
}

// Discover all routes dynamically
function discoverRoutes(): Array<{ path: string; category: string; description: string; isDynamic: boolean }> {
  const routes: Array<{ path: string; category: string; description: string; isDynamic: boolean }> = [];
  
  // Add static routes
  for (const route of STATIC_ROUTES) {
    routes.push({ ...route, isDynamic: false });
  }
  
  // Add vertical-specific routes
  for (const vertical of VERTICALS) {
    for (const template of VERTICAL_ROUTES) {
      if (!template.pathTemplate.includes("{id}") && !template.pathTemplate.includes("{slug}")) {
        routes.push({
          path: template.pathTemplate.replace("{vertical}", vertical),
          category: template.category,
          description: template.description.replace("{Vertical}", vertical.toUpperCase()),
          isDynamic: false,
        });
      }
    }
  }
  
  // Add RV-specific routes
  routes.push({ path: "/rv/vehiscore", category: "rv_tools", description: "RV Vehiscore", isDynamic: false });
  routes.push({ path: "/rv/vehiscore/quiz", category: "rv_tools", description: "RV Vehiscore quiz", isDynamic: false });
  routes.push({ path: "/rv/vehiscore/results", category: "rv_tools", description: "RV Vehiscore results", isDynamic: false });
  routes.push({ path: "/rv/vehiscore/saved", category: "rv_tools", description: "RV Vehiscore saved", isDynamic: false });
  routes.push({ path: "/rv/my-deals", category: "rv_user", description: "RV My deals", isDynamic: false });
  
  return routes;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const sortBy = searchParams.get("sortBy") || "path";
    const sortOrder = searchParams.get("sortOrder") || "asc";

    // Discover all routes
    const discoveredRoutes = discoverRoutes();
    
    // Get existing metadata from database
    const existingMetadata = await db.select().from(seoPageMetadata);
    const metadataMap = new Map(existingMetadata.map(m => [m.pagePath, m]));
    
    // Combine routes with their metadata
    let pages = discoveredRoutes.map(route => {
      const metadata = metadataMap.get(route.path);
      const { score, issues } = calculateSeoScore({
        pageTitle: metadata?.pageTitle,
        metaDescription: metadata?.metaDescription,
        ogTitle: metadata?.ogTitle,
        ogDescription: metadata?.ogDescription,
        ogImage: metadata?.ogImage,
        h1Text: metadata?.h1Text,
        canonicalUrl: metadata?.canonicalUrl,
        keywords: metadata?.keywords,
      });
      
      return {
        id: metadata?.id || `route-${route.path.replace(/[^a-zA-Z0-9]/g, "-")}`,
        path: route.path,
        category: route.category,
        description: route.description,
        isDynamic: route.isDynamic,
        pageTitle: metadata?.pageTitle || null,
        metaDescription: metadata?.metaDescription || null,
        ogTitle: metadata?.ogTitle || null,
        ogDescription: metadata?.ogDescription || null,
        ogImage: metadata?.ogImage || null,
        canonicalUrl: metadata?.canonicalUrl || null,
        h1Text: metadata?.h1Text || null,
        keywords: metadata?.keywords || null,
        noindex: metadata?.noindex || false,
        nofollow: metadata?.nofollow || false,
        structuredData: metadata?.structuredData || null,
        seoScore: score,
        seoIssues: issues,
        isManualOverride: metadata?.isManualOverride || false,
        lastAnalyzed: metadata?.lastAnalyzed || null,
        hasMetadata: !!metadata,
      };
    });
    
    // Filter by search
    if (search) {
      const searchLower = search.toLowerCase();
      pages = pages.filter(p => 
        p.path.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower) ||
        (p.pageTitle && p.pageTitle.toLowerCase().includes(searchLower))
      );
    }
    
    // Filter by category
    if (category) {
      pages = pages.filter(p => p.category === category);
    }
    
    // Sort
    pages.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case "path":
          comparison = a.path.localeCompare(b.path);
          break;
        case "score":
          comparison = (a.seoScore || 0) - (b.seoScore || 0);
          break;
        case "category":
          comparison = a.category.localeCompare(b.category);
          break;
        default:
          comparison = a.path.localeCompare(b.path);
      }
      return sortOrder === "desc" ? -comparison : comparison;
    });
    
    const total = pages.length;
    const totalPages = Math.ceil(total / limit);
    const paginatedPages = pages.slice((page - 1) * limit, page * limit);
    
    // Get category counts
    const categoryCounts = discoveredRoutes.reduce((acc, route) => {
      acc[route.category] = (acc[route.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Calculate overall stats
    const avgScore = pages.length > 0 
      ? Math.round(pages.reduce((sum, p) => sum + (p.seoScore || 0), 0) / pages.length)
      : 0;
    const pagesWithMetadata = pages.filter(p => p.hasMetadata).length;
    const pagesNeedingAttention = pages.filter(p => (p.seoScore || 0) < 50).length;

    return NextResponse.json({
      pages: paginatedPages,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      stats: {
        totalPages: total,
        avgScore,
        pagesWithMetadata,
        pagesNeedingAttention,
      },
      categories: categoryCounts,
    });
  } catch (error) {
    console.error("Error fetching SEO pages:", error);
    return NextResponse.json(
      { error: "Failed to fetch pages" },
      { status: 500 }
    );
  }
}

// Update or create page metadata
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { pagePath, pageTitle, metaDescription, ogTitle, ogDescription, ogImage, canonicalUrl, h1Text, keywords, noindex, nofollow, structuredData, notes } = body;

    if (!pagePath) {
      return NextResponse.json({ error: "Page path is required" }, { status: 400 });
    }

    // Calculate SEO score
    const { score } = calculateSeoScore({
      pageTitle,
      metaDescription,
      ogTitle,
      ogDescription,
      ogImage,
      h1Text,
      canonicalUrl,
      keywords,
    });

    // Check if metadata exists
    const existing = await db.select().from(seoPageMetadata).where(eq(seoPageMetadata.pagePath, pagePath)).limit(1);

    if (existing.length > 0) {
      // Update existing
      await db.update(seoPageMetadata)
        .set({
          pageTitle,
          metaDescription,
          ogTitle,
          ogDescription,
          ogImage,
          canonicalUrl,
          h1Text,
          keywords,
          noindex: noindex || false,
          nofollow: nofollow || false,
          structuredData,
          notes,
          seoScore: score,
          isManualOverride: true,
          lastAnalyzed: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(seoPageMetadata.pagePath, pagePath));
      
      return NextResponse.json({ success: true, message: "Page metadata updated", seoScore: score });
    } else {
      // Insert new
      await db.insert(seoPageMetadata).values({
        pagePath,
        pageTitle,
        metaDescription,
        ogTitle,
        ogDescription,
        ogImage,
        canonicalUrl,
        h1Text,
        keywords,
        noindex: noindex || false,
        nofollow: nofollow || false,
        structuredData,
        notes,
        seoScore: score,
        isManualOverride: true,
        lastAnalyzed: new Date(),
      });
      
      return NextResponse.json({ success: true, message: "Page metadata created", seoScore: score });
    }
  } catch (error) {
    console.error("Error saving page metadata:", error);
    return NextResponse.json(
      { error: "Failed to save metadata" },
      { status: 500 }
    );
  }
}
