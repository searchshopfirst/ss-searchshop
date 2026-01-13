import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';

async function removeBackgroundFromFile(inputPath: string, outputPath: string) {
  const apiKey = process.env.REMOVEBG_API_KEY;
  
  if (!apiKey) {
    throw new Error("REMOVEBG_API_KEY environment variable not set");
  }

  console.log(`Processing: ${inputPath}`);
  
  // Read the image file
  const imageBuffer = readFileSync(inputPath);
  
  // Create FormData with the image file
  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: 'image/png' });
  formData.append("image_file", blob, "snowmobile.png");
  formData.append("size", "auto");
  formData.append("format", "png");

  console.log("Calling remove.bg API...");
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
  const processedBuffer = Buffer.from(arrayBuffer);
  
  console.log("Background removed successfully!");
  console.log(`Saving to: ${outputPath}`);
  
  // Save the processed image
  writeFileSync(outputPath, processedBuffer);
  
  console.log("✅ Done! Background removed from snowmobile image.");
}

const inputPath = join(process.cwd(), 'attached_assets', 'Gemini_Generated_Image_wx88d3wx88d3wx88_1762577710935.png');
const outputPath = join(process.cwd(), 'attached_assets', 'snowmobile-no-bg.png');

removeBackgroundFromFile(inputPath, outputPath).catch(console.error);
