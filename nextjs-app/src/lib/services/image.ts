const IMAGEKIT_URL_ENDPOINT = process.env.IMAGEKIT_URL_ENDPOINT || "";

export interface ImageTransformOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: "webp" | "jpg" | "png" | "auto";
  blur?: number;
  crop?: "at_max" | "at_least" | "maintain_ratio" | "force" | "pad_resize";
}

export function getOptimizedImageUrl(
  originalUrl: string,
  options: ImageTransformOptions = {}
): string {
  if (!originalUrl) {
    return "/placeholder-vehicle.jpg";
  }

  // If already an ImageKit URL, add transformations
  if (originalUrl.includes("ik.imagekit.io") || originalUrl.includes(IMAGEKIT_URL_ENDPOINT)) {
    return addImageKitTransformations(originalUrl, options);
  }

  // For external URLs, proxy through ImageKit
  if (IMAGEKIT_URL_ENDPOINT && originalUrl.startsWith("http")) {
    const encodedUrl = encodeURIComponent(originalUrl);
    const transformations = buildTransformationString(options);
    return `${IMAGEKIT_URL_ENDPOINT}/tr:${transformations}/${encodedUrl}`;
  }

  return originalUrl;
}

function addImageKitTransformations(url: string, options: ImageTransformOptions): string {
  const transformations = buildTransformationString(options);
  
  if (url.includes("/tr:")) {
    return url.replace("/tr:", `/tr:${transformations},`);
  }
  
  const parts = url.split("/");
  const lastPart = parts.pop();
  return [...parts, `tr:${transformations}`, lastPart].join("/");
}

function buildTransformationString(options: ImageTransformOptions): string {
  const transforms: string[] = [];

  if (options.width) {
    transforms.push(`w-${options.width}`);
  }

  if (options.height) {
    transforms.push(`h-${options.height}`);
  }

  if (options.quality) {
    transforms.push(`q-${options.quality}`);
  }

  if (options.format) {
    transforms.push(`f-${options.format}`);
  } else {
    transforms.push("f-webp");
  }

  if (options.blur) {
    transforms.push(`bl-${options.blur}`);
  }

  if (options.crop) {
    transforms.push(`c-${options.crop}`);
  }

  return transforms.length > 0 ? transforms.join(",") : "q-80,f-webp";
}

export function getThumbnailUrl(originalUrl: string): string {
  return getOptimizedImageUrl(originalUrl, {
    width: 400,
    height: 300,
    quality: 80,
    format: "webp",
    crop: "at_least",
  });
}

export function getFullSizeUrl(originalUrl: string): string {
  return getOptimizedImageUrl(originalUrl, {
    width: 1200,
    quality: 90,
    format: "webp",
  });
}

export function getGalleryUrl(originalUrl: string): string {
  return getOptimizedImageUrl(originalUrl, {
    width: 800,
    height: 600,
    quality: 85,
    format: "webp",
    crop: "at_least",
  });
}

export const PLACEHOLDER_IMAGES = {
  rv: "/placeholders/rv-placeholder.jpg",
  boat: "/placeholders/boat-placeholder.jpg",
  cycle: "/placeholders/cycle-placeholder.jpg",
  atv: "/placeholders/atv-placeholder.jpg",
  auto: "/placeholders/auto-placeholder.jpg",
  snowmobile: "/placeholders/snowmobile-placeholder.jpg",
};

export function getPlaceholderImage(vertical: string): string {
  return PLACEHOLDER_IMAGES[vertical as keyof typeof PLACEHOLDER_IMAGES] || "/placeholder-vehicle.jpg";
}

export function isValidImage(url: string): boolean {
  if (!url) return false;
  
  const invalidPatterns = [
    "placeholder",
    "no-image",
    "default",
    "nophoto",
    "coming-soon",
  ];
  
  const lowerUrl = url.toLowerCase();
  return !invalidPatterns.some((pattern) => lowerUrl.includes(pattern));
}

export function filterValidImages(urls: string[]): string[] {
  return urls.filter(isValidImage);
}

export function hasValidImages(urls: string[], minCount: number = 2): boolean {
  return filterValidImages(urls).length >= minCount;
}
