import sharp from 'sharp';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const images = [
  'ChatGPT Image Nov 7, 2025, 11_21_13 PM_1762606781913.png', // RV
  'c85aa39f-7d78-408a-bee4-2c41440dbfe6_1762606744547.png', // Boat
  '99dde7b2-b9f1-4647-8fde-32722b921b33_1762606759041.png', // Cycle
  '4c6947cb-2505-4690-ab90-be75d1750494_1762606695691.png', // ATV
  'ChatGPT Image Nov 8, 2025, 07_23_06 AM_1762606711303.png', // Auto
  'f0b20e50-bf60-49d9-a727-59d518980c18_1762606795065.png', // Snowmobile
];

async function convertGrayToWhite(imagePath: string) {
  try {
    const fullPath = join(__dirname, '..', 'attached_assets', imagePath);
    
    if (!fs.existsSync(fullPath)) {
      console.log(`⚠️  Skipping ${imagePath} - file not found`);
      return;
    }

    console.log(`\n📸 Processing: ${imagePath}`);
    
    // Read the image
    const image = sharp(fullPath);
    const metadata = await image.metadata();
    
    console.log(`   Size: ${metadata.width}x${metadata.height}`);
    
    // Get raw pixel data
    const { data, info } = await image
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    // Process pixels - replace gray backgrounds with white
    // Gray backgrounds typically have RGB values around 240-250 (light gray)
    const pixelCount = info.width * info.height;
    let changedPixels = 0;
    
    for (let i = 0; i < pixelCount; i++) {
      const offset = i * info.channels;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      const a = data[offset + 3];
      
      // Detect light gray backgrounds (RGB values between 235-255, all similar)
      const isLightGray = (
        r >= 235 && g >= 235 && b >= 235 &&
        Math.abs(r - g) <= 15 && 
        Math.abs(r - b) <= 15 && 
        Math.abs(g - b) <= 15 &&
        a > 200 // Not transparent
      );
      
      if (isLightGray) {
        data[offset] = 255;     // R
        data[offset + 1] = 255; // G
        data[offset + 2] = 255; // B
        data[offset + 3] = 255; // A (fully opaque)
        changedPixels++;
      }
    }
    
    console.log(`   Changed ${changedPixels.toLocaleString()} pixels (${((changedPixels / pixelCount) * 100).toFixed(2)}%)`);
    
    // Save the modified image
    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: info.channels
      }
    })
      .png()
      .toFile(fullPath);
    
    console.log(`   ✅ Saved: ${imagePath}`);
    
  } catch (error) {
    console.error(`   ❌ Error processing ${imagePath}:`, error);
  }
}

async function main() {
  console.log('╔════════════════════════════════════════════════╗');
  console.log('║  Converting Gray Backgrounds to White          ║');
  console.log('╚════════════════════════════════════════════════╝');
  
  for (const image of images) {
    await convertGrayToWhite(image);
  }
  
  console.log('\n✨ All images processed!\n');
}

main().catch(console.error);
