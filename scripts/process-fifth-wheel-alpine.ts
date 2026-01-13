import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function processFifthWheelAlpine() {
  try {
    console.log('🚐 Downloading Keystone Alpine fifth wheel image...');
    
    const imageUrl = 'https://keystonerv-prod.zaneray.com/cms/images/aDeMuidWJ-7kSp8V_Alpine_exterior_2026.png?auto=format,compress&rect=0,0,4050,2700&w=900&h=600';
    
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    console.log(`✅ Downloaded image (${(buffer.length / 1024).toFixed(2)} KB)`);
    console.log('🔄 Processing image with remove.bg...');
    
    const apiKey = process.env.REMOVEBG_API_KEY;
    if (!apiKey) {
      throw new Error("REMOVEBG_API_KEY environment variable not set");
    }

    // Use image_file_b64 instead of image_url
    const formData = new FormData();
    const base64Image = buffer.toString('base64');
    formData.append("image_file_b64", base64Image);
    formData.append("size", "auto");
    formData.append("type", "car");
    formData.append("type_level", "1");
    formData.append("format", "png");

    const removeBgResponse = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
      },
      body: formData as any,
    });

    if (!removeBgResponse.ok) {
      const errorText = await removeBgResponse.text();
      throw new Error(
        `remove.bg API error: ${removeBgResponse.status} - ${errorText}`
      );
    }

    const processedArrayBuffer = await removeBgResponse.arrayBuffer();
    const processedBuffer = Buffer.from(processedArrayBuffer);
    
    console.log(`✅ Background removed (${(processedBuffer.length / 1024).toFixed(2)} KB)`);
    
    const outputPath = path.join(__dirname, '..', 'client', 'public', 'images', 'rv-types', 'fifth-wheel.png');
    fs.writeFileSync(outputPath, processedBuffer);
    
    console.log(`✅ Saved to: ${outputPath}`);
    console.log('🎉 Fifth wheel Alpine image processed successfully!');
  } catch (error) {
    console.error('❌ Error processing fifth wheel Alpine image:', error);
    process.exit(1);
  }
}

processFifthWheelAlpine();
