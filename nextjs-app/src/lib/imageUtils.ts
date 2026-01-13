const IMAGEKIT_ENDPOINT = 'https://ik.imagekit.io/searchshop';

export const isValidImageUrl = (url: string | null | undefined): boolean => {
  if (!url || typeof url !== 'string') return false;
  if (url.trim() === '') return false;
  if (url === 'undefined' || url === 'null') return false;
  if (url.includes('via.placeholder.com') || url.includes('placeholder.com')) return false;
  if (url.includes('[object Object]')) return false;
  if (url.toLowerCase().includes('notfound.jpg')) return false;
  return true;
};

export type ImageSize = 'thumbnail' | 'card' | 'large' | 'full' | 'lqip' | 'collection';

const sizeTransforms: Record<ImageSize, string> = {
  lqip: 'tr:w-20,h-15,q-20,bl-10,f-auto', 
  collection: 'tr:w-320,h-320,fo-auto,f-auto', 
  thumbnail: 'tr:w-400,h-300,f-auto',
  card: 'tr:w-800,h-600,f-auto', 
  large: 'tr:w-1400,f-auto', 
  full: 'tr:w-2000,f-auto', 
};

export const getOptimizedImageUrl = (
  url: string | null | undefined, 
  size: ImageSize = 'card'
): string => {
  if (!isValidImageUrl(url)) return '';
  
  // Skip transformation for local/relative URLs and data URIs
  // ImageKit cannot fetch from local relative paths
  if (url!.startsWith('/') || url!.startsWith('data:')) {
    return url!;
  }
  
  const transform = sizeTransforms[size];
  
  // Already an ImageKit URL - add/update transformations
  if (url!.includes('ik.imagekit.io')) {
    // If it already has transformations, return as-is
    if (url!.includes('/tr:')) {
      return url!;
    }
    // Add transformations
    const parts = url!.split('ik.imagekit.io/searchshop/');
    if (parts.length === 2) {
      return `${IMAGEKIT_ENDPOINT}/${transform}/${parts[1]}`;
    }
    return url!;
  }
  
  // External URL - use ImageKit URL fetch for CDN delivery and optimization
  return `${IMAGEKIT_ENDPOINT}/${transform}/${url}`;
};

// Vertical-specific fallback images hosted on ImageKit
export const verticalFallbacks: Record<string, string> = {
  rv: `${IMAGEKIT_ENDPOINT}/tr:w-400,q-80,f-auto/rv-types/rv-class-a-white.png`,
  boat: `${IMAGEKIT_ENDPOINT}/tr:w-400,q-80,f-auto/boat-types/boat-center-console-white.png`,
  cycle: `${IMAGEKIT_ENDPOINT}/tr:w-400,q-80,f-auto/cycle-types/cycle-cruiser-white.png`,
  atv: `${IMAGEKIT_ENDPOINT}/tr:w-400,q-80,f-auto/atv-types/atv-utility-white.png`,
  auto: `${IMAGEKIT_ENDPOINT}/tr:w-400,q-80,f-auto/auto-types/auto-sedan-white.png`,
  snowmobile: `${IMAGEKIT_ENDPOINT}/tr:w-400,q-80,f-auto/snowmobile-types/snowmobile-trail-white.png`,
};

export const getFallbackImage = (vertical: string = 'rv'): string => {
  return verticalFallbacks[vertical] || verticalFallbacks.rv;
};

export const getResponsiveImageSrcSet = (url: string | null | undefined): string => {
  if (!isValidImageUrl(url)) return '';
  
  const widths = [320, 480, 640, 800, 1200];
  const srcset = widths.map(w => {
    const transform = `tr:w-${w},q-75,f-auto`;
    
    if (url!.includes('ik.imagekit.io')) {
      if (url!.includes('/tr:')) return '';
      const parts = url!.split('ik.imagekit.io/searchshop/');
      if (parts.length === 2) {
        return `${IMAGEKIT_ENDPOINT}/${transform}/${parts[1]} ${w}w`;
      }
      return '';
    }
    
    return `${IMAGEKIT_ENDPOINT}/${transform}/${url} ${w}w`;
  }).filter(Boolean).join(', ');
  
  return srcset;
};

export const getImageSizes = (): string => {
  return '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw';
};

export const preloadImage = (url: string | null | undefined): void => {
  if (!isValidImageUrl(url)) return;
  
  const optimizedUrl = getOptimizedImageUrl(url, 'card');
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = optimizedUrl;
  link.setAttribute('fetchpriority', 'high');
  document.head.appendChild(link);
};
