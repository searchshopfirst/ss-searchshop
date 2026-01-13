import { analyzeImageQuality, selectBestImage as selectBestImageAI } from "./imageAnalysis";
import { db } from "./db";
import { imageAnalysisCache } from "@shared/schema";
import { eq, inArray } from "drizzle-orm";

interface ImageOrderResult {
  orderedUrls: string[];
  method: 'pattern' | 'ai' | 'original';
  primaryImageUrl: string | null;
  confidence: number;
  reasoning: string;
}

interface PatternScore {
  url: string;
  score: number;
  reasons: string[];
}

const FRONT_EXTERIOR_KEYWORDS = [
  'front', 'exterior', 'main', 'hero', 'primary', 'cover', 'lead', 
  'featured', 'thumbnail', 'preview', 'first', 'default', 'splash'
];

// Position patterns that indicate first/primary image (handled separately with regex)
const FIRST_POSITION_PATTERNS = [
  /_01[._-]/,      // _01. or _01- or _01_
  /-01[._-]/,      // -01. or -01- or -01_
  /_1[._-]/,       // _1. or _1- (but not years like 2017-)
  /-1[._-](?!\d)/  // -1- or -1. but NOT followed by more digits (excludes -1-680c hash)
];

const INTERIOR_KEYWORDS = [
  'interior', 'inside', 'cabin', 'cockpit', 'bedroom', 'bathroom',
  'kitchen', 'living', 'dinette', 'bunk', 'bath', 'galley', 'salon'
];

const REAR_KEYWORDS = [
  'rear', 'back', 'behind', 'tail', 'hitch', 'bumper'
];

const SIDE_KEYWORDS = [
  'side', 'profile', 'lateral', 'passenger', 'driver'
];

const DETAIL_KEYWORDS = [
  'wheel', 'tire', 'engine', 'detail', 'close', 'zoom', 'feature',
  'logo', 'badge', 'dashboard', 'console', 'storage', 'cabinet'
];

const FLOORPLAN_KEYWORDS = [
  'floorplan', 'floor_plan', 'floor-plan', 'layout', 'blueprint',
  'diagram', 'schematic', 'drawing', 'plan', 'specs',
  'tech_drawing', 'unit_tech_drawing', 'technical', 'spec_sheet',
  'dimension', 'spec.png', 'spec.jpg'
];

function scoreUrlByPattern(url: string): PatternScore {
  const lowerUrl = url.toLowerCase();
  let score = 50;
  const reasons: string[] = [];

  // Check for front/exterior keywords
  for (const keyword of FRONT_EXTERIOR_KEYWORDS) {
    if (lowerUrl.includes(keyword)) {
      score += 20;
      reasons.push(`Contains front/exterior keyword: ${keyword}`);
      break;
    }
  }

  // Check for first position patterns (using regex for precision)
  for (const pattern of FIRST_POSITION_PATTERNS) {
    if (pattern.test(lowerUrl)) {
      score += 25;
      reasons.push(`First position pattern detected`);
      break;
    }
  }

  // Check for floorplan/diagram patterns
  for (const keyword of FLOORPLAN_KEYWORDS) {
    if (lowerUrl.includes(keyword)) {
      score -= 80;
      reasons.push(`Floorplan/diagram detected: ${keyword}`);
      break;
    }
  }

  // Check for interior keywords
  for (const keyword of INTERIOR_KEYWORDS) {
    if (lowerUrl.includes(keyword)) {
      score -= 30;
      reasons.push(`Interior shot detected: ${keyword}`);
      break;
    }
  }

  // Check for rear view keywords
  for (const keyword of REAR_KEYWORDS) {
    if (lowerUrl.includes(keyword)) {
      score -= 15;
      reasons.push(`Rear view detected: ${keyword}`);
      break;
    }
  }

  // Check for side view keywords
  for (const keyword of SIDE_KEYWORDS) {
    if (lowerUrl.includes(keyword)) {
      score -= 10;
      reasons.push(`Side view detected: ${keyword}`);
      break;
    }
  }

  // Check for detail/close-up keywords
  for (const keyword of DETAIL_KEYWORDS) {
    if (lowerUrl.includes(keyword)) {
      score -= 20;
      reasons.push(`Detail/close-up detected: ${keyword}`);
      break;
    }
  }

  // Extract filename for position analysis
  const filename = lowerUrl.split('/').pop() || '';
  
  // Multiple patterns to detect image position number in filename
  // Pattern 1: vehicle-name-1-hash.jpg (autoadmanager format)
  // Pattern 2: vehicle-name-1.jpg (simple format)
  // Pattern 3: vehicle_name_01.jpg (underscore with leading zero)
  const positionPatterns = [
    /[-_](\d{1,2})-[a-f0-9]{6,}\.(?:jpg|jpeg|png|gif|webp)/i,  // -1-hash.jpg format
    /[-_](\d{1,2})\.(?:jpg|jpeg|png|gif|webp)/i,               // -1.jpg format  
    /[-_]0?(\d{1,2})[-_.](?!20\d{2})/,                         // _01_ format, not years
  ];
  
  let positionFound = false;
  for (const pattern of positionPatterns) {
    const match = filename.match(pattern);
    if (match && !positionFound) {
      const position = parseInt(match[1], 10);
      positionFound = true;
      
      // Use inverse position for granular scoring - lower numbers = higher score
      // This ensures proper ordering when all else is equal
      const positionBonus = Math.max(0, 25 - position * 2);
      score += positionBonus;
      
      if (position === 1 || position === 0) {
        reasons.push(`First image position: +${positionBonus}`);
      } else if (position <= 5) {
        reasons.push(`Early position ${position}: +${positionBonus}`);
      } else if (position > 15) {
        score -= 10; // Extra penalty for very late
        reasons.push(`Late position ${position}: +${positionBonus} -10`);
      } else {
        reasons.push(`Position ${position}: +${positionBonus}`);
      }
      break;
    }
  }

  // Check for tech drawing patterns
  const techDrawingPatterns = ['tech_drawing', 'technical', 'spec_sheet', 'dimension'];
  for (const pattern of techDrawingPatterns) {
    if (lowerUrl.includes(pattern)) {
      score -= 70;
      reasons.push(`Technical drawing detected: ${pattern}`);
      break;
    }
  }

  return { url, score, reasons };
}

function orderByUrlPatterns(imageUrls: string[]): { orderedUrls: string[]; hasConfidentMatch: boolean; topScore: number } {
  if (!imageUrls || imageUrls.length === 0) {
    return { orderedUrls: [], hasConfidentMatch: false, topScore: 0 };
  }

  const scored = imageUrls.map(url => scoreUrlByPattern(url));
  scored.sort((a, b) => b.score - a.score);

  const topScore = scored[0]?.score || 0;
  const secondScore = scored[1]?.score || 0;

  const hasConfidentMatch = topScore >= 65 && (topScore - secondScore) >= 10;

  return {
    orderedUrls: scored.map(s => s.url),
    hasConfidentMatch,
    topScore
  };
}

export async function orderImagesForDisplay(
  imageUrls: string[],
  options: { 
    useAI?: boolean; 
    vertical?: string;
    maxAIAnalysis?: number;
  } = {}
): Promise<ImageOrderResult> {
  const { useAI = true, vertical = 'rv', maxAIAnalysis = 5 } = options;

  if (!imageUrls || imageUrls.length === 0) {
    return {
      orderedUrls: [],
      method: 'original',
      primaryImageUrl: null,
      confidence: 0,
      reasoning: 'No images provided'
    };
  }

  if (imageUrls.length === 1) {
    return {
      orderedUrls: imageUrls,
      method: 'original',
      primaryImageUrl: imageUrls[0],
      confidence: 100,
      reasoning: 'Only one image available'
    };
  }

  const patternResult = orderByUrlPatterns(imageUrls);

  if (patternResult.hasConfidentMatch) {
    console.log(`[IMAGE-ORDER] Pattern detection found confident match (score: ${patternResult.topScore})`);
    return {
      orderedUrls: patternResult.orderedUrls,
      method: 'pattern',
      primaryImageUrl: patternResult.orderedUrls[0],
      confidence: Math.min(patternResult.topScore, 100),
      reasoning: `URL pattern detection identified front exterior image with confidence ${patternResult.topScore}`
    };
  }

  if (!useAI) {
    return {
      orderedUrls: patternResult.orderedUrls.length > 0 ? patternResult.orderedUrls : imageUrls,
      method: 'pattern',
      primaryImageUrl: patternResult.orderedUrls[0] || imageUrls[0],
      confidence: patternResult.topScore,
      reasoning: `URL pattern detection (AI disabled), best guess with score ${patternResult.topScore}`
    };
  }

  console.log(`[IMAGE-ORDER] Pattern detection inconclusive (score: ${patternResult.topScore}), using AI analysis...`);

  try {
    const urlsToAnalyze = patternResult.orderedUrls.slice(0, maxAIAnalysis);
    const aiResult = await selectBestImageAI(urlsToAnalyze);

    if (aiResult && aiResult.score >= 50) {
      const reordered = [aiResult.imageUrl, ...imageUrls.filter(u => u !== aiResult.imageUrl)];
      return {
        orderedUrls: reordered,
        method: 'ai',
        primaryImageUrl: aiResult.imageUrl,
        confidence: aiResult.score,
        reasoning: `AI analysis selected image: ${aiResult.analysis.angle} angle, score ${aiResult.score}/100`
      };
    }

    return {
      orderedUrls: patternResult.orderedUrls.length > 0 ? patternResult.orderedUrls : imageUrls,
      method: 'pattern',
      primaryImageUrl: patternResult.orderedUrls[0] || imageUrls[0],
      confidence: patternResult.topScore,
      reasoning: `AI analysis found no suitable image (best: ${aiResult?.score || 0}), using pattern-based order`
    };

  } catch (error) {
    console.error('[IMAGE-ORDER] AI analysis failed:', error);
    return {
      orderedUrls: patternResult.orderedUrls.length > 0 ? patternResult.orderedUrls : imageUrls,
      method: 'pattern',
      primaryImageUrl: patternResult.orderedUrls[0] || imageUrls[0],
      confidence: patternResult.topScore,
      reasoning: `AI analysis failed, falling back to pattern-based order`
    };
  }
}

export function extractFirstImageUrl(input: string | string[] | null | undefined): string | null {
  if (!input) return null;
  
  if (Array.isArray(input)) {
    if (input.length === 0) return null;
    return extractFirstImageUrl(input[0]);
  }
  
  if (typeof input !== 'string') return null;
  
  let str = input.trim();
  
  if (str.startsWith('[') && str.includes('"http')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return extractFirstImageUrl(parsed[0]);
      }
    } catch (e) {
    }
  }
  
  if (str.startsWith('{') && str.endsWith('}')) {
    str = str.slice(1, -1);
  }
  
  if (str.includes('|')) {
    const firstUrl = str.split('|')[0].trim();
    if (firstUrl.startsWith('http') && firstUrl.length < 500) {
      return firstUrl;
    }
  }
  
  if (str.includes(',http')) {
    const firstUrl = str.split(',')[0].trim();
    if (firstUrl.startsWith('http') && firstUrl.length < 500) {
      return firstUrl;
    }
  }
  
  const urlMatch = str.match(/https?:\/\/[^\s|,\]"]+?\.(jpg|jpeg|png|gif|webp)(\?[^\s|,\]"]*)?/i);
  if (urlMatch && urlMatch[0].length < 500) {
    return urlMatch[0];
  }
  
  if (str.startsWith('http') && str.length < 500 && !str.includes('|')) {
    return str;
  }
  
  return null;
}

export function parseAllImageUrls(input: string | string[] | null | undefined): string[] {
  if (!input) return [];
  
  if (Array.isArray(input)) {
    return input.flatMap(item => parseAllImageUrls(item)).filter(Boolean);
  }
  
  if (typeof input !== 'string') return [];
  
  let str = input.trim();
  
  if (str.startsWith('[') && str.includes('"http')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parsed.filter(u => typeof u === 'string' && u.startsWith('http'));
      }
    } catch (e) {
    }
  }
  
  if (str.startsWith('{') && str.endsWith('}')) {
    str = str.slice(1, -1);
  }
  
  if (str.includes('|')) {
    return str.split('|')
      .map(u => u.trim())
      .filter(u => u.startsWith('http') && u.length < 500);
  }
  
  if (str.includes(',http')) {
    return str.split(',')
      .map(u => u.trim())
      .filter(u => u.startsWith('http') && u.length < 500);
  }
  
  if (str.startsWith('http') && str.length < 500) {
    return [str];
  }
  
  return [];
}

export async function selectBestPrimaryImage(
  imageUrls: string[],
  options: { useAI?: boolean; vertical?: string } = {}
): Promise<string | null> {
  const result = await orderImagesForDisplay(imageUrls, options);
  return result.primaryImageUrl;
}

// In-memory cache for sorted image orders (vehicleId -> sortedImageUrls)
const imageSortCache = new Map<string, { urls: string[]; timestamp: number }>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Sort vehicle images to prioritize front exterior shots.
 * Uses pattern matching first, then AI analysis if needed.
 * Results are cached per vehicle ID for performance.
 * 
 * Works across all verticals: rv, boat, cycle, atv, auto, snowmobile
 */
export async function sortVehicleImages(
  vehicleId: string,
  imageUrls: string[] | null | undefined,
  options: { 
    vertical?: string; 
    useAI?: boolean;
    forceRefresh?: boolean;
  } = {}
): Promise<string[]> {
  const { vertical = 'rv', useAI = false, forceRefresh = false } = options;
  
  // Parse image URLs if needed
  const parsedUrls = parseAllImageUrls(imageUrls);
  
  if (!parsedUrls || parsedUrls.length === 0) {
    return [];
  }
  
  if (parsedUrls.length === 1) {
    return parsedUrls;
  }
  
  // Check cache first
  const cacheKey = `${vehicleId}-${vertical}`;
  if (!forceRefresh) {
    const cached = imageSortCache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
      return cached.urls;
    }
  }
  
  // Use pattern-based sorting (fast, no API calls)
  const patternResult = orderByUrlPatterns(parsedUrls);
  
  // For most cases, pattern matching is sufficient
  // Only use AI if explicitly requested and pattern confidence is low
  let sortedUrls = patternResult.orderedUrls;
  
  if (useAI && !patternResult.hasConfidentMatch && parsedUrls.length <= 10) {
    try {
      const aiResult = await orderImagesForDisplay(parsedUrls, { 
        useAI: true, 
        vertical,
        maxAIAnalysis: 5 
      });
      if (aiResult.method === 'ai' && aiResult.confidence >= 50) {
        sortedUrls = aiResult.orderedUrls;
      }
    } catch (error) {
      console.error(`[IMAGE-SORT] AI analysis failed for vehicle ${vehicleId}:`, error);
      // Fall back to pattern-based result
    }
  }
  
  // Cache the result
  imageSortCache.set(cacheKey, { 
    urls: sortedUrls, 
    timestamp: Date.now() 
  });
  
  // Cleanup old cache entries periodically
  if (imageSortCache.size > 10000) {
    const now = Date.now();
    const entries = Array.from(imageSortCache.entries());
    for (const [key, value] of entries) {
      if (now - value.timestamp > CACHE_TTL) {
        imageSortCache.delete(key);
      }
    }
  }
  
  return sortedUrls;
}

/**
 * Check if we have cached AI analysis for these image URLs
 */
async function getCachedAnalysis(imageUrls: string[]): Promise<Map<string, { score: number; angle: string; isExteriorShot: boolean }>> {
  const cache = new Map<string, { score: number; angle: string; isExteriorShot: boolean }>();
  
  try {
    const cached = await db.select()
      .from(imageAnalysisCache)
      .where(inArray(imageAnalysisCache.imageUrl, imageUrls));
    
    for (const entry of cached) {
      cache.set(entry.imageUrl, {
        score: entry.score,
        angle: entry.angle,
        isExteriorShot: entry.isExteriorShot
      });
    }
  } catch (error) {
    console.error('[IMAGE-CACHE] Failed to fetch cached analysis:', error);
  }
  
  return cache;
}

/**
 * Save AI analysis result to database cache
 */
async function saveAnalysisToCache(imageUrl: string, analysis: {
  score: number;
  isExteriorShot: boolean;
  angle: string;
  wheelsVisible: boolean;
  wheelsClearlyVisible: boolean;
  hasBottomShadow: boolean;
  hasHeavyTextOverlay: boolean;
  isBlurry: boolean;
  aspectRatio: string;
  hasGoodAspectRatio: boolean;
  reasoning: string;
}): Promise<void> {
  try {
    await db.insert(imageAnalysisCache)
      .values({
        imageUrl,
        score: analysis.score,
        isExteriorShot: analysis.isExteriorShot,
        angle: analysis.angle,
        wheelsVisible: analysis.wheelsVisible,
        wheelsClearlyVisible: analysis.wheelsClearlyVisible,
        hasBottomShadow: analysis.hasBottomShadow,
        hasHeavyTextOverlay: analysis.hasHeavyTextOverlay,
        isBlurry: analysis.isBlurry,
        aspectRatio: analysis.aspectRatio,
        hasGoodAspectRatio: analysis.hasGoodAspectRatio,
        reasoning: analysis.reasoning,
      })
      .onConflictDoUpdate({
        target: imageAnalysisCache.imageUrl,
        set: {
          score: analysis.score,
          isExteriorShot: analysis.isExteriorShot,
          angle: analysis.angle,
          wheelsVisible: analysis.wheelsVisible,
          wheelsClearlyVisible: analysis.wheelsClearlyVisible,
          hasBottomShadow: analysis.hasBottomShadow,
          hasHeavyTextOverlay: analysis.hasHeavyTextOverlay,
          isBlurry: analysis.isBlurry,
          aspectRatio: analysis.aspectRatio,
          hasGoodAspectRatio: analysis.hasGoodAspectRatio,
          reasoning: analysis.reasoning,
        }
      });
  } catch (error) {
    console.error('[IMAGE-CACHE] Failed to save analysis:', error);
  }
}

/**
 * Check if pattern matching result looks like a good front exterior
 */
function isLikelyFrontExterior(url: string, score: number): boolean {
  const lowerUrl = url.toLowerCase();
  
  // High confidence indicators
  if (score >= 70) return true;
  
  // Front exterior keywords in URL
  const frontKeywords = ['front', 'exterior', 'main', 'hero', 'primary', 'cover'];
  for (const keyword of frontKeywords) {
    if (lowerUrl.includes(keyword)) return true;
  }
  
  // Negative indicators - definitely not front exterior
  const badKeywords = ['interior', 'inside', 'floorplan', 'floor_plan', 'rear', 'back', 'kitchen', 'bathroom', 'bedroom'];
  for (const keyword of badKeywords) {
    if (lowerUrl.includes(keyword)) return false;
  }
  
  // If score is decent and no negative keywords, consider it acceptable
  return score >= 55;
}

/**
 * Synchronous version using pattern matching only (no AI).
 * Fast and suitable for bulk operations like search results.
 */
export function sortVehicleImagesSync(
  imageUrls: string[] | null | undefined
): string[] {
  const parsedUrls = parseAllImageUrls(imageUrls);
  
  if (!parsedUrls || parsedUrls.length <= 1) {
    return parsedUrls;
  }
  
  const patternResult = orderByUrlPatterns(parsedUrls);
  return patternResult.orderedUrls;
}

/**
 * Async version that uses cached AI analysis as failsafe.
 * If pattern matching result doesn't look like front exterior,
 * checks database cache for AI analysis and uses that instead.
 */
export async function sortVehicleImagesWithAIFailsafe(
  imageUrls: string[] | null | undefined
): Promise<string[]> {
  const parsedUrls = parseAllImageUrls(imageUrls);
  
  if (!parsedUrls || parsedUrls.length <= 1) {
    return parsedUrls;
  }
  
  // Step 1: Pattern matching (fast)
  const patternResult = orderByUrlPatterns(parsedUrls);
  const topUrl = patternResult.orderedUrls[0];
  const topScore = patternResult.topScore;
  
  // Step 2: Check if pattern result looks good
  if (isLikelyFrontExterior(topUrl, topScore)) {
    return patternResult.orderedUrls;
  }
  
  // Step 3: Pattern result uncertain - check AI cache
  const cachedAnalysis = await getCachedAnalysis(parsedUrls);
  
  if (cachedAnalysis.size > 0) {
    // Sort by cached AI scores
    const sortedByAI = [...parsedUrls].sort((a, b) => {
      const aCache = cachedAnalysis.get(a);
      const bCache = cachedAnalysis.get(b);
      
      // Prioritize front/front-three-quarter exterior shots (case-insensitive)
      const aAngle = aCache?.angle?.toLowerCase() || '';
      const bAngle = bCache?.angle?.toLowerCase() || '';
      const isFrontExteriorA = aCache?.isExteriorShot && (aAngle === 'front' || aAngle === 'three-quarter' || aAngle === 'front-three-quarter' || aAngle.includes('front'));
      const isFrontExteriorB = bCache?.isExteriorShot && (bAngle === 'front' || bAngle === 'three-quarter' || bAngle === 'front-three-quarter' || bAngle.includes('front'));
      
      const aScore = aCache ? (isFrontExteriorA ? aCache.score + 50 : aCache.score) : 0;
      const bScore = bCache ? (isFrontExteriorB ? bCache.score + 50 : bCache.score) : 0;
      
      return bScore - aScore;
    });
    
    // If best AI-scored image is good, use it (lower threshold since we have good angle detection)
    const bestUrl = sortedByAI[0];
    const bestCache = cachedAnalysis.get(bestUrl);
    const bestAngle = bestCache?.angle?.toLowerCase() || '';
    const isBestFrontExterior = bestCache?.isExteriorShot && (bestAngle === 'front' || bestAngle === 'three-quarter' || bestAngle === 'front-three-quarter' || bestAngle.includes('front'));
    if (bestCache && isBestFrontExterior && bestCache.score >= 10) {
      return sortedByAI;
    }
  }
  
  // No good AI cache - fall back to pattern result
  // Queue for background AI analysis (don't block)
  queueForAIAnalysis(parsedUrls.slice(0, 5));
  
  return patternResult.orderedUrls;
}

// Queue for background AI analysis
const analysisQueue: string[][] = [];
let isProcessingQueue = false;

function queueForAIAnalysis(imageUrls: string[]): void {
  analysisQueue.push(imageUrls);
  processAnalysisQueue(); // Non-blocking
}

async function processAnalysisQueue(): Promise<void> {
  if (isProcessingQueue || analysisQueue.length === 0) return;
  
  isProcessingQueue = true;
  
  try {
    while (analysisQueue.length > 0) {
      const urls = analysisQueue.shift();
      if (!urls) continue;
      
      // Check which URLs need analysis
      const cached = await getCachedAnalysis(urls);
      const uncachedUrls = urls.filter(url => !cached.has(url));
      
      if (uncachedUrls.length === 0) continue;
      
      console.log(`[IMAGE-AI] Analyzing ${uncachedUrls.length} uncached images...`);
      
      for (const url of uncachedUrls) {
        try {
          const analysis = await analyzeImageQuality(url);
          await saveAnalysisToCache(url, analysis);
          
          // Rate limit
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
          console.error(`[IMAGE-AI] Failed to analyze ${url}:`, error);
        }
      }
    }
  } finally {
    isProcessingQueue = false;
  }
}

/**
 * Process a batch of vehicles and sort their images.
 * Uses synchronous pattern matching for performance.
 * 
 * @param vehicles - Array of vehicle objects with imageUrls property
 * @returns Same vehicles with imageUrls sorted
 */
export function sortVehicleImagesBatch<T extends { id: string; imageUrls?: string[] | null }>(
  vehicles: T[]
): T[] {
  return vehicles.map(vehicle => ({
    ...vehicle,
    imageUrls: sortVehicleImagesSync(vehicle.imageUrls)
  }));
}

/**
 * Process a batch of vehicles and sort their images using AI cache.
 * Pre-fetches all AI cache entries in ONE query for efficiency.
 * Falls back to pattern matching where no cache exists.
 * 
 * @param vehicles - Array of vehicle objects with imageUrls property
 * @returns Same vehicles with imageUrls sorted (using AI scores when available)
 */
export async function sortVehicleImagesBatchWithCache<T extends { imageUrls?: string[] | null }>(
  vehicles: T[]
): Promise<T[]> {
  if (vehicles.length === 0) return vehicles;
  
  // Collect ALL unique image URLs from all vehicles (first 5 per vehicle)
  const allImageUrls: string[] = [];
  for (const vehicle of vehicles) {
    if (vehicle.imageUrls && Array.isArray(vehicle.imageUrls)) {
      const parsed = parseAllImageUrls(vehicle.imageUrls);
      allImageUrls.push(...parsed.slice(0, 5));
    }
  }
  
  if (allImageUrls.length === 0) return vehicles;
  
  // Pre-fetch ALL cached analysis in ONE query
  const cachedAnalysis = await getCachedAnalysisBatch(allImageUrls);
  
  // Sort each vehicle's images using cached data
  return vehicles.map(vehicle => {
    const parsedUrls = parseAllImageUrls(vehicle.imageUrls);
    if (!parsedUrls || parsedUrls.length <= 1) {
      return { ...vehicle, imageUrls: parsedUrls };
    }
    
    // Sort using cached AI scores + pattern fallback
    const sortedUrls = sortWithCacheAndFallback(parsedUrls, cachedAnalysis);
    return { ...vehicle, imageUrls: sortedUrls };
  });
}

/**
 * Batch fetch cached analysis for multiple URLs
 */
async function getCachedAnalysisBatch(imageUrls: string[]): Promise<Map<string, { score: number; angle: string; isExteriorShot: boolean }>> {
  const cache = new Map<string, { score: number; angle: string; isExteriorShot: boolean }>();
  
  if (imageUrls.length === 0) return cache;
  
  // Deduplicate URLs
  const uniqueUrls = Array.from(new Set(imageUrls));
  
  try {
    // Fetch in chunks to avoid query size limits
    const chunkSize = 500;
    for (let i = 0; i < uniqueUrls.length; i += chunkSize) {
      const chunk = uniqueUrls.slice(i, i + chunkSize);
      const cached = await db.select()
        .from(imageAnalysisCache)
        .where(inArray(imageAnalysisCache.imageUrl, chunk));
      
      for (const entry of cached) {
        cache.set(entry.imageUrl, {
          score: entry.score,
          angle: entry.angle,
          isExteriorShot: entry.isExteriorShot
        });
      }
    }
  } catch (error) {
    console.error('[IMAGE-CACHE] Batch fetch failed:', error);
  }
  
  return cache;
}

/**
 * Sort URLs using cached AI analysis with pattern matching fallback
 */
function sortWithCacheAndFallback(
  imageUrls: string[],
  cachedAnalysis: Map<string, { score: number; angle: string; isExteriorShot: boolean }>
): string[] {
  // Calculate combined scores for each URL
  const scored = imageUrls.map(url => {
    const cached = cachedAnalysis.get(url);
    
    if (cached) {
      // Use AI cache score with bonuses for front exterior
      const angle = cached.angle?.toLowerCase() || '';
      const isFrontExterior = cached.isExteriorShot && 
        (angle === 'front' || angle === 'front three-quarter' || angle === 'front-three-quarter' || angle.includes('front'));
      
      // AI score + 100 bonus for front exterior shots
      const finalScore = cached.score + (isFrontExterior ? 100 : 0) + (cached.isExteriorShot ? 30 : 0);
      return { url, score: finalScore, source: 'ai' as const };
    }
    
    // Fall back to pattern matching
    const patternScore = scoreUrlByPattern(url);
    return { url, score: patternScore.score, source: 'pattern' as const };
  });
  
  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);
  
  return scored.map(s => s.url);
}

/**
 * Get cache statistics for monitoring
 */
export function getImageSortCacheStats() {
  return {
    size: imageSortCache.size,
    ttlHours: CACHE_TTL / (60 * 60 * 1000)
  };
}
