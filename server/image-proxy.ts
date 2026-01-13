import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';

const CACHE_DIR = path.join(process.cwd(), 'server', 'image-cache');
const MAX_CACHE_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Metrics tracking for admin dashboard
interface ImageProxyMetrics {
  cacheHits: number;
  cacheMisses: number;
  ssrfBlocked: number;
  fetchErrors: number;
  totalRequests: number;
  totalBytesServed: number;
  avgProcessingTimeMs: number;
  recentErrors: Array<{ url: string; error: string; timestamp: Date }>;
  blockedDomains: Map<string, number>;
}

const metrics: ImageProxyMetrics = {
  cacheHits: 0,
  cacheMisses: 0,
  ssrfBlocked: 0,
  fetchErrors: 0,
  totalRequests: 0,
  totalBytesServed: 0,
  avgProcessingTimeMs: 0,
  recentErrors: [],
  blockedDomains: new Map(),
};

const processingTimes: number[] = [];
const MAX_PROCESSING_SAMPLES = 100;
const MAX_RECENT_ERRORS = 50;

function trackProcessingTime(ms: number): void {
  processingTimes.push(ms);
  if (processingTimes.length > MAX_PROCESSING_SAMPLES) {
    processingTimes.shift();
  }
  metrics.avgProcessingTimeMs = Math.round(
    processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length
  );
}

function trackError(url: string, error: string): void {
  metrics.recentErrors.unshift({ url, error, timestamp: new Date() });
  if (metrics.recentErrors.length > MAX_RECENT_ERRORS) {
    metrics.recentErrors.pop();
  }
}

function trackBlockedDomain(hostname: string): void {
  const count = metrics.blockedDomains.get(hostname) || 0;
  metrics.blockedDomains.set(hostname, count + 1);
}

export function getImageProxyMetrics(): {
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;
  ssrfBlocked: number;
  fetchErrors: number;
  totalRequests: number;
  totalBytesServedMB: number;
  avgProcessingTimeMs: number;
  recentErrors: Array<{ url: string; error: string; timestamp: Date }>;
  topBlockedDomains: Array<{ domain: string; count: number }>;
} {
  const total = metrics.cacheHits + metrics.cacheMisses;
  return {
    cacheHits: metrics.cacheHits,
    cacheMisses: metrics.cacheMisses,
    cacheHitRate: total > 0 ? Math.round((metrics.cacheHits / total) * 100) : 0,
    ssrfBlocked: metrics.ssrfBlocked,
    fetchErrors: metrics.fetchErrors,
    totalRequests: metrics.totalRequests,
    totalBytesServedMB: Math.round(metrics.totalBytesServed / (1024 * 1024) * 100) / 100,
    avgProcessingTimeMs: metrics.avgProcessingTimeMs,
    recentErrors: metrics.recentErrors.slice(0, 10),
    topBlockedDomains: Array.from(metrics.blockedDomains.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
  };
}

// Security: Check if an IP is private/reserved
function isPrivateIP(ip: string): boolean {
  // Handle IPv4
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    
    // 0.0.0.0/8 - current network
    if (parts[0] === 0) return true;
    // 10.0.0.0/8 - private
    if (parts[0] === 10) return true;
    // 127.0.0.0/8 - loopback
    if (parts[0] === 127) return true;
    // 169.254.0.0/16 - link-local (cloud metadata)
    if (parts[0] === 169 && parts[1] === 254) return true;
    // 172.16.0.0/12 - private
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    // 192.168.0.0/16 - private
    if (parts[0] === 192 && parts[1] === 168) return true;
    // 224.0.0.0/4 - multicast
    if (parts[0] >= 224 && parts[0] <= 239) return true;
    // 240.0.0.0/4 - reserved
    if (parts[0] >= 240) return true;
    
    return false;
  }
  
  // Handle IPv6
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    // ::1 - loopback
    if (lower === '::1' || lower === '0:0:0:0:0:0:0:1') return true;
    // fe80::/10 - link-local
    if (lower.startsWith('fe80:')) return true;
    // fc00::/7 - unique local
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    // ::ffff:0:0/96 - IPv4-mapped (check embedded IPv4)
    if (lower.startsWith('::ffff:')) {
      const ipv4Part = lower.substring(7);
      if (net.isIPv4(ipv4Part)) return isPrivateIP(ipv4Part);
    }
    return false;
  }
  
  return true; // Unknown format, block it
}

// Security: Validate URL and resolve DNS to prevent SSRF attacks
async function validateAndResolveUrl(url: string): Promise<{ valid: boolean; resolvedIP?: string; blockedReason?: string }> {
  try {
    const parsed = new URL(url);
    
    // Only allow http/https
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      metrics.ssrfBlocked++;
      trackBlockedDomain(parsed.hostname);
      trackError(url, 'Invalid protocol');
      return { valid: false, blockedReason: 'Invalid protocol' };
    }
    
    const hostname = parsed.hostname.toLowerCase();
    
    // Block obvious private hostnames
    if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
      metrics.ssrfBlocked++;
      trackBlockedDomain(hostname);
      trackError(url, 'Private hostname blocked');
      console.warn(`[Image Proxy] SSRF blocked: private hostname ${hostname}`);
      return { valid: false, blockedReason: 'Private hostname' };
    }
    
    // If hostname is already an IP, validate it directly
    if (net.isIP(hostname)) {
      if (isPrivateIP(hostname)) {
        metrics.ssrfBlocked++;
        trackBlockedDomain(hostname);
        trackError(url, 'Private IP blocked');
        console.warn(`[Image Proxy] SSRF blocked: direct private IP ${hostname}`);
        return { valid: false, blockedReason: 'Private IP address' };
      }
      return { valid: true, resolvedIP: hostname };
    }
    
    // Resolve DNS and check all returned IPs
    try {
      const addresses = await dns.resolve4(hostname);
      
      for (const addr of addresses) {
        if (isPrivateIP(addr)) {
          metrics.ssrfBlocked++;
          trackBlockedDomain(hostname);
          trackError(url, `DNS resolves to private IP ${addr}`);
          console.warn(`[Image Proxy] SSRF blocked: ${hostname} resolves to private IP ${addr}`);
          return { valid: false, blockedReason: `Resolves to private IP ${addr}` };
        }
      }
      
      // Return the first valid IP for potential use
      return { valid: true, resolvedIP: addresses[0] };
    } catch (dnsError) {
      // DNS resolution failed - could be IPv6 only, try that
      try {
        const addresses = await dns.resolve6(hostname);
        for (const addr of addresses) {
          if (isPrivateIP(addr)) {
            metrics.ssrfBlocked++;
            trackBlockedDomain(hostname);
            trackError(url, `DNS resolves to private IPv6 ${addr}`);
            console.warn(`[Image Proxy] SSRF blocked: ${hostname} resolves to private IPv6 ${addr}`);
            return { valid: false, blockedReason: `Resolves to private IPv6 ${addr}` };
          }
        }
        return { valid: true, resolvedIP: addresses[0] };
      } catch {
        // Neither IPv4 nor IPv6 resolution worked
        trackError(url, 'DNS resolution failed');
        console.warn(`[Image Proxy] DNS resolution failed for ${hostname}`);
        return { valid: false, blockedReason: 'DNS resolution failed' };
      }
    }
  } catch {
    return { valid: false, blockedReason: 'Invalid URL' };
  }
}

interface CachedImage {
  buffer: Buffer;
  contentType: string;
  etag: string;
}

function hashUrl(url: string, size: 'full' | 'thumb'): string {
  return crypto.createHash('md5').update(`${url}:${size}`).digest('hex');
}

async function ensureCacheDir(): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
  } catch (e) {
  }
}

async function getCachedImage(hash: string): Promise<CachedImage | null> {
  try {
    const cachePath = path.join(CACHE_DIR, `${hash}.webp`);
    const stats = await fs.stat(cachePath);
    
    if (Date.now() - stats.mtimeMs > MAX_CACHE_AGE_MS) {
      await fs.unlink(cachePath).catch(() => {});
      return null;
    }
    
    const buffer = await fs.readFile(cachePath);
    const etag = `"${hash}-${stats.mtimeMs}"`;
    
    return { buffer, contentType: 'image/webp', etag };
  } catch {
    return null;
  }
}

async function cacheImage(hash: string, buffer: Buffer): Promise<void> {
  try {
    await ensureCacheDir();
    const cachePath = path.join(CACHE_DIR, `${hash}.webp`);
    await fs.writeFile(cachePath, buffer);
  } catch (e) {
    console.error('[Image Proxy] Cache write failed:', e);
  }
}

async function fetchAndOptimize(url: string, size: 'full' | 'thumb'): Promise<Buffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  
  console.log('[Image Proxy] Fetching URL (length ' + url.length + '):', url.substring(0, 120));
  
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.google.com/',
      },
    });
    
    if (!response.ok) {
      console.log('[Image Proxy] Failed status:', response.status, 'for URL length:', url.length, 'ends with:', url.substring(url.length - 50));
      throw new Error(`Failed to fetch: ${response.status}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);
    
    const dimensions = size === 'thumb' 
      ? { width: 600, height: 450 }
      : { width: 1600, height: 1200 };
    
    const optimized = await sharp(inputBuffer, {
      failOnError: false,
      limitInputPixels: 268402689
    })
      .resize(dimensions.width, dimensions.height, {
        fit: size === 'thumb' ? 'cover' : 'inside',
        withoutEnlargement: true,
        position: 'centre',
      })
      .webp({
        quality: size === 'thumb' ? 75 : 90,
        effort: 4,
      })
      .toBuffer();
    
    return optimized;
  } finally {
    clearTimeout(timeout);
  }
}

export async function proxyImage(
  url: string,
  size: 'full' | 'thumb' = 'full',
  ifNoneMatch?: string
): Promise<{ buffer: Buffer; contentType: string; etag: string; notModified: boolean }> {
  const startTime = Date.now();
  metrics.totalRequests++;
  
  // Security check: validate URL and resolve DNS before processing
  const validation = await validateAndResolveUrl(url);
  if (!validation.valid) {
    throw new Error('Invalid or blocked URL');
  }
  
  const hash = hashUrl(url, size);
  
  const cached = await getCachedImage(hash);
  if (cached) {
    metrics.cacheHits++;
    metrics.totalBytesServed += cached.buffer.length;
    trackProcessingTime(Date.now() - startTime);
    
    if (ifNoneMatch && ifNoneMatch === cached.etag) {
      return { ...cached, notModified: true };
    }
    return { ...cached, notModified: false };
  }
  
  metrics.cacheMisses++;
  
  try {
    const optimized = await fetchAndOptimize(url, size);
    
    cacheImage(hash, optimized).catch(() => {});
    
    metrics.totalBytesServed += optimized.length;
    trackProcessingTime(Date.now() - startTime);
    
    const etag = `"${hash}-${Date.now()}"`;
    return {
      buffer: optimized,
      contentType: 'image/webp',
      etag,
      notModified: false,
    };
  } catch (error) {
    metrics.fetchErrors++;
    trackError(url, error instanceof Error ? error.message : 'Unknown error');
    throw error;
  }
}

export async function cleanupOldCache(): Promise<number> {
  let cleaned = 0;
  try {
    await ensureCacheDir();
    const files = await fs.readdir(CACHE_DIR);
    
    for (const file of files) {
      try {
        const filePath = path.join(CACHE_DIR, file);
        const stats = await fs.stat(filePath);
        
        if (Date.now() - stats.mtimeMs > MAX_CACHE_AGE_MS) {
          await fs.unlink(filePath);
          cleaned++;
        }
      } catch {
      }
    }
  } catch {
  }
  return cleaned;
}

export async function getCacheStats(): Promise<{ count: number; sizeBytes: number }> {
  let count = 0;
  let sizeBytes = 0;
  
  try {
    await ensureCacheDir();
    const files = await fs.readdir(CACHE_DIR);
    
    for (const file of files) {
      try {
        const stats = await fs.stat(path.join(CACHE_DIR, file));
        count++;
        sizeBytes += stats.size;
      } catch {
      }
    }
  } catch {
  }
  
  return { count, sizeBytes };
}
