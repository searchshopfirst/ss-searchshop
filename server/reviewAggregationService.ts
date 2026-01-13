import { GoogleGenAI } from "@google/genai";
import { db } from "./db";
import { dealers } from "@shared/schema";
import { eq } from "drizzle-orm";
import fetch from "node-fetch";
import { cacheService } from "./cache-service";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

export interface PlatformReviewData {
  score: number | null; // 0-5 for numeric platforms
  reviewCount: number;
  reviews: Review[];
}

export interface Review {
  rating: number; // 1-5
  text: string;
  date: Date;
  authorName: string;
}

export interface BBBReviewData {
  grade: string | null; // A+, A, B+, etc.
  reviewCount: number;
  reviews: Review[];
}

export interface AggregatedReviewData {
  google: PlatformReviewData;
  yelp: PlatformReviewData;
  facebook: PlatformReviewData;
  bbb: BBBReviewData;
  dealerrater: PlatformReviewData;
  aggregateScore: number; // Weighted average
  totalReviews: number;
}

/**
 * Extract review data from a platform URL using AI-powered scraping
 * NOTE: This is a framework - actual scraping would need platform-specific implementations
 */
async function extractReviewsFromUrl(
  url: string,
  platform: string
): Promise<PlatformReviewData | BBBReviewData> {
  try {
    console.log(`Attempting to extract reviews from ${platform}: ${url}`);

    // Fetch the page content
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      },
    });

    if (!response.ok) {
      console.log(`Failed to fetch ${platform}: ${response.status}`);
      return createEmptyPlatformData(platform);
    }

    const html = await response.text();

    // Use AI to extract review data from HTML
    const aiResponse = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{
          text: `You are a web scraping assistant specialized in extracting review data from HTML.

PLATFORM: ${platform}
HTML CONTENT (truncated to first 50000 chars):
${html.substring(0, 50000)}

TASK:
Extract the following review information for reviews from the last 30 days:
1. Overall rating/score for the business
2. Total number of reviews (from last 30 days if filtering is possible)
3. Individual reviews (up to 20 most recent reviews from last 30 days)

For each review, extract:
- Rating (1-5 stars)
- Review text
- Author name
- Date posted

${platform === 'BBB' ? 'NOTE: BBB uses letter grades (A+, A, A-, B+, B, etc.) instead of numeric scores. Extract the letter grade.' : ''}

RESPONSE FORMAT (JSON):
{
  ${platform === 'BBB' ? '"grade": "A+" or null if not found,' : '"score": 4.5 or null if not found,'}
  "reviewCount": 123,
  "reviews": [
    {
      "rating": 5,
      "text": "Great experience!",
      "authorName": "John D.",
      "date": "2024-11-01" (ISO format)
    }
  ]
}

IMPORTANT:
- Only include reviews from the last 30 days if you can identify the dates
- If you cannot extract data confidently, return null for score/grade and empty array for reviews
- Return ONLY valid JSON, no additional text
- If the page doesn't contain review data, return empty data structure

Return ONLY the JSON response.`
        }]
      }],
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = aiResponse.text || "{}";
    const data = JSON.parse(text);

    // Process the extracted data
    if (platform === 'BBB') {
      return {
        grade: data.grade || null,
        reviewCount: data.reviewCount || 0,
        reviews: (data.reviews || []).map((r: any) => ({
          rating: r.rating || 0,
          text: r.text || '',
          date: new Date(r.date || Date.now()),
          authorName: r.authorName || 'Anonymous',
        })),
      };
    } else {
      return {
        score: data.score ? parseFloat(data.score) : null,
        reviewCount: data.reviewCount || 0,
        reviews: (data.reviews || []).map((r: any) => ({
          rating: r.rating || 0,
          text: r.text || '',
          date: new Date(r.date || Date.now()),
          authorName: r.authorName || 'Anonymous',
        })),
      };
    }

  } catch (error) {
    console.error(`Error extracting reviews from ${platform}:`, error);
    return createEmptyPlatformData(platform);
  }
}

function createEmptyPlatformData(platform: string): PlatformReviewData | BBBReviewData {
  if (platform === 'BBB') {
    return {
      grade: null,
      reviewCount: 0,
      reviews: [],
    };
  }
  return {
    score: null,
    reviewCount: 0,
    reviews: [],
  };
}

/**
 * Convert BBB letter grade to numeric score for aggregation
 */
function bbbGradeToScore(grade: string | null): number | null {
  if (!grade) return null;
  
  const gradeMap: Record<string, number> = {
    'A+': 5.0,
    'A': 4.7,
    'A-': 4.3,
    'B+': 4.0,
    'B': 3.7,
    'B-': 3.3,
    'C+': 3.0,
    'C': 2.7,
    'C-': 2.3,
    'D+': 2.0,
    'D': 1.7,
    'D-': 1.3,
    'F': 1.0,
  };
  
  return gradeMap[grade] || null;
}

/**
 * Calculate weighted aggregate score from all platforms
 */
function calculateAggregateScore(
  google: PlatformReviewData,
  yelp: PlatformReviewData,
  facebook: PlatformReviewData,
  bbb: BBBReviewData,
  dealerrater: PlatformReviewData,
  trustpilot: PlatformReviewData,
  consumerAffairs: PlatformReviewData,
  carsDotCom: PlatformReviewData,
  edmunds: PlatformReviewData
): { score: number; totalReviews: number } {
  const scores: { score: number; weight: number }[] = [];

  if (google.score !== null && google.reviewCount > 0) {
    scores.push({ score: google.score, weight: google.reviewCount });
  }
  if (yelp.score !== null && yelp.reviewCount > 0) {
    scores.push({ score: yelp.score, weight: yelp.reviewCount });
  }
  if (facebook.score !== null && facebook.reviewCount > 0) {
    scores.push({ score: facebook.score, weight: facebook.reviewCount });
  }
  if (bbb.grade && bbb.reviewCount > 0) {
    const bbbNumericScore = bbbGradeToScore(bbb.grade);
    if (bbbNumericScore !== null) {
      scores.push({ score: bbbNumericScore, weight: bbb.reviewCount });
    }
  }
  if (dealerrater.score !== null && dealerrater.reviewCount > 0) {
    scores.push({ score: dealerrater.score, weight: dealerrater.reviewCount });
  }
  if (trustpilot.score !== null && trustpilot.reviewCount > 0) {
    scores.push({ score: trustpilot.score, weight: trustpilot.reviewCount });
  }
  if (consumerAffairs.score !== null && consumerAffairs.reviewCount > 0) {
    scores.push({ score: consumerAffairs.score, weight: consumerAffairs.reviewCount });
  }
  if (carsDotCom.score !== null && carsDotCom.reviewCount > 0) {
    scores.push({ score: carsDotCom.score, weight: carsDotCom.reviewCount });
  }
  if (edmunds.score !== null && edmunds.reviewCount > 0) {
    scores.push({ score: edmunds.score, weight: edmunds.reviewCount });
  }

  if (scores.length === 0) {
    return { score: 0, totalReviews: 0 };
  }

  // Calculate weighted average
  const totalWeight = scores.reduce((sum, s) => sum + s.weight, 0);
  const weightedSum = scores.reduce((sum, s) => sum + (s.score * s.weight), 0);
  const aggregateScore = weightedSum / totalWeight;

  return {
    score: Math.round(aggregateScore * 100) / 100, // Round to 2 decimals
    totalReviews: totalWeight,
  };
}

/**
 * Aggregate reviews for a dealer from all platforms (last 30 days)
 */
export async function aggregateDealerReviews(dealerId: string, skipCache: boolean = false): Promise<AggregatedReviewData> {
  try {
    // Check cache first (6 hour TTL to reduce expensive AI calls)
    if (!skipCache) {
      const cached = cacheService.getReviewAggregation(dealerId) as AggregatedReviewData | undefined;
      if (cached) {
        console.log(`[CACHE HIT] Review aggregation for dealer ${dealerId}`);
        return cached;
      }
    }
    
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

    console.log(`\n=== Aggregating reviews for ${dealerInfo.name} ===`);

    // Extract reviews from each platform in parallel
    const [googleData, yelpData, facebookData, bbbData, dealerraterData, trustpilotData, consumerAffairsData, carsDotComData, edmundsData] = await Promise.all([
      dealerInfo.reviewUrlGoogle
        ? extractReviewsFromUrl(dealerInfo.reviewUrlGoogle, 'Google')
        : Promise.resolve(createEmptyPlatformData('Google')),
      dealerInfo.reviewUrlYelp
        ? extractReviewsFromUrl(dealerInfo.reviewUrlYelp, 'Yelp')
        : Promise.resolve(createEmptyPlatformData('Yelp')),
      dealerInfo.reviewUrlFacebook
        ? extractReviewsFromUrl(dealerInfo.reviewUrlFacebook, 'Facebook')
        : Promise.resolve(createEmptyPlatformData('Facebook')),
      dealerInfo.reviewUrlBbb
        ? extractReviewsFromUrl(dealerInfo.reviewUrlBbb, 'BBB')
        : Promise.resolve(createEmptyPlatformData('BBB')),
      dealerInfo.reviewUrlDealerrater
        ? extractReviewsFromUrl(dealerInfo.reviewUrlDealerrater, 'DealerRater')
        : Promise.resolve(createEmptyPlatformData('DealerRater')),
      dealerInfo.reviewUrlTrustpilot
        ? extractReviewsFromUrl(dealerInfo.reviewUrlTrustpilot, 'Trustpilot')
        : Promise.resolve(createEmptyPlatformData('Trustpilot')),
      dealerInfo.reviewUrlConsumerAffairs
        ? extractReviewsFromUrl(dealerInfo.reviewUrlConsumerAffairs, 'Consumer Affairs')
        : Promise.resolve(createEmptyPlatformData('Consumer Affairs')),
      dealerInfo.reviewUrlCarsDotCom
        ? extractReviewsFromUrl(dealerInfo.reviewUrlCarsDotCom, 'Cars.com')
        : Promise.resolve(createEmptyPlatformData('Cars.com')),
      dealerInfo.reviewUrlEdmunds
        ? extractReviewsFromUrl(dealerInfo.reviewUrlEdmunds, 'Edmunds')
        : Promise.resolve(createEmptyPlatformData('Edmunds')),
    ]);

    // Calculate aggregate score
    const { score: aggregateScore, totalReviews } = calculateAggregateScore(
      googleData as PlatformReviewData,
      yelpData as PlatformReviewData,
      facebookData as PlatformReviewData,
      bbbData as BBBReviewData,
      dealerraterData as PlatformReviewData,
      trustpilotData as PlatformReviewData,
      consumerAffairsData as PlatformReviewData,
      carsDotComData as PlatformReviewData,
      edmundsData as PlatformReviewData
    );

    console.log(`\n=== Aggregation Results ===`);
    console.log(`Google: ${(googleData as PlatformReviewData).score || 'N/A'} (${googleData.reviewCount} reviews)`);
    console.log(`Yelp: ${(yelpData as PlatformReviewData).score || 'N/A'} (${yelpData.reviewCount} reviews)`);
    console.log(`Facebook: ${(facebookData as PlatformReviewData).score || 'N/A'} (${facebookData.reviewCount} reviews)`);
    console.log(`BBB: ${(bbbData as BBBReviewData).grade || 'N/A'} (${bbbData.reviewCount} reviews)`);
    console.log(`DealerRater: ${(dealerraterData as PlatformReviewData).score || 'N/A'} (${dealerraterData.reviewCount} reviews)`);
    console.log(`Trustpilot: ${(trustpilotData as PlatformReviewData).score || 'N/A'} (${trustpilotData.reviewCount} reviews)`);
    console.log(`Consumer Affairs: ${(consumerAffairsData as PlatformReviewData).score || 'N/A'} (${consumerAffairsData.reviewCount} reviews)`);
    console.log(`Cars.com: ${(carsDotComData as PlatformReviewData).score || 'N/A'} (${carsDotComData.reviewCount} reviews)`);
    console.log(`Edmunds: ${(edmundsData as PlatformReviewData).score || 'N/A'} (${edmundsData.reviewCount} reviews)`);
    console.log(`Aggregate Score: ${aggregateScore.toFixed(2)} (${totalReviews} total reviews)`);

    // Update dealer record with aggregated scores
    await db
      .update(dealers)
      .set({
        googleScore: (googleData as PlatformReviewData).score?.toString(),
        googleReviewCount: googleData.reviewCount,
        yelpScore: (yelpData as PlatformReviewData).score?.toString(),
        yelpReviewCount: yelpData.reviewCount,
        facebookScore: (facebookData as PlatformReviewData).score?.toString(),
        facebookReviewCount: facebookData.reviewCount,
        bbbScore: (bbbData as BBBReviewData).grade,
        bbbReviewCount: bbbData.reviewCount,
        dealerraterScore: (dealerraterData as PlatformReviewData).score?.toString(),
        dealerraterReviewCount: dealerraterData.reviewCount,
        trustpilotScore: (trustpilotData as PlatformReviewData).score?.toString(),
        trustpilotReviewCount: trustpilotData.reviewCount,
        consumerAffairsScore: (consumerAffairsData as PlatformReviewData).score?.toString(),
        consumerAffairsReviewCount: consumerAffairsData.reviewCount,
        carsDotComScore: (carsDotComData as PlatformReviewData).score?.toString(),
        carsDotComReviewCount: carsDotComData.reviewCount,
        edmundsScore: (edmundsData as PlatformReviewData).score?.toString(),
        edmundsReviewCount: edmundsData.reviewCount,
        aggregateScore: aggregateScore.toString(),
        aggregateReviewCount: totalReviews,
        lastAggregatedAt: new Date(),
      })
      .where(eq(dealers.id, dealerId));

    console.log(`✓ Review scores saved to database`);

    const result = {
      google: googleData as PlatformReviewData,
      yelp: yelpData as PlatformReviewData,
      facebook: facebookData as PlatformReviewData,
      bbb: bbbData as BBBReviewData,
      dealerrater: dealerraterData as PlatformReviewData,
      aggregateScore,
      totalReviews,
    };
    
    // Cache the result for 6 hours (expensive AI operation)
    cacheService.setReviewAggregation(dealerId, result);
    console.log(`✓ Review aggregation cached for 6 hours`);

    return result;

  } catch (error) {
    console.error("Error aggregating dealer reviews:", error);
    throw error;
  }
}
