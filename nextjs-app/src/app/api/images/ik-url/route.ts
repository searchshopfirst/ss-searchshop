import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { LRUCache } from 'lru-cache';
import { imagekit, isImageKitConfigured, urlTtlSeconds } from '@/lib/imagekit';
import { validateImageUrl, imageKey, generateVersionString, initializeHostCache } from '@/lib/imagePolicy';
import { isValidPreset, getTransform, type ImagePreset } from '@/lib/imagekitPresets';

initializeHostCache().catch(err => 
  console.error('[ik-url] Failed to initialize host cache:', err)
);

const rateLimitCache = new LRUCache<string, number>({
  max: 10000,
  ttl: 60 * 1000,
});

const RATE_LIMIT_MAX = 100;

const signedUrlCache = new LRUCache<string, SignedUrlResponse>({
  max: 10000,
  ttl: (urlTtlSeconds - 120) * 1000,
});

interface SignedUrlResponse {
  url: string;
  imageKey: string;
  normalizedUrl: string;
  version: string;
  preset: ImagePreset;
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }
  return 'unknown';
}

function checkRateLimit(ip: string): boolean {
  const current = rateLimitCache.get(ip) || 0;
  if (current >= RATE_LIMIT_MAX) {
    return false;
  }
  rateLimitCache.set(ip, current + 1);
  return true;
}

function generateCacheKey(normalizedUrl: string, preset: string, version: string): string {
  const input = `${normalizedUrl}:${preset}:${version}`;
  return crypto.createHash('sha1').update(input).digest('hex');
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  
  if (!checkRateLimit(clientIp)) {
    console.warn(`[ik-url] Rate limit exceeded for IP: ${clientIp}`);
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please try again later.' },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const { originalUrl, preset, version: requestVersion } = body;

    if (!originalUrl || typeof originalUrl !== 'string') {
      return NextResponse.json(
        { error: 'Missing required field: originalUrl' },
        { status: 400 }
      );
    }

    if (!preset || typeof preset !== 'string') {
      return NextResponse.json(
        { error: 'Missing required field: preset' },
        { status: 400 }
      );
    }

    if (!isValidPreset(preset)) {
      return NextResponse.json(
        { error: `Invalid preset. Must be one of: thumb, grid, detail, zoom` },
        { status: 400 }
      );
    }

    const validation = validateImageUrl(originalUrl);
    
    if (!validation.valid) {
      console.warn(`[ik-url] Blocked URL from IP ${clientIp}: ${originalUrl} - ${validation.error}`);
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    const normalizedUrl = validation.parsed!.normalized;
    const imgKey = imageKey(normalizedUrl);
    const version = requestVersion || generateVersionString();

    const cacheKey = generateCacheKey(normalizedUrl, preset, version);
    const cached = signedUrlCache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    if (!isImageKitConfigured()) {
      const response: SignedUrlResponse = {
        url: originalUrl,
        imageKey: imgKey,
        normalizedUrl,
        version,
        preset,
      };
      return NextResponse.json(response);
    }

    const transformation = getTransform(preset);
    const expireSeconds = Math.floor(Date.now() / 1000) + urlTtlSeconds;

    let signedUrl: string;
    try {
      signedUrl = imagekit.url({
        path: normalizedUrl,
        transformation,
        signed: true,
        expireSeconds,
      });
    } catch (error) {
      console.error(`[ik-url] Failed to generate signed URL for: ${normalizedUrl}`, error);
      return NextResponse.json(
        { error: 'Failed to generate image URL' },
        { status: 500 }
      );
    }

    const response: SignedUrlResponse = {
      url: signedUrl,
      imageKey: imgKey,
      normalizedUrl,
      version,
      preset,
    };

    signedUrlCache.set(cacheKey, response);

    return NextResponse.json(response);
  } catch (error) {
    console.error('[ik-url] Request processing error:', error);
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: 'Method not allowed. Use POST.' },
    { status: 405 }
  );
}
