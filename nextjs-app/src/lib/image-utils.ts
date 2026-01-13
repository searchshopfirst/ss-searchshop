/**
 * Image Utility Functions for Vehicle Cards
 * 
 * Prioritizes front exterior shots for consistent vehicle card display.
 * Analyzes URL patterns common in dealer inventory systems.
 */

// Patterns that indicate a front exterior shot (highest priority)
const FRONT_EXTERIOR_PATTERNS = [
  // Explicit front indicators
  /front/i,
  /exterior.*front/i,
  /front.*exterior/i,
  /ext.*front/i,
  /^f\d/i,  // f1, f2, etc (common dealer pattern)
  
  // Main/primary image indicators
  /main/i,
  /primary/i,
  /hero/i,
  /cover/i,
  /featured/i,
  /default/i,
  /^1\./,  // 1.jpg, 1.png (first image)
  /[_-]1[_.-]/,  // image_1.jpg, image-1.jpg
  /^01[_.-]/,  // 01.jpg, 01_image.jpg
  /_01[_.-]/,  // vehicle_01.jpg
  
  // Exterior indicators (general)
  /exterior/i,
  /ext[_-]/i,
  /outside/i,
  
  // 3/4 angle shots (common marketing angle)
  /three.*quarter/i,
  /3.*4.*angle/i,
  /34angle/i,
];

// Patterns that indicate floorplan/technical drawings (lowest priority - should be at end)
const FLOORPLAN_TECH_PATTERNS = [
  /floorplan/i,
  /floor[_-]?plan/i,
  /tech[_-]?drawing/i,
  /unit_tech_drawing/i,
  /technical/i,
  /layout/i,
  /blueprint/i,
  /diagram/i,
  /schematic/i,
  /spec[_-]?sheet/i,
  /dimension/i,
  /specs/i,
  /plan\.png/i,
  /plan\.jpg/i,
];

// Patterns that indicate interior/detail shots (lower priority)
const INTERIOR_DETAIL_PATTERNS = [
  /interior/i,
  /inside/i,
  /int[_-]/i,
  /cabin/i,
  /cockpit/i,
  /dashboard/i,
  /dash/i,
  /seat/i,
  /bed/i,
  /kitchen/i,
  /bath/i,
  /shower/i,
  /bedroom/i,
  /living/i,
  /dinette/i,
  /storage/i,
  /engine/i,
  /motor/i,
  /wheel/i,
  /tire/i,
  /detail/i,
  /close.*up/i,
  /closeup/i,
];

// Patterns that indicate rear/side shots (medium priority)
const REAR_SIDE_PATTERNS = [
  /rear/i,
  /back/i,
  /side/i,
  /left/i,
  /right/i,
  /driver/i,
  /passenger/i,
];

// Patterns that indicate poor quality or generic images (should be filtered out)
const PLACEHOLDER_PATTERNS = [
  /coming.*soon/i,
  /coming_soon/i,
  /no.*image/i,
  /no_image/i,
  /noimage/i,
  /notfound/i,
  /not[_-]?found/i,
  /image[_-]?not[_-]?found/i,
  /placeholder/i,
  // Match "stock photo" or "stock_photo" but NOT "stockphoto" in watermark paths like "wm_stockphoto-"
  /stock[_\s]+photo/i,
  /generic/i,
  /default.*image/i,
  /unavailable/i,
  /missing/i,
  /via\.placeholder\.com/i,
  /placehold\.it/i,
  /picsum\.photos/i,
  /dummyimage/i,
  /fakeimg/i,
  /lorempixel/i,
  /placekitten/i,
  /unsplash\.it.*random/i,
  // ImageKit-hosted vehicle type icons (should never appear in galleries)
  /\/(rv|boat|cycle|atv|auto|snowmobile)-types\//i,
  /-white\.png$/i,
  // Dealer photo editing tool UI elements (Spyne AI, etc.)
  /spyneai\.com.*icons/i,
  /spyne.*static.*icons/i,
  /multicons/i,
  /handleleft/i,
  /handleright/i,
  /console\/icons/i,
  /cloudfront\.net.*icons/i,
  // UI elements that aren't vehicle images
  /\.svg$/i,
  /\.gif$/i,
];

/**
 * Check if an image URL is a placeholder or invalid image.
 * @param url - Image URL to check
 * @returns true if the image is a placeholder/invalid
 */
export function isPlaceholderImage(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string' || url.trim() === '') return true;
  
  const trimmedUrl = url.trim();
  const urlLower = trimmedUrl.toLowerCase();
  
  // Filter out non-image file extensions (PDFs, docs, etc.)
  const nonImageExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv'];
  for (const ext of nonImageExtensions) {
    if (urlLower.endsWith(ext)) {
      return true;
    }
  }
  
  for (const pattern of PLACEHOLDER_PATTERNS) {
    if (pattern.test(urlLower)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Filter out placeholder and invalid images from an array.
 * Returns only valid, real images with trimmed URLs.
 * 
 * @param imageUrls - Array of image URLs
 * @returns Filtered array with only valid images (trimmed)
 */
export function filterValidImages(imageUrls: string[] | undefined | null): string[] {
  if (!imageUrls || !Array.isArray(imageUrls)) return [];
  
  return imageUrls
    .map(url => typeof url === 'string' ? url.trim() : url)
    .filter(url => !isPlaceholderImage(url));
}

// Kept for backward compatibility in scoring
const LOW_PRIORITY_PATTERNS = PLACEHOLDER_PATTERNS;

/**
 * Calculate a priority score for an image URL.
 * Higher scores = shown first (front exterior shots)
 * Lower scores = shown later (interior/detail shots)
 * 
 * Score ranges:
 * 100-150: Front exterior shots (best for cards)
 * 50-99: General exterior shots
 * 25-49: Rear/side exterior shots
 * 0-24: Interior/detail shots
 * -50 to -1: Generic/placeholder images
 * -100 to -51: Floorplans/tech drawings (should be at end)
 */
function getImagePriorityScore(url: string): number {
  if (!url) return -100;
  
  // Extract just the filename/path portion for analysis
  const urlLower = url.toLowerCase();
  const filename = url.split('/').pop()?.toLowerCase() || urlLower;
  
  // Check for floorplan/tech drawing patterns first (lowest priority - should be at end)
  for (const pattern of FLOORPLAN_TECH_PATTERNS) {
    if (pattern.test(filename) || pattern.test(urlLower)) {
      return -80; // Push floorplans/tech drawings to the very end
    }
  }
  
  // Check for placeholder patterns (should be filtered out entirely)
  for (const pattern of LOW_PRIORITY_PATTERNS) {
    if (pattern.test(filename) || pattern.test(urlLower)) {
      return -50;
    }
  }
  
  // Check for front exterior patterns (highest priority)
  for (let i = 0; i < FRONT_EXTERIOR_PATTERNS.length; i++) {
    const pattern = FRONT_EXTERIOR_PATTERNS[i];
    if (pattern.test(filename) || pattern.test(urlLower)) {
      // Earlier patterns in the list = higher priority
      return 150 - i;
    }
  }
  
  // Check for interior/detail patterns (low priority)
  for (const pattern of INTERIOR_DETAIL_PATTERNS) {
    if (pattern.test(filename) || pattern.test(urlLower)) {
      return 10;
    }
  }
  
  // Check for rear/side patterns (medium priority)
  for (const pattern of REAR_SIDE_PATTERNS) {
    if (pattern.test(filename) || pattern.test(urlLower)) {
      return 40;
    }
  }
  
  // Check for numeric indicators in filename that suggest image order
  // Many systems use sequential numbering where 1 = main image
  const numberMatch = filename.match(/[_-]?(\d+)[_.-]/);
  if (numberMatch) {
    const num = parseInt(numberMatch[1], 10);
    if (num === 1 || num === 0) return 120; // First image is often front
    if (num <= 3) return 80; // Early images are often exterior
    if (num <= 5) return 60;
    return 30; // Later numbered images are often interior/detail
  }
  
  // Check for "unit_photo" pattern (common in dealer feeds - exterior photos)
  if (/unit_photo/i.test(urlLower)) {
    return 70; // Regular photos are likely exterior shots
  }
  
  // Default score for unmatched images
  return 50;
}

/**
 * Sort image URLs to prioritize front exterior shots.
 * Filters out placeholder images first, then returns sorted array.
 * 
 * The original first image gets a position bonus since dealers often
 * intentionally choose it as the hero image - unless it's a floorplan.
 * 
 * @param imageUrls - Array of image URLs to sort
 * @returns Sorted array with front exterior shots first (placeholders removed)
 */
export function sortImagesByPriority(imageUrls: string[]): string[] {
  if (!imageUrls || imageUrls.length === 0) {
    return [];
  }
  
  // Filter out placeholder images first
  const validUrls = imageUrls.filter(url => !isPlaceholderImage(url));
  
  if (validUrls.length <= 1) {
    return validUrls;
  }
  
  // Create array of [url, score, originalIndex] pairs
  const scored = validUrls.map((url, index) => {
    let score = getImagePriorityScore(url);
    
    // Give the original first image a position bonus (+20)
    // This preserves dealer's intentional hero image choice
    // But only if it's not a floorplan (score > 0)
    if (index === 0 && score > 0) {
      score += 20;
    }
    
    return { url, score, originalIndex: index };
  });
  
  // Sort by score descending (highest priority first)
  // For equal scores, preserve original order
  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.originalIndex - b.originalIndex;
  });
  
  return scored.map(item => item.url);
}

/**
 * Get the best front exterior image from an array of URLs.
 * Filters out placeholder images first, then returns the first image after sorting by priority.
 * 
 * @param imageUrls - Array of image URLs
 * @param fallback - Fallback URL if no valid images
 * @returns Best front exterior image URL
 */
export function getBestFrontExteriorImage(
  imageUrls: string[] | undefined | null,
  fallback: string = ''
): string {
  if (!imageUrls || imageUrls.length === 0) {
    return fallback;
  }
  
  // Filter out placeholder images first
  const validImages = filterValidImages(imageUrls);
  if (validImages.length === 0) {
    return fallback;
  }
  
  const sorted = sortImagesByPriority(validImages);
  return sorted[0] || fallback;
}

/**
 * Check if a filename is non-descriptive (random ID, hash, UUID, etc.)
 * These files should use AI analysis for sorting since pattern matching won't work.
 */
export function hasNonDescriptiveFilename(url: string): boolean {
  if (!url) return true;
  
  const filename = url.split('/').pop()?.split('?')[0]?.toLowerCase() || '';
  const nameWithoutExt = filename.replace(/\.(jpg|jpeg|png|gif|webp|avif)$/i, '');
  
  // UUID pattern
  if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(nameWithoutExt)) {
    return true;
  }
  
  // Long hex/alphanumeric hash (>16 chars with no meaningful words)
  if (/^[a-z0-9]{16,}$/i.test(nameWithoutExt) && !/front|rear|side|ext|int/i.test(nameWithoutExt)) {
    return true;
  }
  
  // Very short or numeric-only filenames
  if (nameWithoutExt.length < 3 || /^\d+$/.test(nameWithoutExt)) {
    return true;
  }
  
  return false;
}

/**
 * Check if any images in the array have non-descriptive filenames
 * that would benefit from AI analysis.
 */
export function shouldUseAIAnalysis(imageUrls: string[]): boolean {
  if (!imageUrls || imageUrls.length <= 1) return false;
  
  // If any of the first 5 images have non-descriptive filenames, suggest AI
  const checkCount = Math.min(imageUrls.length, 5);
  let nonDescriptiveCount = 0;
  
  for (let i = 0; i < checkCount; i++) {
    if (hasNonDescriptiveFilename(imageUrls[i])) {
      nonDescriptiveCount++;
    }
  }
  
  // If more than half have non-descriptive names, use AI
  return nonDescriptiveCount > checkCount / 2;
}
