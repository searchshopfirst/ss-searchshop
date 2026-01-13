import crypto from 'crypto';

const allowedHostsEnv = process.env.IMAGEKIT_ALLOWED_IMAGE_HOSTS || '';
const allowedHosts = new Set(
  allowedHostsEnv
    .split(',')
    .map(h => h.trim().toLowerCase())
    .filter(Boolean)
);

// SSRF Protection: Block internal/private hostnames
const blockedHostPatterns = [
  /^localhost$/i,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^fe80:/i,
  /^fd[0-9a-f]{2}:/i,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
  /^metadata\./i,
  /^169\.254\.\d{1,3}\.\d{1,3}$/, // AWS metadata IP range
];

// Maximum URL length to prevent DoS
const MAX_URL_LENGTH = 2048;

function isBlockedHost(hostname: string): boolean {
  const lowerHostname = hostname.toLowerCase();
  return blockedHostPatterns.some(pattern => pattern.test(lowerHostname));
}

const trackingParams = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'msclkid', 'ref', 'source', 'tracking',
  '_ga', '_gl', 'mc_cid', 'mc_eid', 'oly_enc_id', 'oly_anon_id',
  'width', 'height', 'w', 'h', 'size', 'quality', 'q', 'format', 'auto', 'fit',
  'crop', 'resize', 'scale', 'dpr', 'blur', 'sharpen', 'rotate',
  'cb', 'cache', 'nocache', 't', 'ts', 'timestamp', 'v', 'ver', 'version',
]);

export interface ParsedImageUrl {
  original: string;
  hostname: string;
  pathname: string;
  normalized: string;
  isValid: boolean;
  validationError?: string;
}

export function parseImageUrl(urlString: string): ParsedImageUrl {
  const result: ParsedImageUrl = {
    original: urlString,
    hostname: '',
    pathname: '',
    normalized: urlString,
    isValid: false,
  };

  if (!urlString || typeof urlString !== 'string') {
    result.validationError = 'Empty or invalid URL';
    return result;
  }

  // URL length check to prevent DoS
  if (urlString.length > MAX_URL_LENGTH) {
    result.validationError = 'URL exceeds maximum length';
    return result;
  }

  // Block dangerous URI schemes
  const lowerUrl = urlString.toLowerCase().trim();
  if (lowerUrl.startsWith('javascript:') || 
      lowerUrl.startsWith('data:') || 
      lowerUrl.startsWith('file:') ||
      lowerUrl.startsWith('ftp:')) {
    result.validationError = 'Invalid URL scheme';
    return result;
  }

  try {
    const url = new URL(urlString);
    
    if (url.protocol !== 'https:') {
      result.validationError = 'URL must use HTTPS protocol';
      return result;
    }

    result.hostname = url.hostname.toLowerCase();
    result.pathname = url.pathname;

    // SSRF Protection: Block internal/private IPs and hostnames
    if (isBlockedHost(result.hostname)) {
      result.validationError = 'Access to internal resources is not allowed';
      return result;
    }

    // Block URLs with credentials
    if (url.username || url.password) {
      result.validationError = 'URLs with credentials are not allowed';
      return result;
    }
    
    const cleanParams = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      const lowerKey = key.toLowerCase();
      if (!trackingParams.has(lowerKey) && !lowerKey.startsWith('utm_')) {
        cleanParams.set(key, value);
      }
    });
    
    cleanParams.sort();
    
    const normalizedUrl = new URL(url.origin + url.pathname);
    if (cleanParams.toString()) {
      normalizedUrl.search = cleanParams.toString();
    }
    result.normalized = normalizedUrl.toString();
    result.isValid = true;
    
    return result;
  } catch {
    result.validationError = 'Malformed URL';
    return result;
  }
}

export function normalizeUrl(urlString: string): string | null {
  const parsed = parseImageUrl(urlString);
  return parsed.isValid ? parsed.normalized : null;
}

const dbHostCache = new Set<string>();
let dbCacheLastRefreshed = 0;
const DB_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let initPromise: Promise<void> | null = null;

export async function refreshDbHostCache(): Promise<void> {
  try {
    const { db } = await import("@/lib/db");
    const { allowedImageHosts } = await import("@/lib/db/schema");
    const { eq } = await import("drizzle-orm");
    
    const hosts = await db
      .select({ hostname: allowedImageHosts.hostname })
      .from(allowedImageHosts)
      .where(eq(allowedImageHosts.isActive, true));
    
    dbHostCache.clear();
    for (const host of hosts) {
      dbHostCache.add(host.hostname.toLowerCase());
    }
    dbCacheLastRefreshed = Date.now();
    console.log(`[imagePolicy] Loaded ${hosts.length} allowed image hosts from database`);
  } catch (error) {
    console.error('[imagePolicy] Failed to refresh DB host cache:', error);
  }
}

export function initializeHostCache(): Promise<void> {
  if (!initPromise) {
    initPromise = refreshDbHostCache();
  }
  return initPromise;
}

export async function autoWhitelistDomain(hostname: string, source: string = 'auto_verified'): Promise<boolean> {
  try {
    if (!hostname || hostname.includes('placeholder') || hostname.includes('ik.imagekit.io')) {
      return false;
    }
    
    const lowerHostname = hostname.toLowerCase();
    
    if (dbHostCache.has(lowerHostname) || allowedHosts.has(lowerHostname)) {
      return false;
    }
    
    const { db } = await import("@/lib/db");
    const { allowedImageHosts } = await import("@/lib/db/schema");
    const { sql } = await import("drizzle-orm");
    
    await db
      .insert(allowedImageHosts)
      .values({
        hostname: lowerHostname,
        source,
        isActive: true,
        imageCount: 1,
        notes: `Auto-whitelisted from successful direct image load on ${new Date().toISOString()}`,
      })
      .onConflictDoUpdate({
        target: allowedImageHosts.hostname,
        set: {
          imageCount: sql`${allowedImageHosts.imageCount} + 1`,
          updatedAt: sql`NOW()`,
        },
      });
    
    dbHostCache.add(lowerHostname);
    console.log(`[imagePolicy] Auto-whitelisted domain: ${lowerHostname}`);
    return true;
  } catch (error) {
    console.error('[imagePolicy] Failed to auto-whitelist domain:', hostname, error);
    return false;
  }
}

function matchHostAgainstSet(hostname: string, hostSet: Set<string>): boolean {
  const lowerHostname = hostname.toLowerCase();
  
  if (hostSet.has(lowerHostname)) {
    return true;
  }
  
  for (const allowed of hostSet) {
    if (allowed.startsWith('*.')) {
      const domain = allowed.slice(2);
      if (lowerHostname === domain || lowerHostname.endsWith('.' + domain)) {
        return true;
      }
    }
  }
  
  const parts = lowerHostname.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const parentDomain = parts.slice(i).join('.');
    if (hostSet.has(parentDomain)) {
      return true;
    }
  }
  
  return false;
}

export function isHostAllowed(hostname: string): boolean {
  if (allowedHosts.size === 0 && dbHostCache.size === 0) {
    return true;
  }
  
  if (matchHostAgainstSet(hostname, allowedHosts)) {
    return true;
  }
  
  if (matchHostAgainstSet(hostname, dbHostCache)) {
    return true;
  }
  
  return false;
}

export async function isHostAllowedAsync(hostname: string): Promise<boolean> {
  if (Date.now() - dbCacheLastRefreshed > DB_CACHE_TTL_MS) {
    await refreshDbHostCache();
  }
  
  return isHostAllowed(hostname);
}

export function validateImageUrl(urlString: string): { valid: boolean; error?: string; parsed?: ParsedImageUrl } {
  const parsed = parseImageUrl(urlString);
  
  if (!parsed.isValid) {
    return { valid: false, error: parsed.validationError };
  }
  
  if (!isHostAllowed(parsed.hostname)) {
    return { 
      valid: false, 
      error: `Host '${parsed.hostname}' is not in the allowed list`,
      parsed 
    };
  }
  
  return { valid: true, parsed };
}

export function imageKey(normalizedUrl: string): string {
  return crypto.createHash('sha1').update(normalizedUrl).digest('hex');
}

export function generateImageKey(normalizedUrl: string): string {
  return imageKey(normalizedUrl);
}

export function generateVersionString(options: {
  version?: string | null;
  lastModified?: Date | string | null;
  lastSeen?: Date | string | null;
  importerVersion?: string | number;
  customVersion?: string;
} = {}): string {
  if (options.version) {
    return options.version;
  }

  if (options.lastModified) {
    const date = options.lastModified instanceof Date 
      ? options.lastModified 
      : new Date(options.lastModified);
    if (!isNaN(date.getTime())) {
      return formatDateVersion(date);
    }
  }

  if (options.lastSeen) {
    const date = options.lastSeen instanceof Date 
      ? options.lastSeen 
      : new Date(options.lastSeen);
    if (!isNaN(date.getTime())) {
      return formatDateVersion(date);
    }
  }

  const parts: string[] = [];
  
  if (options.importerVersion !== undefined) {
    parts.push(`i${options.importerVersion}`);
  }
  
  if (options.customVersion) {
    parts.push(options.customVersion);
  }
  
  if (parts.length === 0) {
    return formatDateVersion(new Date());
  }
  
  return parts.join('_');
}

function formatDateVersion(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function extractImageExtension(urlString: string): string | null {
  try {
    const url = new URL(urlString);
    const pathname = url.pathname.toLowerCase();
    const match = pathname.match(/\.(jpg|jpeg|png|gif|webp|avif|svg|bmp|tiff?)$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function isImageUrl(urlString: string): boolean {
  const ext = extractImageExtension(urlString);
  if (ext) return true;
  
  try {
    const url = new URL(urlString);
    const pathname = url.pathname.toLowerCase();
    return pathname.includes('/image') || 
           pathname.includes('/photo') || 
           pathname.includes('/img') ||
           pathname.includes('/media');
  } catch {
    return false;
  }
}

export function getAllowedHosts(): string[] {
  return Array.from(allowedHosts);
}

export function addAllowedHost(hostname: string): void {
  allowedHosts.add(hostname.toLowerCase().trim());
}

export function removeAllowedHost(hostname: string): boolean {
  return allowedHosts.delete(hostname.toLowerCase().trim());
}

export interface ImageProxyRequest {
  url: string;
  width?: number;
  height?: number;
  quality?: number;
  format?: 'auto' | 'webp' | 'jpg' | 'png' | 'avif';
}

export function buildProxyParams(request: ImageProxyRequest): URLSearchParams {
  const params = new URLSearchParams();
  params.set('url', request.url);
  if (request.width) params.set('w', request.width.toString());
  if (request.height) params.set('h', request.height.toString());
  if (request.quality) params.set('q', request.quality.toString());
  if (request.format) params.set('f', request.format);
  return params;
}

export function parseProxyParams(params: URLSearchParams): ImageProxyRequest | null {
  const url = params.get('url');
  if (!url) return null;
  
  return {
    url,
    width: params.get('w') ? parseInt(params.get('w')!, 10) : undefined,
    height: params.get('h') ? parseInt(params.get('h')!, 10) : undefined,
    quality: params.get('q') ? parseInt(params.get('q')!, 10) : undefined,
    format: params.get('f') as ImageProxyRequest['format'] || undefined,
  };
}
