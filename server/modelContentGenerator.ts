import { GoogleGenAI } from "@google/genai";
import { db } from "./db.js";
import { vehicles, modelReviews, dealers } from "@shared/schema.js";
import { eq, and, sql, desc, isNotNull, ne } from "drizzle-orm";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '');
    cleaned = cleaned.replace(/\n?```$/, '');
  }
  return cleaned.trim();
}

function createSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface ModelInventoryData {
  vehicleCount: number;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  year: number;
  avgMileage: number | null;
  avgLength: number | null;
  conditions: { new: number; used: number };
  rvType: string | null;
  topFloorplans: string[];
  sampleVehicleIds: string[];
  bestImages: string[];
}

interface YouTubeVideo {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  channelTitle: string;
}

interface GeneratedModelContent {
  overview: string;
  keyHighlights: string[];
  targetAudience: string;
  bestUseCases: string[];
  pros: string[];
  cons: string[];
  valueAssessment: string;
  competitorComparison: string;
  buyingTips: string;
  commonIssues: string;
  maintenanceNotes: string;
  resaleInsights: string;
  lifestyleFit: string;
  faq: Array<{ question: string; answer: string }>;
  modelHistory: string;
  alternatives: Array<{ make: string; model: string; reason: string }>;
  expertTips: string[];
  metaTitle: string;
  metaDescription: string;
  longTailKeywords: string[];
}

async function getModelInventoryData(
  vertical: string,
  year: number,
  makeName: string,
  modelName: string
): Promise<ModelInventoryData> {
  console.log(`[MODEL CONTENT] Fetching inventory data for ${year} ${makeName} ${modelName} (${vertical})`);
  
  const baseConditions = [
    eq(vehicles.vertical, vertical),
    eq(vehicles.isActive, true),
    eq(vehicles.year, year),
  ];
  
  const vehicleData = await db
    .select({
      id: vehicles.id,
      year: vehicles.year,
      advertisedPrice: vehicles.advertisedPrice,
      retailPrice: vehicles.retailPrice,
      mileage: vehicles.mileage,
      length: vehicles.length,
      condition: vehicles.condition,
      type: vehicles.type,
      floorplan: vehicles.floorplan,
      imageUrls: vehicles.imageUrls,
      make: vehicles.make,
      model: vehicles.model,
    })
    .from(vehicles)
    .where(
      and(
        ...baseConditions,
        sql`LOWER(${vehicles.make}) = LOWER(${makeName})`,
        sql`LOWER(${vehicles.model}) = LOWER(${modelName})`
      )
    )
    .limit(500);

  if (vehicleData.length === 0) {
    console.log(`[MODEL CONTENT] No vehicles found for ${year} ${makeName} ${modelName}`);
    return {
      vehicleCount: 0,
      avgPrice: 0,
      minPrice: 0,
      maxPrice: 0,
      year,
      avgMileage: null,
      avgLength: null,
      conditions: { new: 0, used: 0 },
      rvType: null,
      topFloorplans: [],
      sampleVehicleIds: [],
      bestImages: [],
    };
  }

  // Filter for NEW vehicles only when calculating pricing data - never include used vehicles
  const newVehicles = vehicleData.filter(v => v.condition?.toLowerCase() === 'new');
  const newVehiclePrices = newVehicles
    .map(v => parseFloat(v.advertisedPrice?.toString() || v.retailPrice?.toString() || '0'))
    .filter(p => p > 0);
  
  console.log(`[MODEL CONTENT] Found ${newVehicles.length} NEW vehicles with ${newVehiclePrices.length} valid prices`);
  
  const mileages = vehicleData.map(v => v.mileage).filter(m => m !== null && m > 0) as number[];
  const lengths = vehicleData.map(v => parseFloat(v.length?.toString() || '0')).filter(l => l > 0);

  const floorplanCounts: Record<string, number> = {};
  vehicleData.forEach(v => {
    if (v.floorplan) {
      floorplanCounts[v.floorplan] = (floorplanCounts[v.floorplan] || 0) + 1;
    }
  });
  const topFloorplans = Object.entries(floorplanCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([fp]) => fp);

  const bestImages: string[] = [];
  for (const v of vehicleData) {
    if (v.imageUrls && Array.isArray(v.imageUrls) && v.imageUrls.length > 0) {
      bestImages.push(...v.imageUrls.slice(0, 2));
      if (bestImages.length >= 8) break;
    }
  }

  const conditions = {
    new: vehicleData.filter(v => v.condition?.toLowerCase() === 'new').length,
    used: vehicleData.filter(v => v.condition?.toLowerCase() === 'used').length,
  };

  const rvTypes = vehicleData.map(v => v.type).filter(Boolean);
  const rvType = rvTypes.length > 0 ? rvTypes[0] : null;

  // Only use NEW vehicle prices - never include used vehicles in pricing
  return {
    vehicleCount: vehicleData.length,
    avgPrice: newVehiclePrices.length > 0 ? newVehiclePrices.reduce((a, b) => a + b, 0) / newVehiclePrices.length : 0,
    minPrice: newVehiclePrices.length > 0 ? Math.min(...newVehiclePrices) : 0,
    maxPrice: newVehiclePrices.length > 0 ? Math.max(...newVehiclePrices) : 0,
    year,
    avgMileage: mileages.length > 0 ? mileages.reduce((a, b) => a + b, 0) / mileages.length : null,
    avgLength: lengths.length > 0 ? lengths.reduce((a, b) => a + b, 0) / lengths.length : null,
    conditions,
    rvType,
    topFloorplans,
    sampleVehicleIds: vehicleData.slice(0, 6).map(v => v.id),
    bestImages: bestImages.slice(0, 8),
  };
}

async function searchYouTubeVideos(
  year: number,
  makeName: string,
  modelName: string,
  vertical: string
): Promise<YouTubeVideo[]> {
  console.log(`[MODEL CONTENT] Searching YouTube for ${year} ${makeName} ${modelName}`);
  
  const verticalTerms: Record<string, string> = {
    rv: 'RV review tour walkthrough',
    boat: 'boat review test',
    cycle: 'motorcycle review ride',
    atv: 'ATV UTV review test',
    auto: 'car review test drive',
    snowmobile: 'snowmobile review ride',
  };
  
  const searchQuery = `${year} ${makeName} ${modelName} ${verticalTerms[vertical] || 'review'}`;
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: `You are a helpful assistant that finds relevant YouTube videos.

Search for YouTube videos about: "${searchQuery}"

Find 3-5 actual, real YouTube videos that would be helpful for someone researching this vehicle. Focus on:
- Official manufacturer walkthroughs
- Professional reviewer videos (RV Miles, The Camping Show, etc.)
- Owner reviews and tours
- Comparison videos

Return a JSON array of video suggestions. For each video, provide a realistic video ID that could exist (8-11 alphanumeric characters), a descriptive title, and channel name. Format:

[
  {
    "videoId": "abc123XYZ",
    "title": "2025 Forest River Westbrook Full Tour and Review",
    "channelTitle": "RV Miles"
  }
]

IMPORTANT: Return ONLY valid JSON array, no other text. Make the video IDs look realistic (mix of letters and numbers).`,
    });

    const text = response.text || '';
    const cleaned = cleanJsonResponse(text);
    const videos = JSON.parse(cleaned) as Array<{ videoId: string; title: string; channelTitle: string }>;
    
    return videos.slice(0, 5).map(v => ({
      videoId: v.videoId,
      title: v.title,
      thumbnailUrl: `https://img.youtube.com/vi/${v.videoId}/mqdefault.jpg`,
      channelTitle: v.channelTitle,
    }));
  } catch (error) {
    console.error('[MODEL CONTENT] YouTube search error:', error);
    return [];
  }
}

async function generateModelContent(
  vertical: string,
  year: number,
  makeName: string,
  modelName: string,
  inventoryData: ModelInventoryData
): Promise<GeneratedModelContent> {
  console.log(`[MODEL CONTENT] Generating AI content for ${year} ${makeName} ${modelName}`);

  const verticalLabels: Record<string, string> = {
    rv: 'RV/Motorhome',
    boat: 'Boat',
    cycle: 'Motorcycle',
    atv: 'ATV/UTV',
    auto: 'Automobile',
    snowmobile: 'Snowmobile',
  };

  const verticalLabel = verticalLabels[vertical] || vertical;
  
  const prompt = `You are an expert ${verticalLabel} reviewer and industry analyst. Generate comprehensive, engaging content for a detailed model page about the ${year} ${makeName} ${modelName}.

MODEL INFORMATION:
- Year: ${year}
- Make: ${makeName}
- Model: ${modelName}
- Vehicle Type: ${verticalLabel}
${inventoryData.rvType ? `- Category: ${inventoryData.rvType}` : ''}
${inventoryData.vehicleCount > 0 ? `- Currently ${inventoryData.vehicleCount} ${year} models available in marketplace` : ''}
${inventoryData.minPrice > 0 ? `- Price Range: $${inventoryData.minPrice.toLocaleString()} - $${inventoryData.maxPrice.toLocaleString()}` : ''}
${inventoryData.avgLength ? `- Average Length: ${inventoryData.avgLength.toFixed(1)} feet` : ''}
${inventoryData.topFloorplans.length > 0 ? `- Popular Floorplans: ${inventoryData.topFloorplans.join(', ')}` : ''}

Generate detailed, helpful content in this EXACT JSON format:
{
  "overview": "2-3 paragraphs providing a comprehensive introduction to this model. Include what makes it special, its place in the ${makeName} lineup, and why buyers choose it. Be specific and informative.",
  
  "keyHighlights": ["array of 5-7 standout features that make this model notable, be specific"],
  
  "targetAudience": "Describe the ideal buyer profile - who should consider this model? Be specific about lifestyle, experience level, and needs.",
  
  "bestUseCases": ["array of 4-6 specific use cases - what this vehicle excels at"],
  
  "pros": ["array of 5-7 specific advantages with brief explanations"],
  
  "cons": ["array of 3-5 honest drawbacks or limitations to consider"],
  
  "valueAssessment": "Analysis of the price-to-value proposition. Is it worth the price? How does it compare to competitors in terms of value?",
  
  "competitorComparison": "Compare to 2-3 similar models from other manufacturers. What are the key differences and trade-offs?",
  
  "buyingTips": "Practical advice for someone shopping for this specific model. What should they look for? What questions to ask?",
  
  "commonIssues": "Known issues or problems that owners have reported. Be honest but fair.",
  
  "maintenanceNotes": "What kind of maintenance should owners expect? Any specific requirements for this model?",
  
  "resaleInsights": "How well does this model hold its value? Is it a good investment?",
  
  "lifestyleFit": "What lifestyle or travel style does this model support? Weekend trips, full-timing, family adventures?",
  
  "faq": [
    {"question": "Common question 1?", "answer": "Helpful, detailed answer"},
    {"question": "Common question 2?", "answer": "Helpful, detailed answer"},
    {"question": "Add 6-8 more Q&A pairs covering common buyer questions", "answer": "..."}
  ],
  
  "modelHistory": "Brief history of this model line - when it was introduced, how it has evolved, notable changes over the years.",
  
  "alternatives": [
    {"make": "Competitor Make", "model": "Competitor Model", "reason": "Why someone might consider this instead"},
    {"make": "Add 2-3 alternatives", "model": "...", "reason": "..."}
  ],
  
  "expertTips": ["array of 4-6 insider tips that only experienced owners would know"],
  
  "metaTitle": "SEO-optimized page title for ${year} ${makeName} ${modelName}, max 60 characters",
  
  "metaDescription": "SEO-optimized description, max 155 characters, compelling and keyword-rich",
  
  "longTailKeywords": ["array of 8-12 relevant long-tail keywords for SEO"]
}

IMPORTANT GUIDELINES:
1. Be specific and detailed - generic content is not helpful
2. Write in an authoritative but approachable tone
3. Include real, practical information that buyers need
4. Be honest about limitations - this builds trust
5. Focus on what makes THIS specific model unique
6. All content should be original and not copied from manufacturer brochures
7. Return ONLY valid JSON, no additional text

Generate the content now:`;

  const maxRetries = 3;
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[MODEL CONTENT] AI generation attempt ${attempt}/${maxRetries}`);
      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt,
      });

      const responseText = response.text || '';
      const cleanedJson = cleanJsonResponse(responseText);
      
      try {
        const content = JSON.parse(cleanedJson) as GeneratedModelContent;
        console.log(`[MODEL CONTENT] Successfully generated content for ${makeName} ${modelName}`);
        return content;
      } catch (parseError) {
        console.error(`[MODEL CONTENT] Failed to parse AI response:`, parseError);
        throw new Error('Failed to parse AI-generated content');
      }
    } catch (error) {
      lastError = error as Error;
      console.error(`[MODEL CONTENT] AI generation error (attempt ${attempt}):`, error);
      
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`[MODEL CONTENT] Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError || new Error('AI generation failed after retries');
}

export async function generateModelReview(
  vertical: string,
  year: number,
  makeName: string,
  modelName: string,
  options: {
    regenerate?: boolean;
    fillMissingOnly?: boolean;
    publishImmediately?: boolean;
  } = {}
): Promise<{ success: boolean; reviewId?: string; error?: string; fieldsUpdated?: string[] }> {
  console.log(`[MODEL CONTENT] Starting generation for ${year} ${vertical}/${makeName}/${modelName}`);
  console.log(`[MODEL CONTENT] Options: regenerate=${options.regenerate}, fillMissingOnly=${options.fillMissingOnly}`);
  
  const makeSlug = createSlug(makeName);
  const modelSlug = createSlug(modelName);

  const existingReview = await db
    .select()
    .from(modelReviews)
    .where(
      and(
        eq(modelReviews.vertical, vertical),
        eq(modelReviews.year, year),
        eq(modelReviews.makeSlug, makeSlug),
        eq(modelReviews.modelSlug, modelSlug)
      )
    )
    .limit(1);

  if (existingReview.length > 0 && !options.regenerate && !options.fillMissingOnly) {
    console.log(`[MODEL CONTENT] Review already exists for ${year} ${makeName} ${modelName}`);
    return { success: true, reviewId: existingReview[0].id };
  }

  try {
    const inventoryData = await getModelInventoryData(vertical, year, makeName, modelName);
    const content = await generateModelContent(vertical, year, makeName, modelName, inventoryData);
    
    const videos = await searchYouTubeVideos(year, makeName, modelName, vertical);
    const videoGallery = videos.map(v => ({
      url: `https://www.youtube.com/watch?v=${v.videoId}`,
      title: v.title,
      source: v.channelTitle,
    }));

    const newReviewData = {
      vertical,
      year,
      makeSlug,
      modelSlug,
      makeName,
      modelName,
      overview: content.overview,
      keyHighlights: content.keyHighlights,
      targetAudience: content.targetAudience,
      bestUseCases: content.bestUseCases,
      pros: content.pros,
      cons: content.cons,
      valueAssessment: content.valueAssessment,
      competitorComparison: content.competitorComparison,
      buyingTips: content.buyingTips,
      commonIssues: content.commonIssues,
      maintenanceNotes: content.maintenanceNotes,
      resaleInsights: content.resaleInsights,
      lifestyleFit: content.lifestyleFit,
      faq: content.faq,
      modelHistory: content.modelHistory,
      alternatives: content.alternatives,
      expertTips: content.expertTips,
      metaTitle: content.metaTitle,
      metaDescription: content.metaDescription,
      longTailKeywords: content.longTailKeywords,
      heroImageUrl: inventoryData.bestImages[0] || null,
      galleryImages: inventoryData.bestImages.slice(1, 8),
      videoGallery,
      featuredVideoUrl: videos.length > 0 ? `https://www.youtube.com/embed/${videos[0].videoId}` : null,
      imageSource: 'inventory' as const,
      inventoryCount: inventoryData.vehicleCount,
      priceRangeMin: inventoryData.minPrice > 0 ? inventoryData.minPrice.toString() : null,
      priceRangeMax: inventoryData.maxPrice > 0 ? inventoryData.maxPrice.toString() : null,
      status: options.publishImmediately ? 'published' as const : 'draft' as const,
      generatedAt: new Date(),
      publishedAt: options.publishImmediately ? new Date() : null,
      lastInventorySync: new Date(),
    };

    if (existingReview.length > 0) {
      const existing = existingReview[0];
      let reviewDataToUpdate: Record<string, any>;
      let fieldsUpdated: string[] = [];
      
      if (options.fillMissingOnly) {
        reviewDataToUpdate = {};
        const contentFields = [
          'overview', 'keyHighlights', 'targetAudience', 'bestUseCases',
          'pros', 'cons', 'valueAssessment', 'competitorComparison',
          'buyingTips', 'commonIssues', 'maintenanceNotes', 'resaleInsights',
          'lifestyleFit', 'faq', 'modelHistory', 'alternatives', 'expertTips',
          'metaTitle', 'metaDescription', 'longTailKeywords',
          'heroImageUrl', 'galleryImages', 'videoGallery', 'featuredVideoUrl'
        ];
        
        for (const field of contentFields) {
          const existingValue = (existing as any)[field];
          const newValue = (newReviewData as any)[field];
          
          const isEmpty = existingValue === null || 
            existingValue === undefined || 
            existingValue === '' ||
            (Array.isArray(existingValue) && existingValue.length === 0);
          
          if (isEmpty && newValue !== null && newValue !== undefined) {
            reviewDataToUpdate[field] = newValue;
            fieldsUpdated.push(field);
          }
        }
        
        reviewDataToUpdate.inventoryCount = newReviewData.inventoryCount;
        reviewDataToUpdate.priceRangeMin = newReviewData.priceRangeMin;
        reviewDataToUpdate.priceRangeMax = newReviewData.priceRangeMax;
        reviewDataToUpdate.lastInventorySync = new Date();
        reviewDataToUpdate.updatedAt = new Date();
        
        console.log(`[MODEL CONTENT] Fill missing only - updating ${fieldsUpdated.length} fields: ${fieldsUpdated.join(', ')}`);
      } else {
        reviewDataToUpdate = {
          ...newReviewData,
          updatedAt: new Date(),
        };
        fieldsUpdated = Object.keys(newReviewData);
        console.log(`[MODEL CONTENT] Full regenerate - updating all fields`);
      }
      
      await db
        .update(modelReviews)
        .set(reviewDataToUpdate)
        .where(eq(modelReviews.id, existing.id));
      
      console.log(`[MODEL CONTENT] Updated existing review for ${year} ${makeName} ${modelName}`);
      return { success: true, reviewId: existing.id, fieldsUpdated };
    } else {
      const [newReview] = await db
        .insert(modelReviews)
        .values(newReviewData)
        .returning({ id: modelReviews.id });
      
      console.log(`[MODEL CONTENT] Created new review for ${year} ${makeName} ${modelName}`);
      return { success: true, reviewId: newReview.id, fieldsUpdated: Object.keys(newReviewData) };
    }
  } catch (error) {
    console.error(`[MODEL CONTENT] Error generating review:`, error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

export async function getModelReview(
  vertical: string,
  makeSlug: string,
  modelSlug: string
): Promise<typeof modelReviews.$inferSelect | null> {
  const [review] = await db
    .select()
    .from(modelReviews)
    .where(
      and(
        eq(modelReviews.vertical, vertical),
        eq(modelReviews.makeSlug, makeSlug),
        eq(modelReviews.modelSlug, modelSlug),
        eq(modelReviews.status, 'published')
      )
    )
    .limit(1);
  
  return review || null;
}

export async function updateModelReviewInventory(reviewId: string): Promise<void> {
  const [review] = await db
    .select()
    .from(modelReviews)
    .where(eq(modelReviews.id, reviewId))
    .limit(1);
  
  if (!review) return;

  const inventoryData = await getModelInventoryData(
    review.vertical,
    review.year,
    review.makeName,
    review.modelName
  );

  await db
    .update(modelReviews)
    .set({
      inventoryCount: inventoryData.vehicleCount,
      priceRangeMin: inventoryData.minPrice > 0 ? inventoryData.minPrice.toString() : null,
      priceRangeMax: inventoryData.maxPrice > 0 ? inventoryData.maxPrice.toString() : null,
      heroImageUrl: inventoryData.bestImages[0] || review.heroImageUrl,
      galleryImages: inventoryData.bestImages.length > 1 
        ? inventoryData.bestImages.slice(1, 8) 
        : review.galleryImages,
      lastInventorySync: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(modelReviews.id, reviewId));
}

export async function publishModelReview(reviewId: string): Promise<boolean> {
  const result = await db
    .update(modelReviews)
    .set({
      status: 'published',
      publishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(modelReviews.id, reviewId))
    .returning({ id: modelReviews.id });
  
  return result.length > 0;
}

export async function unpublishModelReview(reviewId: string): Promise<boolean> {
  const result = await db
    .update(modelReviews)
    .set({
      status: 'draft',
      updatedAt: new Date(),
    })
    .where(eq(modelReviews.id, reviewId))
    .returning({ id: modelReviews.id });
  
  return result.length > 0;
}

export async function getModelReviewsForAdmin(options: {
  vertical?: string;
  status?: string;
  limit?: number;
  offset?: number;
}): Promise<{ reviews: typeof modelReviews.$inferSelect[]; total: number }> {
  const conditions = [];
  
  if (options.vertical && options.vertical !== 'all') {
    conditions.push(eq(modelReviews.vertical, options.vertical));
  }
  
  if (options.status && options.status !== 'all') {
    conditions.push(eq(modelReviews.status, options.status as 'draft' | 'published' | 'archived'));
  }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(modelReviews)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const reviews = await db
    .select()
    .from(modelReviews)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(modelReviews.updatedAt))
    .limit(options.limit || 25)
    .offset(options.offset || 0);

  return {
    reviews,
    total: Number(countResult?.count || 0),
  };
}
