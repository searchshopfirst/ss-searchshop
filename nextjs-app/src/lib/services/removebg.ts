/**
 * Remove.bg API utility for background removal
 */

const REMOVEBG_API_KEY = process.env.REMOVEBG_API_KEY;

export interface RemoveBgOptions {
  type?: "auto" | "person" | "product" | "car";
  format?: "PNG" | "ZIP" | "JPG";
  quality?: "preview" | "small" | "regular" | "high" | "full";
}

/**
 * Remove background from an image URL
 * @param imageUrl - URL of the image to process
 * @param options - Processing options
 * @returns Promise with the image data (PNG by default)
 */
export async function removeBackground(
  imageUrl: string,
  options: RemoveBgOptions = {}
): Promise<Buffer> {
  if (!REMOVEBG_API_KEY) {
    throw new Error("REMOVEBG_API_KEY environment variable is not set");
  }

  const formData = new FormData();
  formData.append("image_url", imageUrl);
  formData.append("type", options.type || "auto");
  formData.append("format", options.format || "PNG");
  
  if (options.quality) {
    formData.append("quality", options.quality);
  }

  const response = await fetch("https://api.remove.bg/v1.0/removebg", {
    method: "POST",
    headers: {
      "X-API-Key": REMOVEBG_API_KEY,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Remove.bg API error: ${response.status} - ${error}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

/**
 * Remove background and return base64 encoded data URL
 */
export async function removeBackgroundDataUrl(
  imageUrl: string,
  options: RemoveBgOptions = {}
): Promise<string> {
  const buffer = await removeBackground(imageUrl, options);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

/**
 * Remove background from a local file path and save result
 */
export async function removeBackgroundFile(
  inputPath: string,
  outputPath: string,
  options: RemoveBgOptions = {}
): Promise<void> {
  const fs = await import("fs/promises");
  const path = await import("path");

  // Read file and convert to base64
  const fileBuffer = await fs.readFile(inputPath);
  const base64Data = fileBuffer.toString("base64");

  if (!REMOVEBG_API_KEY) {
    throw new Error("REMOVEBG_API_KEY environment variable is not set");
  }

  const formData = new FormData();
  formData.append("image_file", new Blob([fileBuffer]));
  formData.append("type", options.type || "auto");
  formData.append("format", options.format || "PNG");

  if (options.quality) {
    formData.append("quality", options.quality);
  }

  const response = await fetch("https://api.remove.bg/v1.0/removebg", {
    method: "POST",
    headers: {
      "X-API-Key": REMOVEBG_API_KEY,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Remove.bg API error: ${response.status} - ${error}`);
  }

  const result = await response.arrayBuffer();
  await fs.writeFile(outputPath, Buffer.from(result));
}
