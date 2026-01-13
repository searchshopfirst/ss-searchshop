import { GoogleGenAI, Modality } from "@google/genai";
import { AD_SIZES, type AdGeneration } from "@shared/schema";
import { analyzeWebsite, createLogoDataUrl } from "./website-analyzer";
import sharp from "sharp";
import path from "path";
import fs from "fs";

// Words that should NOT be capitalized in title case (unless first word)
const LOWERCASE_WORDS = new Set([
  'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'yet', 'so',
  'at', 'by', 'in', 'of', 'on', 'to', 'up', 'as', 'is', 'it',
  'with', 'from', 'into', 'over', 'after', 'under', 'between'
]);

// Words that should always be UPPERCASE (acronyms)
const UPPERCASE_WORDS = new Set([
  'rv', 'atv', 'utv', 'suv', 'usa', 'uk', 'us', 'tv', 'diy', 'faq',
  'cta', 'seo', 'api', 'url', 'id', 'vip', 'led', 'gps', 'mpg', 'hp'
]);

// Convert headline to title case (capitalize first letter of each word, except small words)
// Preserves acronyms like RV, ATV, SUV in uppercase
function toTitleCase(text: string): string {
  return text
    .split(' ')
    .map((word, index) => {
      const lowerWord = word.toLowerCase();
      
      // Check if it's an acronym that should be uppercase
      if (UPPERCASE_WORDS.has(lowerWord)) {
        return word.toUpperCase();
      }
      
      // Don't capitalize small words (unless first word)
      if (index !== 0 && LOWERCASE_WORDS.has(lowerWord)) {
        return lowerWord;
      }
      
      // Capitalize first letter, lowercase the rest
      return lowerWord.charAt(0).toUpperCase() + lowerWord.slice(1);
    })
    .join(' ');
}

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY || "",
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL || "",
  },
});

interface GeneratedImage {
  size: string;
  width: number;
  height: number;
  dataUrl: string;
  name: string;
}

interface BrandAssets {
  logoBase64: string | null;
  dominantColors: string[];
  siteName: string | null;
}

interface AdGenerationInput {
  campaignName: string;
  productName: string;
  referenceWebsite?: string;
  logoUrl?: string; // Direct logo URL fallback when website scraping fails
  logoBase64?: string; // Base64-encoded logo from file upload (highest priority)
  backgroundImageBase64?: string; // Custom background image from file upload
  headline: string;
  tagline?: string;
  callToAction: string;
  brandColors?: string[];
  targetVertical?: string;
  useStockImages?: boolean; // Use real stock photos instead of AI-generated backgrounds
  stockImageUrl?: string; // Custom background image URL
  style?: string;
  extractedBrandAssets?: BrandAssets;
}

// Stock image search terms for each vertical
const VERTICAL_STOCK_TERMS: Record<string, string[]> = {
  rv: ['rv motorhome nature', 'camper mountain sunset', 'rv camping forest lake', 'travel trailer scenic'],
  boat: ['boat lake sunset', 'yacht marina', 'fishing boat ocean', 'pontoon boat water'],
  cycle: ['motorcycle highway', 'cruiser motorcycle scenic', 'motorbike open road', 'harley davidson sunset'],
  atv: ['atv off road adventure', 'side by side utv trail', 'quad bike outdoor', 'atv mountain'],
  auto: ['car dealership', 'suv mountain road', 'truck scenic drive', 'luxury car showroom'],
  snowmobile: ['snowmobile winter', 'snow machine trail', 'snowmobile mountain', 'winter sports snow'],
};

// Fetch a stock image based on vertical - returns base64 encoded image
async function fetchStockImage(vertical?: string, customUrl?: string): Promise<string | null> {
  try {
    // If custom URL provided, fetch that image
    if (customUrl) {
      console.log(`[Stock Image] Fetching custom image: ${customUrl}`);
      const response = await fetch(customUrl);
      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());
        return buffer.toString('base64');
      }
    }
    
    // Check for stock images in attached_assets directory
    const stockImagesDir = path.join(process.cwd(), 'attached_assets', 'stock_images');
    if (fs.existsSync(stockImagesDir)) {
      const files = fs.readdirSync(stockImagesDir);
      const verticalTerm = vertical?.toLowerCase() || 'rv';
      
      // Find matching images for this vertical
      const matchingFiles = files.filter(f => {
        const lower = f.toLowerCase();
        return lower.includes(verticalTerm) || 
               lower.includes('outdoor') || 
               lower.includes('nature') ||
               lower.includes('scenic');
      });
      
      if (matchingFiles.length > 0) {
        // Pick a random matching image
        const randomFile = matchingFiles[Math.floor(Math.random() * matchingFiles.length)];
        const imagePath = path.join(stockImagesDir, randomFile);
        console.log(`[Stock Image] Using local stock image: ${randomFile}`);
        const buffer = fs.readFileSync(imagePath);
        return buffer.toString('base64');
      }
      
      // Fall back to any image in the directory
      const imageFiles = files.filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f));
      if (imageFiles.length > 0) {
        const randomFile = imageFiles[Math.floor(Math.random() * imageFiles.length)];
        const imagePath = path.join(stockImagesDir, randomFile);
        console.log(`[Stock Image] Using fallback stock image: ${randomFile}`);
        const buffer = fs.readFileSync(imagePath);
        return buffer.toString('base64');
      }
    }
    
    console.log(`[Stock Image] No stock images found in ${stockImagesDir}`);
    return null;
  } catch (error) {
    console.error('[Stock Image] Error fetching stock image:', error);
    return null;
  }
}

// Convert RGB to HSL for better color analysis
function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

// Extract dominant vibrant colors from an image buffer
// Prioritizes saturated brand colors over background colors like gray
async function extractDominantColors(buffer: Buffer): Promise<string[]> {
  try {
    // Get raw pixel data - use larger sample for accuracy
    const { data, info } = await sharp(buffer)
      .resize(150, 150, { fit: 'inside' })
      .removeAlpha() // Flatten to RGB
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    const colorBuckets: Map<string, { count: number; totalR: number; totalG: number; totalB: number; saturation: number }> = new Map();
    const pixelCount = info.width * info.height;
    
    console.log(`[Color Extraction] Processing ${pixelCount} pixels, channels: ${info.channels}`);
    
    // First pass: collect ALL colors (including grays for analysis)
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      
      // Get HSL values for better analysis
      const hsl = rgbToHsl(r, g, b);
      
      // Skip only extreme values (pure black/white)
      if (hsl.l < 5 || hsl.l > 98) continue;
      
      // Finer quantization (16 instead of 32) for better color accuracy
      const qr = Math.round(r / 16) * 16;
      const qg = Math.round(g / 16) * 16;
      const qb = Math.round(b / 16) * 16;
      const key = `${qr},${qg},${qb}`;
      
      const existing = colorBuckets.get(key);
      if (existing) {
        existing.count++;
        existing.totalR += r;
        existing.totalG += g;
        existing.totalB += b;
      } else {
        colorBuckets.set(key, { count: 1, totalR: r, totalG: g, totalB: b, saturation: hsl.s });
      }
    }
    
    console.log(`[Color Extraction] Found ${colorBuckets.size} unique color buckets`);
    
    // Convert to array and calculate average colors
    const colorList = Array.from(colorBuckets.entries()).map(([key, data]) => {
      const avgR = Math.round(data.totalR / data.count);
      const avgG = Math.round(data.totalG / data.count);
      const avgB = Math.round(data.totalB / data.count);
      const hsl = rgbToHsl(avgR, avgG, avgB);
      
      return {
        r: avgR,
        g: avgG, 
        b: avgB,
        count: data.count,
        saturation: hsl.s,
        lightness: hsl.l,
        hue: hsl.h
      };
    });
    
    // Separate vibrant colors from background/gray colors
    const vibrantColors = colorList.filter(c => c.saturation >= 25);
    const backgroundColors = colorList.filter(c => c.saturation < 25);
    
    console.log(`[Color Extraction] Vibrant colors: ${vibrantColors.length}, Background colors: ${backgroundColors.length}`);
    
    // Sort vibrant colors by saturation * sqrt(count) - prioritize saturation heavily
    vibrantColors.sort((a, b) => {
      // Score = saturation^2 * sqrt(count) - heavily prioritize vibrant colors
      const scoreA = (a.saturation * a.saturation) * Math.sqrt(a.count);
      const scoreB = (b.saturation * b.saturation) * Math.sqrt(b.count);
      return scoreB - scoreA;
    });
    
    // Log top 10 vibrant colors for debugging
    console.log(`[Color Extraction] Top VIBRANT colors (sorted by saturation^2 * sqrt(count)):`);
    vibrantColors.slice(0, 10).forEach((c, i) => {
      const hex = `#${c.r.toString(16).padStart(2, '0')}${c.g.toString(16).padStart(2, '0')}${c.b.toString(16).padStart(2, '0')}`;
      const score = (c.saturation * c.saturation) * Math.sqrt(c.count);
      console.log(`  ${i + 1}. ${hex} - count: ${c.count}, sat: ${c.saturation.toFixed(1)}%, hue: ${c.hue.toFixed(0)}°, score: ${score.toFixed(0)}`);
    });
    
    // Select colors prioritizing hue diversity
    const selectedColors: string[] = [];
    const usedHues: number[] = [];
    
    // First, get vibrant colors with diverse hues
    for (const color of vibrantColors) {
      if (selectedColors.length >= 5) break;
      
      // Skip if too similar to already selected colors (within 25° hue)
      const isDuplicate = usedHues.some(h => {
        const diff = Math.abs(h - color.hue);
        return diff < 25 || diff > 335; // Handle wrap-around
      });
      
      if (!isDuplicate || selectedColors.length === 0) {
        const hex = `#${color.r.toString(16).padStart(2, '0')}${color.g.toString(16).padStart(2, '0')}${color.b.toString(16).padStart(2, '0')}`;
        selectedColors.push(hex);
        usedHues.push(color.hue);
        console.log(`[Color Extraction] Selected: ${hex} (hue: ${color.hue.toFixed(0)}°, sat: ${color.saturation.toFixed(0)}%)`);
      }
    }
    
    // Only add a background color if we have fewer than 2 vibrant colors
    if (selectedColors.length < 2 && backgroundColors.length > 0) {
      // Sort backgrounds by count
      backgroundColors.sort((a, b) => b.count - a.count);
      const bg = backgroundColors[0];
      const hex = `#${bg.r.toString(16).padStart(2, '0')}${bg.g.toString(16).padStart(2, '0')}${bg.b.toString(16).padStart(2, '0')}`;
      selectedColors.push(hex);
      console.log(`[Color Extraction] Added background color: ${hex}`);
    }
    
    console.log(`[AI Ad Generator] Extracted ${selectedColors.length} dominant colors:`, selectedColors);
    return selectedColors;
  } catch (error) {
    console.error(`[AI Ad Generator] Color extraction error:`, error);
    return [];
  }
}

async function fetchLogoDirectly(logoUrl: string): Promise<{ base64: string; colors: string[] } | null> {
  try {
    const response = await fetch(logoUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/*,*/*',
      },
    });
    
    if (!response.ok) {
      console.log(`[AI Ad Generator] Failed to fetch logo: ${response.status}`);
      return null;
    }
    
    const buffer = Buffer.from(await response.arrayBuffer());
    
    // Check if it's an SVG
    const isSvg = logoUrl.toLowerCase().includes('.svg') || 
                  response.headers.get('content-type')?.includes('svg');
    
    let processedBuffer: Buffer;
    if (isSvg) {
      // Render SVG to PNG at 300 DPI for high quality
      processedBuffer = await sharp(buffer, { density: 300 })
        .resize(400, null, { fit: 'inside', withoutEnlargement: false })
        .png()
        .toBuffer();
    } else {
      processedBuffer = await sharp(buffer)
        .resize(400, null, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
    }
    
    // Extract dominant colors from the logo using improved algorithm
    const colors = await extractDominantColors(processedBuffer);
    
    return {
      base64: processedBuffer.toString('base64'),
      colors,
    };
  } catch (error) {
    console.error(`[AI Ad Generator] Error fetching logo directly:`, error);
    return null;
  }
}

function buildAdPrompt(
  input: AdGenerationInput, 
  size: { width: number; height: number; name: string },
  isFirstSize: boolean = true,
  designContext?: string
): string {
  const verticalContext = input.targetVertical 
    ? `This ad is for the ${input.targetVertical.toUpperCase()} marketplace (${getVerticalDescription(input.targetVertical)}).`
    : "";
  
  const styleContext = input.style 
    ? `Style: ${input.style}.`
    : "Style: modern and professional.";

  // Build color and logo context from extracted brand assets
  let colorContext: string;
  let logoContext: string;
  const brandAssets = input.extractedBrandAssets;
  
  if (brandAssets?.logoBase64) {
    // We have actual extracted brand assets - the real logo will be composited on top
    // Tell AI to leave space in top-left for the logo overlay
    logoContext = `LOGO SPACE (CRITICAL):
- DO NOT generate any logo or brand text in the top-left corner
- Leave a clean, uncluttered space in the top-left area (approximately 20% of width, 40% of height)
- The actual dealer logo will be placed there after generation
- This space should have a solid or semi-transparent background that provides good contrast`;

    const extractedColors = brandAssets.dominantColors.length > 0 
      ? brandAssets.dominantColors.join(", ")
      : null;
    
    colorContext = extractedColors
      ? `BRAND COLORS (EXTRACTED FROM DEALER WEBSITE - MANDATORY):
- Use these EXACT brand colors: ${extractedColors}
- The primary color (${brandAssets.dominantColors[0]}) should be the dominant color in the ad
- Apply these colors to the CTA button, accents, and overall design
- Ensure the ad feels cohesive with the dealer's brand identity`
      : (input.brandColors?.length 
          ? `Use these brand colors prominently: ${input.brandColors.join(", ")}.`
          : "Use professional, appealing colors suitable for vehicle advertising.");
  } else if (input.referenceWebsite) {
    // Fallback if logo extraction failed
    logoContext = `LOGO CREATION:
- Create a professional text-based logo for "${input.productName}"
- Place it prominently in the ad (typically top-left or top-center)`;

    colorContext = input.brandColors?.length 
      ? `Use these brand colors prominently: ${input.brandColors.join(", ")}.`
      : "Use professional, appealing colors suitable for vehicle advertising.";
  } else {
    logoContext = "";
    colorContext = input.brandColors?.length 
      ? `Use these brand colors prominently: ${input.brandColors.join(", ")}.`
      : "Use professional, appealing colors suitable for vehicle advertising.";
  }

  // Consistency instructions for multi-size campaigns
  const consistencyInstructions = isFirstSize 
    ? `DESIGN CONSISTENCY (CRITICAL):
This banner is part of a multi-size ad campaign. Establish a strong, memorable design that includes:
- A specific background image/scene that will be used across ALL sizes
- Consistent placement of the logo in the same relative position
- The same color treatment and visual style throughout
- Identical typography styling for headlines and CTAs
Remember the exact design choices made here as they must be replicated in other banner sizes.`
    : `DESIGN CONSISTENCY (CRITICAL):
This banner MUST use the EXACT SAME design as the other sizes in this campaign:
${designContext || ''}
- Use the IDENTICAL background image/scene
- Place the logo in the same relative position
- Apply the same color treatment and visual style
- Use identical typography styling
The only difference should be how elements are arranged to fit the ${size.width}x${size.height} dimensions.`;

  // Size-specific layout instructions - CRITICAL for cropping
  const aspectRatio = size.width / size.height;
  let sizeSpecificInstructions = "";
  
  // Calculate how much of the 1024x1024 image will be visible after cropping
  // For wide banners, only a narrow horizontal strip from the center is kept
  const verticalVisiblePercent = Math.min(100, Math.round((size.height / size.width) * 100));
  
  // STRUCTURED LAYOUT SYSTEM - Fixed zones for predictable output
  if (aspectRatio > 4) {
    // Very wide banners like 728x90 (8:1), 320x50 (6.4:1)
    sizeSpecificInstructions = `
=== LEADERBOARD/NARROW BANNER (${size.width}x${size.height}) ===
This is a HORIZONTAL STRIP banner. Image will be center-cropped to this narrow format.

FIXED 3-ZONE HORIZONTAL LAYOUT:
┌──────────────────────────────────────────────────────────────┐
│ ZONE 1: LOGO  │  ZONE 2: HEADLINE TEXT    │  ZONE 3: CTA    │
│ (LEFT 30%)    │  (CENTER 40%)             │  (RIGHT 30%)    │
│ KEEP EMPTY    │  SHORT TEXT ONLY          │  BUTTON HERE    │
└──────────────────────────────────────────────────────────────┘

ZONE RULES:
- ZONE 1 (0-30% from left): COMPLETELY EMPTY - solid background color only, NO text, NO graphics. This is where the logo will be placed.
- ZONE 2 (30-70% from left): Headline text starts AFTER the 30% mark. Use only 3 WORDS maximum. Single line, bold.
- ZONE 3 (70-100% from right): CTA button ("Shop Now" style)

CRITICAL FOR NARROW BANNERS:
- The headline must be VERY SHORT (3 words max like "Dream RV Today" or "Shop RVs Now")
- NO tagline - there is no room
- Text must NOT start until after 30% from the left edge
- Leave a visible GAP between where the logo will be and where text begins

BACKGROUND: Use a solid color or simple gradient using brand colors.
TEXT: Single line only. White or light text on dark background.
VERTICAL: Center all content vertically with padding above and below.`;
  } else if (aspectRatio > 2) {
    // Medium-wide banners like 320x100 (3.2:1)
    sizeSpecificInstructions = `
=== MEDIUM BANNER (${size.width}x${size.height}) ===
This is a WIDE RECTANGLE. Use a structured vertical layout.

FIXED 4-ZONE VERTICAL LAYOUT:
┌─────────────────────────────────────┐
│ ZONE 1: LOGO AREA (TOP 20%)         │
│ Leave this zone EMPTY - just bg     │
├─────────────────────────────────────┤
│ ZONE 2: HEADLINE + TAGLINE (45%)    │
│ Centered text, 1-2 lines max        │
├─────────────────────────────────────┤
│ ZONE 3: CTA BUTTON (20%)            │
│ Prominent button, centered          │
├─────────────────────────────────────┤
│ ZONE 4: BOTTOM PADDING (15%)        │
│ Empty space - no content here       │
└─────────────────────────────────────┘

ZONE RULES:
- ZONE 1 (top 20%): COMPLETELY EMPTY - will have logo composited here
- ZONE 2 (center 45%): Headline text (centered, readable font size)
- ZONE 3 (20%): CTA button, centered horizontally
- ZONE 4 (bottom 15%): EMPTY PADDING - no content touches the bottom edge

BACKGROUND: Scenic outdoor/vehicle image with semi-transparent overlay for text readability.
TEXT: Must have 15% margin from left and right edges. Use smaller font if text is long.
BOTTOM PADDING: Ensure visible empty space between the CTA button and the bottom edge.`;
  } else {
    // Square/tall banners like 300x250 (1.2:1)
    sizeSpecificInstructions = `
=== SQUARE/MPU BANNER (${size.width}x${size.height}) ===
This is a SQUARE format with clear separation between image and text.

FIXED LAYOUT - IMAGE ON TOP, TEXT ON BOTTOM:
┌─────────────────────────────────────┐
│ ZONE 1: SCENIC IMAGE (TOP 50%)      │
│ Vehicle prominently displayed here  │
│ Logo area: top-left corner empty    │
├─────────────────────────────────────┤
│ ZONE 2: TEXT OVERLAY SECTION (50%)  │
│ Semi-transparent dark/colored bar   │
│ Contains: Headline, Tagline, CTA    │
│ Bottom padding included             │
└─────────────────────────────────────┘

ZONE RULES:
- TOP 50%: Full scenic image with vehicle CLEARLY VISIBLE and not obscured
  - Vehicle should be positioned HIGH in the frame, fully visible above text
  - TOP-LEFT corner (100x50px): Keep empty for logo - no graphics/shapes
- BOTTOM 50%: Semi-transparent overlay bar for text content
  - Headline: Bold, centered
  - Tagline: Smaller, centered below headline  
  - CTA Button: Below tagline
  - Bottom padding: 10% empty space at very bottom

CRITICAL: The vehicle/RV must be ABOVE the text section, not hidden behind it.
Position the vehicle in the upper portion so it's fully visible.

BACKGROUND: High-quality vehicle/outdoor scene with vehicle in UPPER HALF.
TEXT SECTION: Use semi-transparent dark or brand-colored overlay so text is readable.`;
  }

  // TEMPLATE-BASED APPROACH: AI generates ONLY background imagery, no text
  return `Generate a BACKGROUND IMAGE ONLY for a digital advertisement banner.

DIMENSIONS: The image will be cropped to ${size.width}px wide by ${size.height}px tall (${size.name} format)

CRITICAL INSTRUCTIONS - BACKGROUND ONLY:
- Generate ONLY a scenic background image - NO TEXT whatsoever
- DO NOT include any text, headlines, buttons, logos, or call-to-action elements
- DO NOT include any overlays, banners, or text boxes
- The image should be a clean, high-quality photograph or illustration

${colorContext}

BACKGROUND REQUIREMENTS:
- ${verticalContext}
- High-quality scenic outdoor imagery (mountains, lakes, forests, roads, camping scenes)
- May include vehicles (RVs, boats, motorcycles, etc.) as part of the scene
- Professional photography style with good lighting
- Leave space for text overlays to be added later (especially in lower portions)
${sizeSpecificInstructions}

STYLE:
- Clean, uncluttered composition
- Good contrast areas for text readability when overlays are added
- Professional advertising photography aesthetic
- Warm, inviting outdoor/adventure feeling

Remember: Generate ONLY the background image. Text, buttons, and logos will be added programmatically afterward.`;
}

function getVerticalDescription(vertical: string): string {
  const descriptions: Record<string, string> = {
    rv: "recreational vehicles, motorhomes, travel trailers, and campers",
    boat: "boats, yachts, watercraft, and marine vessels",
    cycle: "motorcycles, bikes, and two-wheeled vehicles",
    atv: "ATVs, UTVs, side-by-sides, and off-road vehicles",
    auto: "cars, trucks, SUVs, and automobiles",
    snowmobile: "snowmobiles, sleds, and winter recreational vehicles",
  };
  return descriptions[vertical] || "vehicles";
}

export async function generateAdImages(input: AdGenerationInput): Promise<GeneratedImage[]> {
  const sizes = AD_SIZES.all;
  const generatedImages: GeneratedImage[] = [];
  let designContext = "";
  
  // PRIORITY 1: Use uploaded logo (base64 from file upload - most reliable)
  let brandAssets: BrandAssets | undefined;
  
  if (input.logoBase64) {
    console.log(`[AI Ad Generator] Using uploaded logo (base64)`);
    console.log(`[AI Ad Generator] Logo input length: ${input.logoBase64.length} chars, starts with: ${input.logoBase64.substring(0, 50)}...`);
    try {
      // Extract base64 data (remove data URL prefix if present)
      const base64Data = input.logoBase64.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      console.log(`[AI Ad Generator] Logo buffer size: ${buffer.length} bytes`);
      
      // Get original logo metadata
      const originalMeta = await sharp(buffer).metadata();
      console.log(`[AI Ad Generator] Original logo: ${originalMeta.width}x${originalMeta.height}, format: ${originalMeta.format}`);
      
      // Process and extract colors using improved algorithm
      const processedBuffer = await sharp(buffer)
        .resize(400, null, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
      
      // Get processed metadata
      const processedMeta = await sharp(processedBuffer).metadata();
      console.log(`[AI Ad Generator] Processed logo: ${processedMeta.width}x${processedMeta.height}`);
      
      // Use the improved dominant color extraction
      const colors = await extractDominantColors(processedBuffer);
      
      brandAssets = { 
        logoBase64: processedBuffer.toString('base64'), 
        dominantColors: colors,
        siteName: null 
      };
      console.log(`[AI Ad Generator] Uploaded logo processed! ${colors.length} colors extracted`);
    } catch (error) {
      console.error(`[AI Ad Generator] Failed to process uploaded logo:`, error);
    }
  }
  
  // PRIORITY 2: Use direct logo URL (if no uploaded logo)
  if (!brandAssets?.logoBase64 && input.logoUrl) {
    console.log(`[AI Ad Generator] Fetching logo from direct URL: ${input.logoUrl}`);
    try {
      const logoData = await fetchLogoDirectly(input.logoUrl);
      if (logoData) {
        brandAssets = { 
          logoBase64: logoData.base64, 
          dominantColors: logoData.colors,
          siteName: null 
        };
        console.log(`[AI Ad Generator] Logo fetch successful! ${logoData.colors.length} colors extracted from logo`);
      }
    } catch (error) {
      console.error(`[AI Ad Generator] Failed to fetch logo from URL:`, error);
    }
  }
  
  // PRIORITY 3: Fall back to website scraping if no logo provided
  if (!brandAssets?.logoBase64 && input.referenceWebsite) {
    console.log(`[AI Ad Generator] No logo provided, attempting website analysis: ${input.referenceWebsite}`);
    const websiteData = await analyzeWebsite(input.referenceWebsite);
    if (websiteData.logoBase64 || websiteData.dominantColors.length > 0) {
      brandAssets = {
        logoBase64: websiteData.logoBase64,
        dominantColors: websiteData.dominantColors,
        siteName: websiteData.siteName,
      };
      console.log(`[AI Ad Generator] Website analysis: ${websiteData.dominantColors.length} colors, logo: ${!!websiteData.logoBase64}`);
    }
  }
  
  // Log final brand assets status
  if (brandAssets?.logoBase64) {
    console.log(`[AI Ad Generator] Brand assets ready - Logo: YES, Colors: ${brandAssets.dominantColors.length}`);
  } else {
    console.log(`[AI Ad Generator] WARNING: No logo available for compositing`);
  }
  
  // Update input with extracted brand assets
  const enrichedInput = { ...input, extractedBrandAssets: brandAssets };

  // Check for custom background image or stock images
  let backgroundImageBase64: string | null = null;
  
  // Priority 1: Custom uploaded background image
  if (input.backgroundImageBase64) {
    console.log(`[AI Ad Generator] Using custom uploaded background image`);
    const base64Data = input.backgroundImageBase64.replace(/^data:image\/\w+;base64,/, '');
    backgroundImageBase64 = base64Data;
  }
  // Priority 2: Stock images
  else if (input.useStockImages) {
    console.log(`[AI Ad Generator] Using stock images mode for vertical: ${input.targetVertical}`);
    backgroundImageBase64 = await fetchStockImage(input.targetVertical, input.stockImageUrl);
    if (!backgroundImageBase64) {
      console.log(`[AI Ad Generator] No stock image available, falling back to AI generation`);
    }
  }

  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i];
    const isFirstSize = i === 0;
    
    try {
      let currentBackgroundBase64: string | null = null;
      
      // Use custom/stock image if available, otherwise generate with AI
      if (backgroundImageBase64) {
        currentBackgroundBase64 = backgroundImageBase64;
        console.log(`[AI Ad Generator] Using custom/stock image for ${size.name}`);
      } else {
        const prompt = buildAdPrompt(enrichedInput, size, isFirstSize, designContext);
        
        // Build content parts - DO NOT include logo image, we composite it ourselves
        const parts: any[] = [{ text: prompt }];
        
        const response = await ai.models.generateContent({
          model: "gemini-1.5-flash-image",
          contents: [{ role: "user", parts }],
          config: {
            responseModalities: [Modality.TEXT, Modality.IMAGE],
          },
        });

        const candidate = response.candidates?.[0];
        const imagePart = candidate?.content?.parts?.find((part: any) => part.inlineData);
        const textPart = candidate?.content?.parts?.find((part: any) => part.text);
        
        // Capture design description from first generation to use for consistency
        if (isFirstSize && textPart?.text) {
          designContext = `Design established in first banner: ${textPart.text.substring(0, 500)}`;
        }
        
        currentBackgroundBase64 = imagePart?.inlineData?.data || null;
      }
      
      if (currentBackgroundBase64) {
        let finalImageBase64 = currentBackgroundBase64;
        
        // Composite the real logo and add text overlays
        if (brandAssets?.logoBase64) {
          const primaryColor = brandAssets.dominantColors?.[0] || '#225533';
          finalImageBase64 = await compositeLogoOntoImage(
            currentBackgroundBase64,
            brandAssets.logoBase64,
            size.width,
            size.height,
            input.headline,
            input.tagline,
            input.callToAction,
            primaryColor
          );
        }
        
        const dataUrl = `data:image/png;base64,${finalImageBase64}`;
        
        generatedImages.push({
          size: `${size.width}x${size.height}`,
          width: size.width,
          height: size.height,
          dataUrl,
          name: size.name,
        });
      }
    } catch (error) {
      console.error(`Failed to generate ${size.name} (${size.width}x${size.height}):`, error);
    }
  }

  return generatedImages;
}

export async function generateSingleAdImage(
  input: AdGenerationInput, 
  size: { width: number; height: number; name: string },
  existingDesignContext?: string
): Promise<GeneratedImage | null> {
  try {
    // PRIORITY 1: Use uploaded logo (base64 from file upload)
    let brandAssets: BrandAssets | undefined;
    
    if (input.logoBase64) {
      console.log(`[AI Ad Generator] Single image - using uploaded logo (base64)`);
      try {
        const base64Data = input.logoBase64.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        const processedBuffer = await sharp(buffer)
          .resize(400, null, { fit: 'inside', withoutEnlargement: true })
          .png()
          .toBuffer();
        
        // Use improved dominant color extraction
        const colors = await extractDominantColors(processedBuffer);
        
        brandAssets = { 
          logoBase64: processedBuffer.toString('base64'), 
          dominantColors: colors,
          siteName: null 
        };
      } catch (error) {
        console.error(`[AI Ad Generator] Failed to process uploaded logo for single image:`, error);
      }
    }
    
    // PRIORITY 2: Use direct logo URL
    if (!brandAssets?.logoBase64 && input.logoUrl) {
      console.log(`[AI Ad Generator] Single image - fetching logo from URL: ${input.logoUrl}`);
      try {
        const logoData = await fetchLogoDirectly(input.logoUrl);
        if (logoData) {
          brandAssets = { 
            logoBase64: logoData.base64, 
            dominantColors: logoData.colors,
            siteName: null 
          };
        }
      } catch (error) {
        console.error(`[AI Ad Generator] Failed to fetch logo for single image:`, error);
      }
    }
    
    // PRIORITY 3: Fall back to website scraping
    if (!brandAssets?.logoBase64 && input.referenceWebsite) {
      console.log(`[AI Ad Generator] Single image - trying website: ${input.referenceWebsite}`);
      const websiteData = await analyzeWebsite(input.referenceWebsite);
      if (websiteData.logoBase64 || websiteData.dominantColors.length > 0) {
        brandAssets = {
          logoBase64: websiteData.logoBase64,
          dominantColors: websiteData.dominantColors,
          siteName: websiteData.siteName,
        };
      }
    }
    
    const enrichedInput = { ...input, extractedBrandAssets: brandAssets };
    const prompt = buildAdPrompt(enrichedInput, size, !existingDesignContext, existingDesignContext);
    
    // Build content parts - don't include logo, we'll composite it after
    const parts: any[] = [{ text: prompt }];
    
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash-image",
      contents: [{ role: "user", parts }],
      config: {
        responseModalities: [Modality.TEXT, Modality.IMAGE],
      },
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find((part: any) => part.inlineData);
    
    if (imagePart?.inlineData?.data) {
      let finalImageBase64 = imagePart.inlineData.data;
      
      // Composite the real logo and add text overlays
      if (brandAssets?.logoBase64) {
        const primaryColor = brandAssets.dominantColors?.[0] || '#225533';
        finalImageBase64 = await compositeLogoOntoImage(
          imagePart.inlineData.data,
          brandAssets.logoBase64,
          size.width,
          size.height,
          input.headline,
          input.tagline,
          input.callToAction,
          primaryColor
        );
      }
      
      const dataUrl = `data:image/png;base64,${finalImageBase64}`;
      
      return {
        size: `${size.width}x${size.height}`,
        width: size.width,
        height: size.height,
        dataUrl,
        name: size.name,
      };
    }
    
    return null;
  } catch (error) {
    console.error(`Failed to generate ${size.name}:`, error);
    throw error;
  }
}

// Template-based text overlay configuration for each banner type
interface TextOverlayConfig {
  headline: { x: number; y: number; fontSize: number; maxWidth: number; align: 'left' | 'center' | 'right' };
  tagline?: { x: number; y: number; fontSize: number; maxWidth: number; align: 'left' | 'center' | 'right' };
  cta: { x: number; y: number; width: number; height: number; fontSize: number };
  overlayBar?: { x: number; y: number; width: number; height: number };
  logoZone?: { x: number; y: number; width: number; height: number };
}

function getTextOverlayConfig(width: number, height: number): TextOverlayConfig {
  const aspectRatio = width / height;
  
  if (aspectRatio > 4) {
    // Very wide banners (728x90, 320x50) - horizontal layout, NO TAGLINE
    // LEFT-ALIGN text after logo zone to prevent overflow
    const logoZoneWidth = Math.round(width * 0.18);
    const ctaWidth = Math.round(width * 0.16);
    const gapAfterLogo = 10;
    const gapBeforeCta = 12;
    const textZoneStart = logoZoneWidth + gapAfterLogo;
    const textZoneWidth = width - logoZoneWidth - ctaWidth - gapAfterLogo - gapBeforeCta - 8;
    
    return {
      logoZone: { x: 0, y: 0, width: logoZoneWidth, height: height },
      headline: { 
        x: textZoneStart, // LEFT-ALIGNED start position
        y: height * 0.52, 
        fontSize: Math.round(height * 0.28), // Smaller for better fit
        maxWidth: textZoneWidth,
        align: 'left'
      },
      cta: { 
        x: width - ctaWidth - 4, 
        y: Math.round(height * 0.18), 
        width: ctaWidth - 2, 
        height: Math.round(height * 0.64), 
        fontSize: Math.round(height * 0.20)
      }
    };
  } else if (aspectRatio > 2) {
    // Medium banners (320x100) - logo TOP-LEFT, headline + CTA in bottom overlay
    const overlayHeight = Math.round(height * 0.38); // Compact overlay
    const overlayY = height - overlayHeight;
    const ctaWidth = 70;
    const gapBeforeCta = 10;
    const textPadding = 10;
    const textWidth = width - ctaWidth - textPadding - gapBeforeCta;
    
    return {
      overlayBar: { x: 0, y: overlayY, width: width, height: overlayHeight },
      logoZone: { x: 0, y: 0, width: Math.round(width * 0.25), height: Math.round(height * 0.40) }, // TOP-LEFT
      headline: { 
        x: textPadding, // Left-aligned with padding
        y: overlayY + overlayHeight * 0.50,
        fontSize: Math.round(height * 0.14), // Smaller to fit full text
        maxWidth: textWidth,
        align: 'left'
      },
      cta: { 
        x: width - ctaWidth - 6,
        y: overlayY + (overlayHeight - Math.round(height * 0.24)) / 2, 
        width: ctaWidth - 2, 
        height: Math.round(height * 0.24), 
        fontSize: Math.round(height * 0.10)
      }
    };
  } else {
    // Square banners (300x250) - image top, text bottom
    // Reduced headline font for better left/right spacing
    const overlayHeight = Math.round(height * 0.42);
    const overlayY = height - overlayHeight;
    
    return {
      overlayBar: { x: 0, y: overlayY, width: width, height: overlayHeight },
      headline: { 
        x: width / 2, 
        y: overlayY + overlayHeight * 0.22, 
        fontSize: Math.round(height * 0.068), // Reduced from 0.080 for better spacing
        maxWidth: width * 0.88, // Reduced from 0.92 for more margin
        align: 'center'
      },
      tagline: { 
        x: width / 2, 
        y: overlayY + overlayHeight * 0.48, 
        fontSize: Math.round(height * 0.048), // Slightly smaller
        maxWidth: width * 0.84, // More margin
        align: 'center'
      },
      cta: { 
        x: width / 2 - 50, 
        y: overlayY + overlayHeight * 0.65, 
        width: 100, 
        height: Math.round(height * 0.088), 
        fontSize: Math.round(height * 0.048)
      }
    };
  }
}

async function addTextOverlays(
  imageBuffer: Buffer,
  width: number,
  height: number,
  headline: string,
  tagline: string | undefined,
  cta: string,
  brandColor: string
): Promise<Buffer> {
  const config = getTextOverlayConfig(width, height);
  const aspectRatio = width / height;
  
  // Parse brand color to get RGB values
  let bgR = 34, bgG = 85, bgB = 51; // Default dark green
  if (brandColor && brandColor.startsWith('#')) {
    bgR = parseInt(brandColor.slice(1, 3), 16) || 34;
    bgG = parseInt(brandColor.slice(3, 5), 16) || 85;
    bgB = parseInt(brandColor.slice(5, 7), 16) || 51;
  }
  
  // Create CTA button color (slightly lighter/different from main brand)
  const ctaR = Math.min(255, bgR + 40);
  const ctaG = Math.min(255, bgG + 20);
  const ctaB = Math.min(255, bgB + 20);
  
  let result = imageBuffer;
  
  // Add logo zone solid bar for wide banners
  if (config.logoZone && aspectRatio > 4) {
    const logoZoneOverlay = await sharp({
      create: {
        width: config.logoZone.width,
        height: config.logoZone.height,
        channels: 4,
        background: { r: bgR, g: bgG, b: bgB, alpha: 1 }
      }
    }).png().toBuffer();
    
    result = await sharp(result)
      .composite([{ input: logoZoneOverlay, left: 0, top: 0 }])
      .png().toBuffer();
  }
  
  // Add overlay bar with gradient fade for text area
  if (config.overlayBar) {
    // Create SVG with taller, more gradual gradient for smooth transition
    const gradientHeight = Math.round(config.overlayBar.height * 0.55); // Top 55% is gradient (taller fade)
    const solidHeight = config.overlayBar.height - gradientHeight;
    
    const gradientSvg = `<svg width="${config.overlayBar.width}" height="${config.overlayBar.height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="fadeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color:rgb(${bgR},${bgG},${bgB});stop-opacity:0" />
          <stop offset="25%" style="stop-color:rgb(${bgR},${bgG},${bgB});stop-opacity:0.15" />
          <stop offset="50%" style="stop-color:rgb(${bgR},${bgG},${bgB});stop-opacity:0.45" />
          <stop offset="75%" style="stop-color:rgb(${bgR},${bgG},${bgB});stop-opacity:0.75" />
          <stop offset="100%" style="stop-color:rgb(${bgR},${bgG},${bgB});stop-opacity:0.95" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${config.overlayBar.width}" height="${gradientHeight}" fill="url(#fadeGrad)" />
      <rect x="0" y="${gradientHeight}" width="${config.overlayBar.width}" height="${solidHeight}" fill="rgba(${bgR},${bgG},${bgB},0.95)" />
    </svg>`;
    
    const overlayBuffer = Buffer.from(gradientSvg);
    
    result = await sharp(result)
      .composite([{ input: overlayBuffer, left: config.overlayBar.x, top: config.overlayBar.y }])
      .png().toBuffer();
  }
  
  // Create SVG text overlay
  const svgParts: string[] = [];
  svgParts.push(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">`);
  svgParts.push(`<style>
    .headline { font-family: Arial, Helvetica, sans-serif; font-weight: bold; fill: white; }
    .tagline { font-family: Arial, Helvetica, sans-serif; font-weight: normal; fill: rgba(255,255,255,0.9); }
    .cta-text { font-family: Arial, Helvetica, sans-serif; font-weight: bold; fill: white; }
  </style>`);
  
  // Smart text fitting for headlines - SCALE FONT SIZE to fit, never truncate
  let headlineText = toTitleCase(headline);
  let headlineFontSize = config.headline.fontSize;
  
  // Use configured maxWidth directly - layout already accounts for spacing
  let availableHeadlineWidth = config.headline.maxWidth;
  
  // Calculate CTA button width for logging
  const ctaTextWidthEstimate = cta.length * 0.6 * config.cta.fontSize;
  const ctaButtonWidth = Math.max(config.cta.width, ctaTextWidthEstimate + 12);
  
  // Calculate required font size to fit text within available width
  // Average character width is roughly 0.60 * font size for bold Arial (slightly wider estimate for safety)
  const textWidth = headlineText.length * 0.60 * headlineFontSize;
  
  if (textWidth > availableHeadlineWidth) {
    // Scale down font size to fit - use 0.88 multiplier for extra safety margin
    const scaleFactor = availableHeadlineWidth / textWidth;
    const minFontSize = aspectRatio > 4 ? 9 : (aspectRatio > 2 ? 10 : 11); // Minimum readable size by format
    headlineFontSize = Math.max(minFontSize, Math.floor(headlineFontSize * scaleFactor * 0.88)); // 0.88 for good margin
    console.log(`[TEXT OVERLAY] Scaled headline font from ${config.headline.fontSize}px to ${headlineFontSize}px to fit "${headlineText}"`);
  }
  
  // Double-check: recalculate and scale again if still too wide
  const finalTextWidth = headlineText.length * 0.60 * headlineFontSize;
  if (finalTextWidth > availableHeadlineWidth * 0.95) {
    const extraScale = (availableHeadlineWidth * 0.95) / finalTextWidth;
    const minFontSize = aspectRatio > 4 ? 9 : (aspectRatio > 2 ? 10 : 11);
    headlineFontSize = Math.max(minFontSize, Math.floor(headlineFontSize * extraScale));
    console.log(`[TEXT OVERLAY] Additional scaling applied: now ${headlineFontSize}px`);
  }
  
  console.log(`[TEXT OVERLAY] Headline: "${headlineText}" (${headlineText.length} chars), availableWidth: ${availableHeadlineWidth.toFixed(0)}px, fontSize: ${headlineFontSize}, align: ${config.headline.align}`);
  
  // Use the configured X position directly (already accounts for layout)
  const headlineX = config.headline.x;
  const textAnchor = config.headline.align === 'center' ? 'middle' : config.headline.align === 'right' ? 'end' : 'start';
  
  svgParts.push(`<text x="${headlineX}" y="${config.headline.y}" 
    class="headline" font-size="${headlineFontSize}" 
    text-anchor="${textAnchor}"
    dominant-baseline="middle">${escapeXml(headlineText)}</text>`);
  
  // Add tagline if present and configured
  if (tagline && config.tagline) {
    const taglineText = toTitleCase(tagline);
    svgParts.push(`<text x="${config.tagline.x}" y="${config.tagline.y}" 
      class="tagline" font-size="${config.tagline.fontSize}" 
      text-anchor="${config.tagline.align === 'center' ? 'middle' : config.tagline.align === 'right' ? 'end' : 'start'}"
      dominant-baseline="middle">${escapeXml(taglineText)}</text>`);
  }
  
  // Add CTA button - ensure text ALWAYS fits fully
  let ctaFontSize = config.cta.fontSize;
  const ctaPadding = 12; // Horizontal padding inside button
  
  // Calculate required button width to fit text at current font size
  const ctaTextWidth = cta.length * 0.6 * ctaFontSize; // 0.6 for bold text
  const requiredCtaWidth = ctaTextWidth + ctaPadding;
  
  // Use the larger of: configured width or required width
  let ctaWidth = Math.max(config.cta.width, requiredCtaWidth);
  
  // Adjust X position to keep button within banner bounds
  let ctaX = config.cta.x;
  if (ctaX + ctaWidth > width - 4) {
    ctaX = width - ctaWidth - 4; // Keep 4px from right edge
  }
  
  const ctaY = config.cta.y;
  
  console.log(`[TEXT OVERLAY] CTA "${cta}": textWidth=${ctaTextWidth.toFixed(0)}px, buttonWidth=${ctaWidth.toFixed(0)}px, fontSize=${ctaFontSize}px`);
  
  svgParts.push(`<rect x="${ctaX}" y="${ctaY}" width="${ctaWidth}" height="${config.cta.height}" 
    rx="4" fill="rgb(${ctaR},${ctaG},${ctaB})" />`);
  svgParts.push(`<text x="${ctaX + ctaWidth/2}" y="${ctaY + config.cta.height/2 + 1}" 
    class="cta-text" font-size="${ctaFontSize}" text-anchor="middle" 
    dominant-baseline="middle">${escapeXml(cta)}</text>`);
  
  svgParts.push('</svg>');
  
  const svgBuffer = Buffer.from(svgParts.join('\n'));
  
  result = await sharp(result)
    .composite([{ input: svgBuffer, left: 0, top: 0 }])
    .png().toBuffer();
  
  return result;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function compositeLogoOntoImage(
  imageBase64: string,
  logoBase64: string,
  width: number,
  height: number,
  headline?: string,
  tagline?: string,
  cta?: string,
  brandColor?: string
): Promise<string> {
  try {
    console.log(`[COMPOSITE] Starting composite for ${width}x${height} image`);
    console.log(`[COMPOSITE] Image base64 length: ${imageBase64.length}, Logo base64 length: ${logoBase64.length}`);
    
    // Decode the base image from Gemini
    const imageBuffer = Buffer.from(imageBase64, 'base64');
    console.log(`[COMPOSITE] Image buffer size: ${imageBuffer.length} bytes`);
    
    // Verify the base image is valid
    const imageMeta = await sharp(imageBuffer).metadata();
    console.log(`[COMPOSITE] Base image: ${imageMeta.width}x${imageMeta.height}, format: ${imageMeta.format}`);
    
    // Convert base image to PNG to ensure consistent format
    const baseImagePng = await sharp(imageBuffer)
      .png()
      .toBuffer();
    console.log(`[COMPOSITE] Base image converted to PNG: ${baseImagePng.length} bytes`);
    
    // Decode and verify the logo
    const logoBuffer = Buffer.from(logoBase64, 'base64');
    console.log(`[COMPOSITE] Logo buffer size: ${logoBuffer.length} bytes`);
    
    const originalLogoMeta = await sharp(logoBuffer).metadata();
    console.log(`[COMPOSITE] Original logo: ${originalLogoMeta.width}x${originalLogoMeta.height}, format: ${originalLogoMeta.format}, channels: ${originalLogoMeta.channels}`);
    
    // Calculate logo size - make it prominently visible
    const aspectRatio = width / height;
    let maxLogoWidth: number;
    let maxLogoHeight: number;
    
    if (aspectRatio > 3) {
      // Very wide banner (728x90, 320x50) - logo can be larger
      maxLogoWidth = Math.round(width * 0.25);
      maxLogoHeight = Math.round(height * 0.6);
    } else if (aspectRatio > 1.5) {
      // Wide banner (320x100) 
      maxLogoWidth = Math.round(width * 0.3);
      maxLogoHeight = Math.round(height * 0.4);
    } else {
      // Square or tall (300x250, 160x600)
      maxLogoWidth = Math.round(width * 0.4);
      maxLogoHeight = Math.round(height * 0.15);
    }
    
    // Ensure minimum visibility
    maxLogoWidth = Math.max(maxLogoWidth, 100);
    maxLogoHeight = Math.max(maxLogoHeight, 40);
    
    console.log(`[COMPOSITE] Target logo size: ${maxLogoWidth}x${maxLogoHeight}`);
    
    // Resize logo while maintaining aspect ratio
    // CRITICAL: Ensure we output PNG with alpha channel for proper compositing
    const resizedLogo = await sharp(logoBuffer)
      .resize(maxLogoWidth, maxLogoHeight, { 
        fit: 'inside',
        withoutEnlargement: false
      })
      .ensureAlpha() // Ensure alpha channel exists for proper compositing
      .png({ quality: 100 })
      .toBuffer();
    
    const resizedMeta = await sharp(resizedLogo).metadata();
    console.log(`[COMPOSITE] Resized logo: ${resizedMeta.width}x${resizedMeta.height}, format: ${resizedMeta.format}, channels: ${resizedMeta.channels}`);
    
    // Get final logo dimensions (no background added)
    const logoWidth = resizedMeta.width || maxLogoWidth;
    const logoHeight = resizedMeta.height || maxLogoHeight;
    
    console.log(`[COMPOSITE] Logo ready (${logoWidth}x${logoHeight}), no background overlay`);
    
    // CRITICAL: First resize the base image to target dimensions
    // Gemini generates 1024x1024 images - use 'cover' to crop intelligently instead of 'fill' which stretches
    // Use SMART POSITIONING based on banner aspect ratio:
    // - Narrow horizontal banners: use "top" to show sky/horizon (outdoor scenes look better)
    // - Square banners: use "center" for balanced view
    // - The "attention" position uses entropy analysis to find the most interesting area
    const bannerAspectRatio = width / height;
    let cropPosition: sharp.Gravity | string = 'center';
    
    // Smart crop position based on how source and target aspect ratios compare
    const sourceAspectRatio = (imageMeta.width || 1) / (imageMeta.height || 1);
    
    if (sourceAspectRatio > bannerAspectRatio * 1.3) {
      // Source is significantly WIDER than target - crop left/right sides
      // Use 'center' to crop equally from both sides, keeping the middle
      cropPosition = 'center';
      console.log(`[COMPOSITE] Source wider than target - cropping left/right sides`);
    } else if (bannerAspectRatio > sourceAspectRatio * 1.3) {
      // Source is significantly TALLER than target - crop top/bottom
      // Use 'north' to keep the top (sky, horizon in outdoor shots)
      cropPosition = 'north';
      console.log(`[COMPOSITE] Source taller than target - cropping from bottom, keeping top`);
    } else {
      // Aspect ratios are similar - use attention-based cropping
      cropPosition = 'attention';
      console.log(`[COMPOSITE] Similar aspect ratios - using attention-based cropping`);
    }
    
    console.log(`[COMPOSITE] Using crop position: ${cropPosition} for aspect ratio ${bannerAspectRatio.toFixed(2)}`);
    
    // Parse brand color for backgrounds
    let bgR = 34, bgG = 85, bgB = 51; // Default dark green
    if (brandColor && brandColor.startsWith('#')) {
      bgR = parseInt(brandColor.slice(1, 3), 16) || 34;
      bgG = parseInt(brandColor.slice(3, 5), 16) || 85;
      bgB = parseInt(brandColor.slice(5, 7), 16) || 51;
    }
    
    let resizedBase: Buffer;
    
    // For very narrow banners (728x90, 320x50), use solid branded background instead of image
    if (bannerAspectRatio > 4) {
      // Create solid color background for narrow banners
      resizedBase = await sharp({
        create: {
          width: width,
          height: height,
          channels: 4,
          background: { r: bgR, g: bgG, b: bgB, alpha: 1 }
        }
      }).png().toBuffer();
      
      console.log(`[COMPOSITE] Created solid background (${bgR},${bgG},${bgB}) for narrow banner - no image used`);
    } else {
      // SMART ZOOM: Detect when source and target aspect ratios differ significantly
      // If they differ a lot, we'd crop too much - so zoom out and fill with brand color
      const sourceAspectRatio = (imageMeta.width || 1) / (imageMeta.height || 1);
      const targetAspectRatio = width / height;
      const aspectDifference = Math.abs(sourceAspectRatio - targetAspectRatio);
      
      // Calculate how much of the image would be lost with pure 'cover' crop
      // If target is wider than source, we lose height; if taller, we lose width
      let cropLossRatio = 1;
      if (targetAspectRatio > sourceAspectRatio) {
        // Target is wider - we'd scale to match width and crop height
        cropLossRatio = sourceAspectRatio / targetAspectRatio;
      } else {
        // Target is taller - we'd scale to match height and crop width
        cropLossRatio = targetAspectRatio / sourceAspectRatio;
      }
      
      console.log(`[COMPOSITE] Aspect analysis: source=${sourceAspectRatio.toFixed(2)}, target=${targetAspectRatio.toFixed(2)}, cropLoss=${((1-cropLossRatio)*100).toFixed(0)}%`);
      
      // Smart decision: zoom-out mode for extreme aspect ratio mismatches (>60% crop loss)
      // This shows full image with brand color bars instead of heavy cropping
      const useZoomOut = cropLossRatio < 0.40; // More than 60% would be cropped
      
      if (useZoomOut && aspectRatio < 2) {
        // Zoom-out mode: show full image, fill remaining space with brand color
        // Only for square/tall banners where we have room for brand color bars
        console.log(`[COMPOSITE] Using ZOOM-OUT mode - showing full image with brand color fill`);
        
        // Create brand color background first
        const bgCanvas = await sharp({
          create: {
            width: width,
            height: height,
            channels: 4,
            background: { r: bgR, g: bgG, b: bgB, alpha: 1 }
          }
        }).png().toBuffer();
        
        // Resize image to fit within bounds (contain mode)
        const containedImage = await sharp(baseImagePng)
          .resize(width, height, { 
            fit: 'contain',
            background: { r: bgR, g: bgG, b: bgB, alpha: 1 }
          })
          .png()
          .toBuffer();
        
        // For wide source going to taller target, position image in upper portion
        // to leave room for text overlay at bottom
        const containedMeta = await sharp(containedImage).metadata();
        
        resizedBase = await sharp(bgCanvas)
          .composite([{ 
            input: containedImage, 
            gravity: 'north', // Position at top to leave room for text overlay
            blend: 'over' 
          }])
          .png()
          .toBuffer();
        
        console.log(`[COMPOSITE] Zoom-out complete: image contained in ${width}x${height}`);
      } else {
        // Standard cover crop - the gradient overlay will blend the text area smoothly
        resizedBase = await sharp(baseImagePng)
          .resize(width, height, { 
            fit: 'cover',
            position: cropPosition
          })
          .png()
          .toBuffer();
        
        console.log(`[COMPOSITE] Base image resized to: ${width}x${height} using cover crop`);
      }
    }
    
    // TEMPLATE-BASED: Add text overlays programmatically
    if (headline && cta) {
      console.log(`[COMPOSITE] Adding text overlays: "${headline}" / "${tagline}" / "${cta}"`);
      resizedBase = await addTextOverlays(
        resizedBase, 
        width, 
        height, 
        headline, 
        tagline, 
        cta, 
        brandColor || '#225533'
      );
      console.log(`[COMPOSITE] Text overlays added successfully`);
    }
    
    // Calculate logo size for actual banner
    const actualAspectRatio = width / height;
    let actualMaxLogoWidth: number;
    let actualMaxLogoHeight: number;
    
    if (actualAspectRatio > 4) {
      // Very wide banner (728x90, 320x50)
      actualMaxLogoWidth = Math.round(width * 0.18);
      actualMaxLogoHeight = Math.round(height * 0.65);
    } else if (actualAspectRatio > 2) {
      // Medium banner (320x100) - logo in left side of bottom overlay
      // Overlay is 45% of height, logo should fit within that
      actualMaxLogoWidth = Math.round(width * 0.18); // Smaller to fit left side
      actualMaxLogoHeight = Math.round(height * 0.35); // Fit within overlay height
    } else {
      // Square (300x250)
      actualMaxLogoWidth = Math.round(width * 0.28);
      actualMaxLogoHeight = Math.round(height * 0.10);
    }
    
    actualMaxLogoWidth = Math.max(actualMaxLogoWidth, 70);
    actualMaxLogoHeight = Math.max(actualMaxLogoHeight, 25);
    
    // Resize logo
    const actualLogo = await sharp(logoBuffer)
      .resize(actualMaxLogoWidth, actualMaxLogoHeight, { fit: 'inside', withoutEnlargement: false })
      .ensureAlpha()
      .png({ quality: 100 })
      .toBuffer();
    
    const actualLogoMeta = await sharp(actualLogo).metadata();
    const logoFinalWidth = actualLogoMeta.width || actualMaxLogoWidth;
    const logoFinalHeight = actualLogoMeta.height || actualMaxLogoHeight;
    
    console.log(`[COMPOSITE] Logo size: ${logoFinalWidth}x${logoFinalHeight}`);
    
    // Determine logo position based on banner layout
    let logoLeft: number;
    let logoTop: number;
    
    if (actualAspectRatio > 4) {
      // Wide banners (728x90, 320x50): logo in left zone, centered vertically
      logoLeft = Math.round((width * 0.22 - logoFinalWidth) / 2);
      logoTop = Math.round((height - logoFinalHeight) / 2);
    } else if (actualAspectRatio > 2) {
      // Medium banners (320x100): logo TOP-LEFT corner
      logoLeft = 6;
      logoTop = 6;
    } else {
      // Square banners (300x250): logo top-left in the image section
      logoLeft = 8;
      logoTop = 8;
    }
    
    console.log(`[COMPOSITE] Logo position: (${logoLeft}, ${logoTop})`);
    
    // Composite logo onto the image with text overlays
    const composited = await sharp(resizedBase)
      .composite([{ input: actualLogo, left: logoLeft, top: logoTop, blend: 'over' }])
      .png({ quality: 100 })
      .toBuffer();
    
    const compositedMeta = await sharp(composited).metadata();
    console.log(`[COMPOSITE] Final image: ${compositedMeta.width}x${compositedMeta.height}, size: ${composited.length} bytes`);
    
    const result = composited.toString('base64');
    console.log(`[COMPOSITE] SUCCESS: Returning base64 of length ${result.length}`);
    
    return result;
  } catch (error) {
    console.error('[COMPOSITE] FATAL ERROR:', error);
    console.error('[COMPOSITE] Stack trace:', error instanceof Error ? error.stack : 'No stack');
    // Return original image if compositing fails
    return imageBase64;
  }
}

export { AD_SIZES };
