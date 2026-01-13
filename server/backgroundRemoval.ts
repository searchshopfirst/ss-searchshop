import sharp from 'sharp';

export interface BackgroundRemovalResult {
  imageData: Buffer;
  mimeType: string;
}

export interface VehicleMetadata {
  length?: number; // Vehicle length in feet
  type?: string; // RV type
}

/**
 * Extract vehicle length from model name
 * Common patterns: "Reflection 297RSTS" → 30ft, "Imagine 2970RL" → 30ft, "Solitude 310GK" → 31ft
 */
export function extractLengthFromModelName(modelName: string): number | undefined {
  if (!modelName) return undefined;
  
  // Pattern 1: 3 or 4-digit number (e.g., "297RSTS", "2970RL", "Reflection 297", "Imagine 2970")
  // First digit is tens of feet, next 2 digits are approximate additional feet
  // Avoid matching years (19xx or 20xx)
  const match3or4Digit = modelName.match(/\b(\d{3,4})(?:[A-Z]{2,}|\b)/g);
  if (match3or4Digit) {
    // Filter out years and find the first valid length
    for (const match of match3or4Digit) {
      const num = match.match(/\d{3,4}/)?.[0];
      if (!num) continue;
      
      // Skip years (1900-2099)
      const numVal = parseInt(num);
      if (numVal >= 1900 && numVal <= 2099) continue;
      
      const tensDigit = parseInt(num[0]);
      const onesDigits = parseInt(num.substring(1, 3));
      // Convert: 297 → 29.7 → round to 30ft, 2970 → 29.7 → round to 30ft, 310 → 31.0 → round to 31ft
      return Math.round(tensDigit * 10 + onesDigits / 10);
    }
  }
  
  // Pattern 2: 2-digit number followed by letters (e.g., "25RKS" → 25ft)
  const match2Digit = modelName.match(/\b(\d{2})[A-Z]+\b/);
  if (match2Digit) {
    return parseInt(match2Digit[1]);
  }
  
  return undefined;
}

/**
 * Normalize vehicle image size using real-world vehicle dimensions
 * This preserves relative real-world sizes (longer RVs appear proportionally larger)
 * @param imageBuffer - Buffer containing the background-removed PNG
 * @param metadata - Optional vehicle metadata (length, type) for accurate scaling
 * @returns Buffer containing the normalized image with consistent sizing
 */
async function normalizeVehicleSize(imageBuffer: Buffer, vehicleMetadata?: VehicleMetadata): Promise<Buffer> {
  const image = sharp(imageBuffer);
  const imageMetadata = await image.metadata();
  
  // Target canvas size (16:9 aspect ratio for consistency)
  const TARGET_WIDTH = 1600;
  const TARGET_HEIGHT = 900;
  
  // Trim transparent edges to find actual vehicle bounds
  const trimmed = await image.trim().toBuffer({ resolveWithObject: true });
  const vehicleWidth = trimmed.info.width;
  const vehicleHeight = trimmed.info.height;
  
  // Calculate aspect ratio to understand vehicle proportions
  const aspectRatio = vehicleWidth / vehicleHeight;
  
  // SMART SCALING ALGORITHM using real-world vehicle length if available
  let scale: number;
  
  if (vehicleMetadata?.length && vehicleMetadata.length > 0) {
    // WE HAVE REAL-WORLD DATA! Use it to scale proportionally
    // Reference: A typical 30-foot RV should take up about 70% of canvas width
    const REFERENCE_LENGTH_FT = 30;
    const REFERENCE_WIDTH_PERCENT = 0.70;
    
    // Calculate how big this vehicle should be relative to our reference
    const lengthRatio = vehicleMetadata.length / REFERENCE_LENGTH_FT;
    const targetWidth = TARGET_WIDTH * REFERENCE_WIDTH_PERCENT * lengthRatio;
    
    // Scale based on target width (which is derived from real-world length)
    scale = targetWidth / vehicleWidth;
    
    console.log(`  📏 Using vehicle length: ${vehicleMetadata.length}ft (scale: ${scale.toFixed(3)})`);
  } else {
    // NO LENGTH DATA - fall back to height-based scaling
    // Most RVs are 10-13 feet tall, so this gives reasonable consistency
    const targetVehicleHeight = TARGET_HEIGHT * 0.60;
    scale = targetVehicleHeight / vehicleHeight;
    
    console.log(`  📏 No length data, using height-based scaling (scale: ${scale.toFixed(3)})`);
  }
  
  // Calculate final dimensions maintaining aspect ratio
  let finalWidth = Math.round(vehicleWidth * scale);
  let finalHeight = Math.round(vehicleHeight * scale);
  
  // Safety check: if width exceeds canvas, scale down proportionally
  const maxWidth = TARGET_WIDTH * 0.95;
  if (finalWidth > maxWidth) {
    const widthScale = maxWidth / finalWidth;
    finalWidth = Math.round(finalWidth * widthScale);
    finalHeight = Math.round(finalHeight * widthScale);
  }
  
  const resizedVehicle = await sharp(trimmed.data)
    .resize(finalWidth, finalHeight, {
      fit: 'inside',
      withoutEnlargement: false
    })
    .toBuffer();
  
  // Center the vehicle on a transparent canvas
  const paddingLeft = Math.round((TARGET_WIDTH - finalWidth) / 2);
  const paddingTop = Math.round((TARGET_HEIGHT - finalHeight) / 2);
  
  const normalized = await sharp({
    create: {
      width: TARGET_WIDTH,
      height: TARGET_HEIGHT,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    }
  })
  .composite([{
    input: resizedVehicle,
    left: paddingLeft,
    top: paddingTop
  }])
  .png()
  .toBuffer();
  
  return normalized;
}

/**
 * Remove background from an image using remove.bg API
 * @param imageUrl - URL of the image to process
 * @param metadata - Optional vehicle metadata (length, type) for accurate scaling
 * @returns Buffer containing the processed image with transparent background and normalized sizing
 */
export async function removeBackground(
  imageUrl: string,
  metadata?: VehicleMetadata
): Promise<BackgroundRemovalResult> {
  const apiKey = process.env.REMOVEBG_API_KEY;
  
  if (!apiKey) {
    throw new Error("REMOVEBG_API_KEY environment variable not set");
  }

  const formData = new FormData();
  formData.append("image_url", imageUrl);
  formData.append("size", "auto");
  formData.append("type", "car");
  formData.append("type_level", "1");
  formData.append("format", "png");

  const response = await fetch("https://api.remove.bg/v1.0/removebg", {
    method: "POST",
    headers: {
      "X-Api-Key": apiKey,
    },
    body: formData as any,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `remove.bg API error: ${response.status} - ${errorText}`
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const rawImageData = Buffer.from(arrayBuffer);
  
  // Normalize the image size using real-world vehicle data if available
  const normalizedImageData = await normalizeVehicleSize(rawImageData, metadata);

  return {
    imageData: normalizedImageData,
    mimeType: "image/png", // remove.bg always returns PNG
  };
}
