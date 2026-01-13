import sharp from 'sharp';
import path from 'path';
import fs from 'fs/promises';

export interface ImageOptimizationOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'jpeg' | 'webp' | 'png';
  generateThumbnail?: boolean;
  thumbnailWidth?: number;
  thumbnailHeight?: number;
}

const DEFAULT_OPTIONS: ImageOptimizationOptions = {
  maxWidth: 1920,
  maxHeight: 1080,
  quality: 92,
  format: 'jpeg',
  generateThumbnail: true,
  thumbnailWidth: 600,
  thumbnailHeight: 450,
};

/**
 * Optimized image processing with Sharp
 * - Generates main image and optional thumbnail
 * - Uses progressive encoding for better perceived load time
 * - Strips metadata to reduce file size
 * - Optimized compression settings
 */
export async function processVehicleImage(
  inputBuffer: Buffer,
  outputPath: string,
  options: ImageOptimizationOptions = {}
): Promise<{ mainPath: string; thumbnailPath?: string }> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  // Ensure output directory exists
  const outputDir = path.dirname(outputPath);
  await fs.mkdir(outputDir, { recursive: true });
  
  // Process main image with optimizations
  const mainImage = sharp(inputBuffer, {
    failOnError: false, // Don't fail on corrupt EXIF data
    limitInputPixels: 268402689 // Limit to ~16k x 16k max
  });
  
  // Get metadata to avoid unnecessary upscaling
  const metadata = await mainImage.metadata();
  
  // Only resize if image is larger than max dimensions
  const shouldResize = 
    (metadata.width && metadata.width > opts.maxWidth!) ||
    (metadata.height && metadata.height > opts.maxHeight!);
  
  let processedImage = mainImage;
  
  if (shouldResize) {
    processedImage = processedImage.resize(opts.maxWidth, opts.maxHeight, {
      fit: 'inside',
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3 // High-quality resampling
    });
  }
  
  // Apply format-specific optimizations
  if (opts.format === 'jpeg') {
    processedImage = processedImage.jpeg({
      quality: opts.quality,
      progressive: true, // Progressive loading
      mozjpeg: true, // Use mozjpeg for better compression
      chromaSubsampling: '4:2:0' // Standard chroma subsampling
    });
  } else if (opts.format === 'webp') {
    processedImage = processedImage.webp({
      quality: opts.quality,
      effort: 4, // Balanced effort level (0-6, 4 is good balance)
    });
  } else if (opts.format === 'png') {
    processedImage = processedImage.png({
      quality: opts.quality,
      compressionLevel: 9,
      adaptiveFiltering: true
    });
  }
  
  // Strip EXIF data to reduce file size
  processedImage = processedImage.rotate(); // Auto-rotate based on EXIF
  
  // Save main image
  const ext = opts.format === 'jpeg' ? '.jpg' : `.${opts.format}`;
  const mainPath = outputPath.replace(/\.[^.]+$/, ext);
  await processedImage.toFile(mainPath);
  
  // Generate thumbnail if requested
  let thumbnailPath: string | undefined;
  if (opts.generateThumbnail) {
    const thumbnailName = path.basename(mainPath, ext) + '_thumb' + ext;
    thumbnailPath = path.join(path.dirname(mainPath), thumbnailName);
    
    await sharp(inputBuffer)
      .resize(opts.thumbnailWidth, opts.thumbnailHeight, {
        fit: 'cover', // Fill the dimensions, cropping as needed
        position: 'centre',
        kernel: sharp.kernel.lanczos3
      })
      .jpeg({
        quality: opts.quality!, // Same quality as main image
        progressive: true,
        mozjpeg: true
      })
      .toFile(thumbnailPath);
  }
  
  return { mainPath, thumbnailPath };
}

/**
 * Batch process multiple images with concurrency control
 */
export async function processImageBatch(
  images: Array<{ buffer: Buffer; outputPath: string; options?: ImageOptimizationOptions }>,
  concurrency: number = 3
): Promise<Array<{ mainPath: string; thumbnailPath?: string }>> {
  const results: Array<{ mainPath: string; thumbnailPath?: string }> = [];
  
  // Process in batches to avoid overwhelming the system
  for (let i = 0; i < images.length; i += concurrency) {
    const batch = images.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(img => processVehicleImage(img.buffer, img.outputPath, img.options))
    );
    results.push(...batchResults);
  }
  
  return results;
}
