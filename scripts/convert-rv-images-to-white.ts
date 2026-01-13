import sharp from 'sharp';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const rvTypeImages = [
  'ChatGPT Image Nov 7, 2025, 11_19_27 PM_1762575577337.png', // Class A
  'ChatGPT Image Nov 7, 2025, 11_23_33 PM_1762576641542.png', // Class B
  'ChatGPT Image Nov 7, 2025, 11_40_35 PM_1762578641782.png', // Class B+
  'ChatGPT Image Nov 7, 2025, 11_35_04 PM_1762576513255.png', // Fifth Wheel
  'ChatGPT Image Nov 7, 2025, 11_21_13 PM_1762575684377.png', // Class C
  'ChatGPT Image Nov 7, 2025, 11_22_42 PM_1762575778292.png', // Travel Trailer
  'ChatGPT Image Nov 8, 2025, 07_14_59 AM_1762606430796.png', // Pop-up Camper
  'ChatGPT Image Nov 7, 2025, 11_26_38 PM_1762576005225.png', // Park Model
  'ChatGPT Image Nov 7, 2025, 11_36_38 PM_1762576613156.png', // Teardrop
  'ChatGPT Image Nov 7, 2025, 11_38_20 PM_1762576707933.png', // Truck Camper
  'ChatGPT Image Nov 8, 2025, 07_03_38 AM (1)_1762605802425.png', // Toy Hauler
  'ChatGPT Image Nov 8, 2025, 07_11_56 AM_1762606389408.png', // Expandable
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
  console.log('║  Converting RV Type Images - Gray to White     ║');
  console.log('╚════════════════════════════════════════════════╝');
  
  for (const image of rvTypeImages) {
    await convertGrayToWhite(image);
  }
  
  console.log('\n✨ All RV type images processed!\n');
}

main().catch(console.error);
