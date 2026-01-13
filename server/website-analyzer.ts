import sharp from "sharp";

interface BrandAssets {
  logoUrl: string | null;
  logoBase64: string | null;
  dominantColors: string[];
  siteName: string | null;
}

async function fetchWithTimeout(url: string, timeout: number = 10000): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
        'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
      },
    });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

function extractLogoUrls(html: string, baseUrl: string): string[] {
  const logoPatterns: string[] = [];
  
  // Prioritize PNG/JPG logos over SVGs for better compatibility
  const ogImageMatch = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
  if (ogImageMatch) logoPatterns.push(ogImageMatch[1]);
  
  // Look for apple-touch-icon first (usually high-res PNG)
  const appleTouchIcon = html.match(/<link[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i);
  if (appleTouchIcon) logoPatterns.push(appleTouchIcon[1]);
  
  // Look for PNG logos specifically
  const pngLogoMatches = html.matchAll(/<img[^>]*src=["']([^"']*logo[^"']*\.(?:png|jpg|jpeg|webp))["']/gi);
  for (const match of pngLogoMatches) {
    logoPatterns.push(match[1]);
  }
  
  const logoImgMatches = html.matchAll(/<img[^>]*(?:class|id)=["'][^"']*logo[^"']*["'][^>]*src=["']([^"']+)["']/gi);
  for (const match of logoImgMatches) {
    logoPatterns.push(match[1]);
  }
  
  const srcLogoMatches = html.matchAll(/<img[^>]*src=["']([^"']*logo[^"']*)["']/gi);
  for (const match of srcLogoMatches) {
    logoPatterns.push(match[1]);
  }
  
  const headerLogoMatches = html.matchAll(/<header[^>]*>[\s\S]*?<img[^>]*src=["']([^"']+)["'][^>]*>[\s\S]*?<\/header>/gi);
  for (const match of headerLogoMatches) {
    logoPatterns.push(match[1]);
  }
  
  const faviconMatch = html.match(/<link[^>]*rel=["'](?:icon|shortcut icon)["'][^>]*href=["']([^"']+)["']/i);
  if (faviconMatch) logoPatterns.push(faviconMatch[1]);
  
  const resolvedUrls = logoPatterns.map(url => {
    let resolvedUrl: string;
    if (url.startsWith('http://') || url.startsWith('https://')) {
      resolvedUrl = url;
    } else if (url.startsWith('//')) {
      resolvedUrl = 'https:' + url;
    } else if (url.startsWith('/')) {
      const base = new URL(baseUrl);
      resolvedUrl = `${base.protocol}//${base.host}${url}`;
    } else {
      const base = new URL(baseUrl);
      resolvedUrl = `${base.protocol}//${base.host}/${url}`;
    }
    
    // Clean up image proxy URLs to get original image
    // Common patterns: /_ipx/..., /_next/image?url=..., etc.
    if (resolvedUrl.includes('/_ipx/')) {
      // Extract the actual path after _ipx sizing
      const match = resolvedUrl.match(/\/_ipx\/[^\/]+\/(.+)$/);
      if (match) {
        const base = new URL(resolvedUrl);
        resolvedUrl = `${base.protocol}//${base.host}/${match[1]}`;
        console.log(`[Website Analyzer] Cleaned up image proxy URL: ${resolvedUrl}`);
      }
    }
    
    return resolvedUrl;
  });
  
  // Sort to prioritize non-SVG formats and filter out tiny image URLs
  const sorted = [...new Set(resolvedUrls)].sort((a, b) => {
    const aIsSvg = a.toLowerCase().includes('.svg');
    const bIsSvg = b.toLowerCase().includes('.svg');
    if (aIsSvg && !bIsSvg) return 1; // Put SVGs last
    if (!aIsSvg && bIsSvg) return -1;
    return 0;
  });
  
  return sorted;
}

async function extractColorsFromImage(imageBuffer: Buffer): Promise<string[]> {
  try {
    const { data, info } = await sharp(imageBuffer)
      .resize(100, 100, { fit: 'inside' })
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    const colorCounts: Map<string, number> = new Map();
    const channels = info.channels;
    
    for (let i = 0; i < data.length; i += channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = channels === 4 ? data[i + 3] : 255;
      
      if (a < 128) continue;
      
      const quantizedR = Math.round(r / 32) * 32;
      const quantizedG = Math.round(g / 32) * 32;
      const quantizedB = Math.round(b / 32) * 32;
      
      if (quantizedR > 240 && quantizedG > 240 && quantizedB > 240) continue;
      if (quantizedR < 15 && quantizedG < 15 && quantizedB < 15) continue;
      
      const hex = `#${quantizedR.toString(16).padStart(2, '0')}${quantizedG.toString(16).padStart(2, '0')}${quantizedB.toString(16).padStart(2, '0')}`;
      colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
    }
    
    const sortedColors = [...colorCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([color]) => color);
    
    return sortedColors;
  } catch (error) {
    console.error('Error extracting colors:', error);
    return [];
  }
}

async function fetchAndProcessLogo(url: string): Promise<{ base64: string; colors: string[] } | null> {
  try {
    const response = await fetchWithTimeout(url, 8000);
    if (!response.ok) return null;
    
    const contentType = response.headers.get('content-type') || '';
    const isSvg = contentType.includes('svg') || url.toLowerCase().includes('.svg');
    
    // Allow image types and SVGs
    if (!contentType.includes('image') && !isSvg) return null;
    
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    if (buffer.length > 5 * 1024 * 1024) return null;
    if (buffer.length < 100) {
      console.log(`[Website Analyzer] Logo too small: ${buffer.length} bytes, skipping`);
      return null;
    }
    
    let processedImage: Buffer;
    let colorsBuffer: Buffer;
    
    if (isSvg) {
      // For SVGs, render at very high density to get a large raster image
      console.log(`[Website Analyzer] Processing SVG logo (${buffer.length} bytes)`);
      try {
        // Use very high density to scale up the SVG
        processedImage = await sharp(buffer, { density: 600 })
          .resize(400, 150, { fit: 'inside', withoutEnlargement: false })
          .flatten({ background: { r: 255, g: 255, b: 255 } })
          .png()
          .toBuffer();
        
        // Verify the output is a valid size
        if (processedImage.length < 1000) {
          console.log(`[Website Analyzer] SVG render too small (${processedImage.length} bytes), skipping`);
          return null;
        }
        colorsBuffer = processedImage;
      } catch (svgError) {
        console.error(`[Website Analyzer] SVG processing failed:`, svgError);
        return null;
      }
    } else {
      processedImage = await sharp(buffer)
        .resize(400, 200, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
      colorsBuffer = buffer;
    }
    
    // Validate output size
    if (processedImage.length < 500) {
      console.log(`[Website Analyzer] Processed image too small: ${processedImage.length} bytes`);
      return null;
    }
    
    const base64 = processedImage.toString('base64');
    const colors = await extractColorsFromImage(colorsBuffer);
    
    console.log(`[Website Analyzer] Processed logo: ${processedImage.length} bytes, ${colors.length} colors from ${url}`);
    
    return { base64, colors };
  } catch (error) {
    console.error(`Error fetching logo from ${url}:`, error);
    return null;
  }
}

export async function analyzeWebsite(websiteUrl: string): Promise<BrandAssets> {
  const result: BrandAssets = {
    logoUrl: null,
    logoBase64: null,
    dominantColors: [],
    siteName: null,
  };
  
  try {
    let normalizedUrl = websiteUrl;
    if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
      normalizedUrl = 'https://' + normalizedUrl;
    }
    
    console.log(`[Website Analyzer] Fetching ${normalizedUrl}`);
    const response = await fetchWithTimeout(normalizedUrl, 10000);
    
    if (!response.ok) {
      console.log(`[Website Analyzer] Failed to fetch website: ${response.status}`);
      return result;
    }
    
    const html = await response.text();
    
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) {
      result.siteName = titleMatch[1].trim().split(/[|\-–—]/)[0].trim();
    }
    
    const logoUrls = extractLogoUrls(html, normalizedUrl);
    console.log(`[Website Analyzer] Found ${logoUrls.length} potential logo URLs`);
    
    for (const logoUrl of logoUrls.slice(0, 5)) {
      console.log(`[Website Analyzer] Trying logo: ${logoUrl}`);
      const logoData = await fetchAndProcessLogo(logoUrl);
      
      if (logoData) {
        result.logoUrl = logoUrl;
        result.logoBase64 = logoData.base64;
        result.dominantColors = logoData.colors;
        console.log(`[Website Analyzer] Successfully extracted logo with ${logoData.colors.length} colors`);
        break;
      }
    }
    
    return result;
  } catch (error) {
    console.error('[Website Analyzer] Error:', error);
    return result;
  }
}

export function createLogoDataUrl(base64: string): string {
  return `data:image/png;base64,${base64}`;
}
