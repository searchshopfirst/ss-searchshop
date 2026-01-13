import { db } from "./db";
import { dealers } from "@shared/schema";
import { eq } from "drizzle-orm";
import { enrichDealerWithSerpApi, isSerpApiConfigured } from "./serpapi-enrichment";

export interface DiscoveredReviewSite {
  platform: string;
  url: string | null;
  confidence: "high" | "medium" | "low";
  reasoning: string;
}

export interface ReviewDiscoveryResult {
  // Primary platforms
  google: DiscoveredReviewSite;
  yelp: DiscoveredReviewSite;
  facebook: DiscoveredReviewSite;
  bbb: DiscoveredReviewSite;
  dealerrater: DiscoveredReviewSite;
  // Additional platforms
  trustpilot: DiscoveredReviewSite;
  consumerAffairs: DiscoveredReviewSite;
  carsDotCom: DiscoveredReviewSite;
  edmunds: DiscoveredReviewSite;
  logoUrl?: string | null;
  aggregateScore?: number;
  totalReviews?: number;
}

/**
 * Uses SerpAPI to discover real review site URLs for a dealer
 * (No longer uses AI to avoid hallucinated/fake URLs)
 */
export async function discoverDealerReviews(dealerId: string): Promise<ReviewDiscoveryResult> {
  try {
    // Get dealer information
    const dealer = await db
      .select()
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (!dealer.length) {
      throw new Error("Dealer not found");
    }

    const dealerInfo = dealer[0];

    console.log(`\n=== Discovering reviews for ${dealerInfo.name} ===`);
    console.log(`Location: ${dealerInfo.city}, ${dealerInfo.state}`);

    // Check if SerpAPI is configured
    if (!isSerpApiConfigured()) {
      console.log("  SerpAPI not configured - returning empty results");
      return createEmptyResult("SerpAPI not configured");
    }

    // Use SerpAPI to find real review URLs
    console.log("  Using SerpAPI to find real review URLs...");
    const serpApiResult = await enrichDealerWithSerpApi(
      dealerInfo.name,
      dealerInfo.city || undefined,
      dealerInfo.state || undefined,
      dealerInfo.website || undefined
    );

    console.log(`  SerpAPI used ${serpApiResult.searchesUsed} search(es)`);

    // Structure the result from SerpAPI data
    const result: ReviewDiscoveryResult = {
      google: {
        platform: "Google",
        url: serpApiResult.reviewUrlGoogle,
        confidence: serpApiResult.reviewUrlGoogle ? "high" : "low",
        reasoning: serpApiResult.reviewUrlGoogle 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      yelp: {
        platform: "Yelp",
        url: serpApiResult.reviewUrlYelp,
        confidence: serpApiResult.reviewUrlYelp ? "high" : "low",
        reasoning: serpApiResult.reviewUrlYelp 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      facebook: {
        platform: "Facebook",
        url: serpApiResult.reviewUrlFacebook,
        confidence: serpApiResult.reviewUrlFacebook ? "high" : "low",
        reasoning: serpApiResult.reviewUrlFacebook 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      bbb: {
        platform: "BBB",
        url: serpApiResult.reviewUrlBbb,
        confidence: serpApiResult.reviewUrlBbb ? "high" : "low",
        reasoning: serpApiResult.reviewUrlBbb 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      dealerrater: {
        platform: "DealerRater",
        url: serpApiResult.reviewUrlDealerrater,
        confidence: serpApiResult.reviewUrlDealerrater ? "high" : "low",
        reasoning: serpApiResult.reviewUrlDealerrater 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      trustpilot: {
        platform: "Trustpilot",
        url: serpApiResult.reviewUrlTrustpilot,
        confidence: serpApiResult.reviewUrlTrustpilot ? "high" : "low",
        reasoning: serpApiResult.reviewUrlTrustpilot 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      consumerAffairs: {
        platform: "Consumer Affairs",
        url: serpApiResult.reviewUrlConsumeraffairs,
        confidence: serpApiResult.reviewUrlConsumeraffairs ? "high" : "low",
        reasoning: serpApiResult.reviewUrlConsumeraffairs 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      carsDotCom: {
        platform: "Cars.com",
        url: null, // SerpAPI enrichment doesn't include Cars.com currently
        confidence: "low",
        reasoning: "Not searched",
      },
      edmunds: {
        platform: "Edmunds",
        url: serpApiResult.reviewUrlEdmunds,
        confidence: serpApiResult.reviewUrlEdmunds ? "high" : "low",
        reasoning: serpApiResult.reviewUrlEdmunds 
          ? "Found via SerpAPI search results" 
          : "Not found in search results",
      },
      logoUrl: serpApiResult.logoUrl,
    };

    console.log(`✓ Review discovery complete (via SerpAPI)`);
    console.log(`  Google: ${result.google.url ? '✓' : '✗'}`);
    console.log(`  Yelp: ${result.yelp.url ? '✓' : '✗'}`);
    console.log(`  Facebook: ${result.facebook.url ? '✓' : '✗'}`);
    console.log(`  BBB: ${result.bbb.url ? '✓' : '✗'}`);
    console.log(`  DealerRater: ${result.dealerrater.url ? '✓' : '✗'}`);
    console.log(`  Trustpilot: ${result.trustpilot.url ? '✓' : '✗'}`);
    console.log(`  Consumer Affairs: ${result.consumerAffairs.url ? '✓' : '✗'}`);
    console.log(`  Edmunds: ${result.edmunds.url ? '✓' : '✗'}`);
    if (result.logoUrl) console.log(`  Logo: ✓`);

    return result;

  } catch (error) {
    console.error("Error discovering dealer reviews:", error);
    throw error;
  }
}

function createEmptyResult(reasoning: string): ReviewDiscoveryResult {
  const emptyPlatform = (platform: string): DiscoveredReviewSite => ({
    platform,
    url: null,
    confidence: "low",
    reasoning,
  });

  return {
    google: emptyPlatform("Google"),
    yelp: emptyPlatform("Yelp"),
    facebook: emptyPlatform("Facebook"),
    bbb: emptyPlatform("BBB"),
    dealerrater: emptyPlatform("DealerRater"),
    trustpilot: emptyPlatform("Trustpilot"),
    consumerAffairs: emptyPlatform("Consumer Affairs"),
    carsDotCom: emptyPlatform("Cars.com"),
    edmunds: emptyPlatform("Edmunds"),
  };
}

/**
 * Apply discovered review URLs to a dealer (admin can review before saving)
 */
export async function applyDiscoveredReviews(
  dealerId: string,
  reviewUrls: {
    google?: string | null;
    yelp?: string | null;
    facebook?: string | null;
    bbb?: string | null;
    dealerrater?: string | null;
    trustpilot?: string | null;
    consumerAffairs?: string | null;
    carsDotCom?: string | null;
    edmunds?: string | null;
    logoUrl?: string | null;
  }
): Promise<void> {
  await db
    .update(dealers)
    .set({
      reviewUrlGoogle: reviewUrls.google || undefined,
      reviewUrlYelp: reviewUrls.yelp || undefined,
      reviewUrlFacebook: reviewUrls.facebook || undefined,
      reviewUrlBbb: reviewUrls.bbb || undefined,
      reviewUrlDealerrater: reviewUrls.dealerrater || undefined,
      reviewUrlTrustpilot: reviewUrls.trustpilot || undefined,
      reviewUrlConsumerAffairs: reviewUrls.consumerAffairs || undefined,
      reviewUrlCarsDotCom: reviewUrls.carsDotCom || undefined,
      reviewUrlEdmunds: reviewUrls.edmunds || undefined,
      logoUrl: reviewUrls.logoUrl || undefined,
    })
    .where(eq(dealers.id, dealerId));

  console.log(`✓ Review URLs applied to dealer ${dealerId}`);
}
