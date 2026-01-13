export type ImagePreset = 'thumb' | 'grid' | 'detail' | 'zoom';

export interface PresetConfig {
  width: number;
  height: number;
  fit: 'crop' | 'max';
  quality: number;
}

export const PRESET_CONFIGS: Record<ImagePreset, PresetConfig> = {
  thumb: {
    width: 320,
    height: 240,
    fit: 'crop',
    quality: 80,
  },
  grid: {
    width: 640,
    height: 480,
    fit: 'crop',
    quality: 85,
  },
  detail: {
    width: 1200,
    height: 900,
    fit: 'max',
    quality: 90,
  },
  zoom: {
    width: 2000,
    height: 1500,
    fit: 'max',
    quality: 95,
  },
};

export const VALID_PRESETS = new Set<ImagePreset>(['thumb', 'grid', 'detail', 'zoom']);

export function isValidPreset(preset: string): preset is ImagePreset {
  return VALID_PRESETS.has(preset as ImagePreset);
}

export interface ImageKitTransform {
  width?: number;
  height?: number;
  crop?: string;
  cropMode?: string;
  focus?: string;
  quality?: number | string;
  format?: string;
  dpr?: string;
}

export function getTransform(preset: ImagePreset): ImageKitTransform[] {
  const config = PRESET_CONFIGS[preset];
  
  const transform: ImageKitTransform = {
    width: config.width,
    height: config.height,
    quality: 'auto',
    format: 'auto',
    dpr: 'auto',
  };

  if (config.fit === 'crop') {
    transform.crop = 'maintain_ratio';
    transform.cropMode = 'pad_resize';
    transform.focus = 'auto';
  } else {
    transform.crop = 'at_max';
  }

  return [transform];
}

export function getTransformString(preset: ImagePreset): string {
  const config = PRESET_CONFIGS[preset];
  const parts: string[] = [];

  parts.push(`w-${config.width}`);
  parts.push(`h-${config.height}`);

  if (config.fit === 'crop') {
    parts.push('c-maintain_ratio');
    parts.push('fo-auto');
  } else {
    parts.push('c-at_max');
  }

  parts.push('q-auto');
  parts.push('f-auto');
  parts.push('dpr-auto');

  return parts.join(',');
}

export function getPresetDimensions(preset: ImagePreset): { width: number; height: number } {
  const config = PRESET_CONFIGS[preset];
  return { width: config.width, height: config.height };
}
