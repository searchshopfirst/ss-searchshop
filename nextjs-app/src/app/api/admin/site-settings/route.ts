import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { siteSettings, seoSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");

    const [site] = await db.select().from(siteSettings).limit(1);
    const seo = await db.select().from(seoSettings);

    const seoMap: Record<string, string> = {};
    seo.forEach(s => { seoMap[s.settingKey] = s.settingValue || ""; });

    const settings = {
      general: {
        siteName: "Searchshop",
        siteTagline: "Find Your Perfect Vehicle",
        supportEmail: "support@searchshop.com",
        supportPhone: "1-800-SEARCH",
        showSoldVehicles: site?.showSoldVehicles || false,
        amazonAffiliateTag: site?.amazonAffiliateTag || "",
      },
      seo: {
        defaultTitle: seoMap["default_title"] || "Searchshop - Multi-Vertical Vehicle Marketplace",
        defaultDescription: seoMap["default_description"] || "Find RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers.",
        googleAnalyticsId: seoMap["google_analytics_id"] || "",
        googleTagManagerId: seoMap["google_tag_manager_id"] || "",
      },
      features: {
        enableVehiscore: true,
        enableAIChat: true,
        enablePrivateListings: true,
        enableDealerRegistration: true,
        enablePriceComparison: true,
      },
      scripts: {
        headScripts: seoMap["script_head"] || "",
        bodyStartScripts: seoMap["script_body_start"] || "",
        bodyEndScripts: seoMap["script_body_end"] || "",
      },
      social: {
        facebookUrl: seoMap["facebook_url"] || "",
        twitterUrl: seoMap["twitter_url"] || "",
        instagramUrl: seoMap["instagram_url"] || "",
        youtubeUrl: seoMap["youtube_url"] || "",
      },
    };

    if (category && settings[category as keyof typeof settings]) {
      return NextResponse.json({ settings: settings[category as keyof typeof settings] });
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Site settings error:", error);
    return NextResponse.json({ settings: {} });
  }
}

async function handleUpdate(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { category, settings, amazonAffiliateTag, showSoldVehicles } = body;

    // Get or create site settings row
    const getOrCreateSettings = async () => {
      const [existing] = await db.select().from(siteSettings).limit(1);
      if (existing) return existing;
      
      // Create default settings row if none exists
      const [created] = await db.insert(siteSettings).values({
        showSoldVehicles: false,
        amazonAffiliateTag: null,
      }).returning();
      return created;
    };

    // Handle showSoldVehicles update
    if (showSoldVehicles !== undefined) {
      const existing = await getOrCreateSettings();
      await db
        .update(siteSettings)
        .set({ showSoldVehicles, updatedAt: new Date() })
        .where(eq(siteSettings.id, existing.id));
      return NextResponse.json({
        success: true,
        showSoldVehicles,
        updatedAt: new Date().toISOString(),
      });
    }

    // Handle amazonAffiliateTag update
    if (amazonAffiliateTag !== undefined) {
      const existing = await getOrCreateSettings();
      await db
        .update(siteSettings)
        .set({ amazonAffiliateTag, updatedAt: new Date() })
        .where(eq(siteSettings.id, existing.id));
      return NextResponse.json({
        success: true,
        amazonAffiliateTag,
        updatedAt: new Date().toISOString(),
      });
    }

    if (!category || !settings) {
      return NextResponse.json({ error: "Category and settings required" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      category,
      settings,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  return handleUpdate(request);
}

export async function PUT(request: Request) {
  return handleUpdate(request);
}
