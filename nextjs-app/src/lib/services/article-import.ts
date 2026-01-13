import { db } from "@/lib/db";
import { articles, articleVehicleLinks, articleUrlMappings, vehicles } from "@/lib/db/schema";
import { eq, sql, ilike, and, or } from "drizzle-orm";
import { GoogleGenAI } from "@google/genai";
import ImageKit from "imagekit";

const XLSX = require("xlsx");

// Initialize services
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY || "",
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY || "",
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || "",
});

// Types
interface ExcelArticle {
  id: number;
  image: string;
  title: string;
  status: string;
  slug: string;
  description: string;
  meta_tag: string;
  meta_title: string;
  meta_description: string;
  article_body: string;
  bottomline_title: string;
  bottomline: string;
  exterior_rank: string | number;
  floorplan_rank: string | number;
  storage_rank: string | number;
  safety_rank: string | number;
  livability_rank: string | number;
  year: string | number;
  floorplan: string;
  model: string;
  make: string;
  created_at: string;
  updated_at: string;
  featured_image_filename: string;
  featured_image_alt: string;
  category: string;
  is_featured: number;
  is_featured_main: number;
  exterior_rank_description: string;
  floorplan_rank_description: string;
  storage_rank_description: string;
  safety_rank_description: string;
  deleted_at: string;
  is_ai_generated: number;
  seo_url: string;
  button_label: string;
  button_url: string;
  button_title: string;
  target_location: string;
  lsiTerms: string;
  seoScore: number;
  wordCount: number;
  featured_image: string;
  article_type: string;
  first_name: string;
  last_name: string;
  shop_name: string;
}

interface ImportProgress {
  total: number;
  processed: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: string[];
}

// URL transformation patterns
const URL_TRANSFORMATIONS: Array<{ pattern: RegExp; transform: (match: RegExpMatchArray) => string }> = [
  // Old search URLs -> new format
  {
    pattern: /https?:\/\/(?:www\.)?searchshop\.com\/(rv|boat|auto|cycle|atv|snowmobile)\/search\?(.+)/,
    transform: (match) => {
      const vertical = match[1];
      const params = new URLSearchParams(match[2]);
      const newParams = new URLSearchParams();
      
      // Map old param names to new
      if (params.get("manufacturer")) newParams.set("make", params.get("manufacturer")!);
      if (params.get("model")) newParams.set("model", params.get("model")!);
      if (params.get("fromYear")) newParams.set("yearMin", params.get("fromYear")!);
      if (params.get("toYear")) newParams.set("yearMax", params.get("toYear")!);
      if (params.get("fromPrice")) newParams.set("priceMin", params.get("fromPrice")!);
      if (params.get("toPrice")) newParams.set("priceMax", params.get("toPrice")!);
      if (params.get("zip")) newParams.set("location", params.get("zip")!);
      if (params.get("radius")) newParams.set("radius", params.get("radius")!);
      
      return `/${vertical}/search?${newParams.toString()}`;
    },
  },
  // Old article URLs -> new format
  {
    pattern: /https?:\/\/(?:www\.)?searchshop\.com\/(rv|boat|auto|cycle|atv|snowmobile)\/research\/articles\/[^/]+\/([^/\s"]+)/,
    transform: (match) => `/articles/${match[2]}`,
  },
  // Old state search URLs
  {
    pattern: /https?:\/\/(?:www\.)?searchshop\.com\/(rv|boat|auto|cycle|atv|snowmobile)\/state\/([^/\s"]+)-for-sale/,
    transform: (match) => `/${match[1]}/search?state=${match[2].replace(/-/g, " ")}`,
  },
  // Old home page links
  {
    pattern: /https?:\/\/(?:www\.)?searchshop\.com\/(rv|boat|auto|cycle|atv|snowmobile)\/?$/,
    transform: (match) => `/${match[1]}`,
  },
  // Old general home page
  {
    pattern: /https?:\/\/(?:www\.)?searchshop\.com\/?$/,
    transform: () => "/",
  },
];

// Transform old URLs in content to new URLs
function transformUrls(content: string): string {
  let transformed = content;
  
  for (const { pattern, transform } of URL_TRANSFORMATIONS) {
    transformed = transformed.replace(new RegExp(pattern, "g"), (match) => {
      const groups = match.match(pattern);
      if (groups) {
        return transform(groups);
      }
      return match;
    });
  }
  
  return transformed;
}

// Upload image to ImageKit
async function uploadImageToImageKit(imageUrl: string, fileName: string): Promise<string | null> {
  try {
    // Skip if already on ImageKit or empty
    if (!imageUrl || imageUrl === "NULL" || imageUrl.includes("ik.imagekit.io")) {
      return imageUrl === "NULL" ? null : imageUrl;
    }
    
    // Fetch the image
    const response = await fetch(imageUrl);
    if (!response.ok) {
      console.error(`Failed to fetch image: ${imageUrl}`);
      return null;
    }
    
    const buffer = Buffer.from(await response.arrayBuffer());
    
    // Upload to ImageKit
    const result = await imagekit.upload({
      file: buffer,
      fileName: fileName,
      folder: "/articles",
    });
    
    return result.url;
  } catch (error) {
    console.error(`Error uploading image ${imageUrl}:`, error);
    return null;
  }
}

// Generate AI ratings for an article
async function generateAIRatings(article: ExcelArticle): Promise<{
  exteriorRank: number;
  exteriorRankDescription: string;
  floorplanRank: number;
  floorplanRankDescription: string;
  storageRank: number;
  storageRankDescription: string;
  safetyRank: number;
  safetyRankDescription: string;
  livabilityRank: number;
  livabilityRankDescription: string;
}> {
  try {
    const prompt = `You are an expert vehicle reviewer. Based on the following article about a ${article.make} ${article.model} (${article.year || ""}), generate ratings and brief descriptions for each category.

Article Title: ${article.title}
Article Content Summary: ${article.description}

Vehicle Type: ${article.shop_name || "RV"}
Make: ${article.make || "Unknown"}
Model: ${article.model || "Unknown"}
Year: ${article.year || "Unknown"}

Please provide ratings (1-10 scale) and brief descriptions (1-2 sentences) for:
1. Exterior - Overall exterior design, build quality, and aesthetics
2. Floorplan - Layout efficiency, space utilization, and flow
3. Storage - Available storage space and organization
4. Safety - Safety features and construction
5. Livability - Comfort, amenities, and day-to-day living features

Respond in JSON format only:
{
  "exterior": { "rank": 8, "description": "Brief description..." },
  "floorplan": { "rank": 7, "description": "Brief description..." },
  "storage": { "rank": 8, "description": "Brief description..." },
  "safety": { "rank": 9, "description": "Brief description..." },
  "livability": { "rank": 8, "description": "Brief description..." }
}`;

    const response = await genAI.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });
    const text = response.text || "";
    
    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in response");
    }
    
    const ratings = JSON.parse(jsonMatch[0]);
    
    return {
      exteriorRank: Math.min(10, Math.max(1, ratings.exterior?.rank || 7)),
      exteriorRankDescription: ratings.exterior?.description || "",
      floorplanRank: Math.min(10, Math.max(1, ratings.floorplan?.rank || 7)),
      floorplanRankDescription: ratings.floorplan?.description || "",
      storageRank: Math.min(10, Math.max(1, ratings.storage?.rank || 7)),
      storageRankDescription: ratings.storage?.description || "",
      safetyRank: Math.min(10, Math.max(1, ratings.safety?.rank || 7)),
      safetyRankDescription: ratings.safety?.description || "",
      livabilityRank: Math.min(10, Math.max(1, ratings.livability?.rank || 7)),
      livabilityRankDescription: ratings.livability?.description || "",
    };
  } catch (error) {
    console.error("AI ratings generation failed:", error);
    // Return default ratings on failure
    return {
      exteriorRank: 7,
      exteriorRankDescription: "",
      floorplanRank: 7,
      floorplanRankDescription: "",
      storageRank: 7,
      storageRankDescription: "",
      safetyRank: 7,
      safetyRankDescription: "",
      livabilityRank: 7,
      livabilityRankDescription: "",
    };
  }
}

// Map shop_name to vertical
function mapVertical(shopName: string): string {
  const mapping: Record<string, string> = {
    "RV": "rv",
    "Boat": "boat",
    "Auto": "auto",
    "Motorcycle": "cycle",
    "ATV": "atv",
    "Snowmobile": "snowmobile",
  };
  return mapping[shopName] || "rv";
}

// Calculate read time from word count
function calculateReadTime(content: string): string {
  const words = content.split(/\s+/).length;
  const minutes = Math.ceil(words / 200);
  return `${minutes} min read`;
}

// Fuzzy match article to inventory vehicles
async function findMatchingVehicles(article: ExcelArticle, vertical: string): Promise<Array<{ vehicleId: string; matchType: string; confidence: number }>> {
  const matches: Array<{ vehicleId: string; matchType: string; confidence: number }> = [];
  
  if (!article.make && !article.model) {
    return matches;
  }
  
  try {
    // Build conditions for matching
    const conditions = [eq(vehicles.vertical, vertical), eq(vehicles.isActive, true)];
    
    // Try exact make match first
    if (article.make) {
      const makeResults = await db
        .select({ id: vehicles.id, make: vehicles.make, model: vehicles.model, year: vehicles.year })
        .from(vehicles)
        .where(and(
          ...conditions,
          ilike(vehicles.make, `%${article.make}%`)
        ))
        .limit(10);
      
      for (const v of makeResults) {
        let confidence = 60; // Base confidence for make match
        let matchType = "partial";
        
        // Boost if model also matches
        if (article.model && v.model?.toLowerCase().includes(String(article.model).toLowerCase())) {
          confidence += 25;
          matchType = "fuzzy";
        }
        
        // Boost if year matches
        if (article.year && v.year === Number(article.year)) {
          confidence += 15;
          if (matchType === "fuzzy") matchType = "exact";
        }
        
        matches.push({ vehicleId: v.id, matchType, confidence });
      }
    }
    
    // Sort by confidence and limit
    return matches.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
  } catch (error) {
    console.error("Error finding matching vehicles:", error);
    return [];
  }
}

// Parse Excel file and return articles
export function parseExcelFile(filePath: string): ExcelArticle[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json(worksheet) as ExcelArticle[];
}

// Main import function
export async function importArticles(
  filePath: string,
  options: {
    generateRatings?: boolean;
    uploadImages?: boolean;
    matchVehicles?: boolean;
    dryRun?: boolean;
    limit?: number;
    onProgress?: (progress: ImportProgress) => void;
  } = {}
): Promise<ImportProgress> {
  const {
    generateRatings = true,
    uploadImages = true,
    matchVehicles = true,
    dryRun = false,
    limit,
    onProgress,
  } = options;
  
  const excelArticles = parseExcelFile(filePath);
  const articlesToProcess = limit ? excelArticles.slice(0, limit) : excelArticles;
  
  const progress: ImportProgress = {
    total: articlesToProcess.length,
    processed: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    errors: [],
  };
  
  console.log(`Starting import of ${progress.total} articles...`);
  
  for (const excelArticle of articlesToProcess) {
    try {
      // Skip deleted articles
      if (excelArticle.deleted_at && excelArticle.deleted_at !== "NULL") {
        progress.skipped++;
        progress.processed++;
        continue;
      }
      
      // Check if article already exists by legacy ID or slug
      const existing = await db
        .select({ id: articles.id })
        .from(articles)
        .where(or(
          eq(articles.legacyId, excelArticle.id),
          eq(articles.slug, excelArticle.slug)
        ))
        .limit(1);
      
      // Prepare article data
      const vertical = mapVertical(excelArticle.shop_name);
      
      // Transform URLs in content
      const transformedContent = transformUrls(excelArticle.article_body || "");
      const transformedButtonUrl = excelArticle.button_url ? transformUrls(excelArticle.button_url) : null;
      
      // Upload image if enabled
      let imageUrl = excelArticle.featured_image || "";
      if (uploadImages && imageUrl && imageUrl !== "NULL" && !dryRun) {
        const fileName = `article-${excelArticle.id}-${excelArticle.slug.substring(0, 30)}`;
        const uploadedUrl = await uploadImageToImageKit(imageUrl, fileName);
        if (uploadedUrl) {
          imageUrl = uploadedUrl;
        }
      }
      
      // Generate AI ratings if enabled
      let ratings = {
        exteriorRank: null as number | null,
        exteriorRankDescription: null as string | null,
        floorplanRank: null as number | null,
        floorplanRankDescription: null as string | null,
        storageRank: null as number | null,
        storageRankDescription: null as string | null,
        safetyRank: null as number | null,
        safetyRankDescription: null as string | null,
        livabilityRank: null as number | null,
        livabilityRankDescription: null as string | null,
      };
      
      if (generateRatings && !dryRun) {
        const aiRatings = await generateAIRatings(excelArticle);
        ratings = aiRatings as any;
      }
      
      const articleData = {
        title: excelArticle.title,
        slug: excelArticle.slug,
        description: excelArticle.description || "",
        content: transformedContent,
        category: excelArticle.category || "General",
        imageUrl: imageUrl || "/placeholder-article.jpg",
        imageAlt: excelArticle.featured_image_alt || excelArticle.title,
        readTime: calculateReadTime(transformedContent),
        status: excelArticle.status === "Published" ? "published" as const : "draft" as const,
        articleType: excelArticle.article_type || null,
        vertical,
        metaTitle: excelArticle.meta_title || null,
        metaDescription: excelArticle.meta_description || null,
        metaTags: excelArticle.meta_tag || null,
        ...ratings,
        bottomlineTitle: excelArticle.bottomline_title !== "NULL" ? excelArticle.bottomline_title : null,
        bottomline: excelArticle.bottomline !== "NULL" ? excelArticle.bottomline : null,
        vehicleMake: excelArticle.make !== "NULL" ? excelArticle.make : null,
        vehicleModel: excelArticle.model !== "NULL" ? excelArticle.model : null,
        vehicleYear: excelArticle.year && excelArticle.year !== "NULL" ? Number(excelArticle.year) : null,
        vehicleFloorplan: excelArticle.floorplan !== "NULL" ? excelArticle.floorplan : null,
        authorFirstName: excelArticle.first_name !== "NULL" ? excelArticle.first_name : "SearchShop",
        authorLastName: excelArticle.last_name !== "NULL" ? excelArticle.last_name : "Team",
        isFeatured: excelArticle.is_featured === 1,
        isFeaturedMain: excelArticle.is_featured_main === 1,
        buttonLabel: excelArticle.button_label !== "NULL" ? excelArticle.button_label : null,
        buttonUrl: transformedButtonUrl,
        buttonTitle: excelArticle.button_title !== "NULL" ? excelArticle.button_title : null,
        legacyId: excelArticle.id,
        publishedAt: excelArticle.status === "Published" ? new Date(excelArticle.created_at) : null,
      };
      
      if (!dryRun) {
        if (existing.length > 0) {
          // Update existing article
          await db
            .update(articles)
            .set({ ...articleData, updatedAt: new Date() })
            .where(eq(articles.id, existing[0].id));
          progress.updated++;
          
          // Match vehicles if enabled
          if (matchVehicles && articleData.vehicleMake) {
            const vehicleMatches = await findMatchingVehicles(excelArticle, vertical);
            
            // Clear existing links
            await db.delete(articleVehicleLinks).where(eq(articleVehicleLinks.articleId, existing[0].id));
            
            // Insert new links
            for (const match of vehicleMatches) {
              await db.insert(articleVehicleLinks).values({
                articleId: existing[0].id,
                vehicleId: match.vehicleId,
                matchType: match.matchType,
                matchConfidence: match.confidence,
              });
            }
          }
        } else {
          // Insert new article
          const [inserted] = await db.insert(articles).values(articleData).returning({ id: articles.id });
          progress.created++;
          
          // Match vehicles if enabled
          if (matchVehicles && articleData.vehicleMake && inserted) {
            const vehicleMatches = await findMatchingVehicles(excelArticle, vertical);
            
            for (const match of vehicleMatches) {
              await db.insert(articleVehicleLinks).values({
                articleId: inserted.id,
                vehicleId: match.vehicleId,
                matchType: match.matchType,
                matchConfidence: match.confidence,
              });
            }
          }
        }
      } else {
        // Dry run - just count
        if (existing.length > 0) {
          progress.updated++;
        } else {
          progress.created++;
        }
      }
      
      progress.processed++;
      
      if (onProgress) {
        onProgress(progress);
      }
      
      // Log progress every 10 articles
      if (progress.processed % 10 === 0) {
        console.log(`Progress: ${progress.processed}/${progress.total} (${progress.created} created, ${progress.updated} updated)`);
      }
      
      // Rate limit for AI calls
      if (generateRatings && !dryRun) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } catch (error: any) {
      console.error(`Error processing article ${excelArticle.id}:`, error);
      progress.failed++;
      progress.errors.push(`Article ${excelArticle.id}: ${error.message}`);
      progress.processed++;
    }
  }
  
  console.log(`Import complete: ${progress.created} created, ${progress.updated} updated, ${progress.skipped} skipped, ${progress.failed} failed`);
  
  return progress;
}

// Export for API route usage
export type { ImportProgress, ExcelArticle };
