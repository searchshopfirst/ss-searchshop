import ImageKit from 'imagekit';
import { LRUCache } from 'lru-cache';

const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;

if (!publicKey || !privateKey || !urlEndpoint) {
  console.warn('[ImageKit] Missing required environment variables. ImageKit features will be disabled.');
}

export const imagekit = new ImageKit({
  publicKey: publicKey || '',
  privateKey: privateKey || '',
  urlEndpoint: urlEndpoint || '',
});

export const urlTtlSeconds = parseInt(process.env.IMAGEKIT_URL_TTL_SECONDS || '3600', 10);

const signedUrlCache = new LRUCache<string, string>({
  max: 5000,
  ttl: (urlTtlSeconds - 60) * 1000,
});

export interface TransformOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'auto' | 'webp' | 'jpg' | 'png' | 'avif';
  crop?: 'maintain_ratio' | 'force' | 'at_max' | 'at_least';
  focus?: 'center' | 'top' | 'left' | 'bottom' | 'right' | 'auto' | 'face';
  blur?: number;
  effectGray?: boolean;
}

function buildTransformationArray(options: TransformOptions): Array<{ [key: string]: string | number | boolean }> {
  const transforms: Array<{ [key: string]: string | number | boolean }> = [];
  
  const mainTransform: { [key: string]: string | number | boolean } = {};
  
  if (options.width) mainTransform.width = options.width;
  if (options.height) mainTransform.height = options.height;
  if (options.quality) mainTransform.quality = options.quality;
  if (options.format) mainTransform.format = options.format;
  if (options.crop) mainTransform.crop = options.crop;
  if (options.focus) mainTransform.focus = options.focus;
  if (options.blur) mainTransform.blur = options.blur;
  if (options.effectGray) mainTransform.effectGray = true;
  
  if (Object.keys(mainTransform).length > 0) {
    transforms.push(mainTransform);
  }
  
  return transforms;
}

export function getProxiedImageUrl(
  remoteUrl: string,
  options: TransformOptions = {},
  version?: string
): string {
  if (!urlEndpoint) {
    return remoteUrl;
  }

  const cacheKey = `${remoteUrl}:${JSON.stringify(options)}:${version || ''}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const transformation = buildTransformationArray({
    format: 'auto',
    quality: 80,
    ...options,
  });

  const queryParams: Record<string, string> = {};
  if (version) {
    queryParams['v'] = version;
  }

  const proxiedUrl = imagekit.url({
    path: remoteUrl,
    transformation,
    queryParameters: queryParams,
  });

  signedUrlCache.set(cacheKey, proxiedUrl);
  return proxiedUrl;
}

export function getSignedProxiedUrl(
  remoteUrl: string,
  options: TransformOptions = {},
  version?: string
): string {
  if (!urlEndpoint || !privateKey) {
    return remoteUrl;
  }

  const cacheKey = `signed:${remoteUrl}:${JSON.stringify(options)}:${version || ''}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const transformation = buildTransformationArray({
    format: 'auto',
    quality: 80,
    ...options,
  });

  const expireSeconds = Math.floor(Date.now() / 1000) + urlTtlSeconds;

  const signedUrl = imagekit.url({
    path: remoteUrl,
    transformation,
    signed: true,
    expireSeconds,
  });

  signedUrlCache.set(cacheKey, signedUrl);
  return signedUrl;
}

export function clearUrlCache(): void {
  signedUrlCache.clear();
}

export function getUrlCacheStats(): { size: number; max: number } {
  return {
    size: signedUrlCache.size,
    max: 5000,
  };
}

export function isImageKitConfigured(): boolean {
  return !!(publicKey && privateKey && urlEndpoint);
}
