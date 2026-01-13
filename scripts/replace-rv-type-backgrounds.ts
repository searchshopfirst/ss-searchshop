import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'fs';

const images = [
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_19_27 PM_1762575577337.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_23_33 PM_1762576641542.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_40_35 PM_1762578641782.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_35_04 PM_1762576513255.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_21_13 PM_1762575684377.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_22_42 PM_1762575778292.png',
  'attached_assets/ChatGPT Image Nov 8, 2025, 07_14_59 AM_1762606430796.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_26_38 PM_1762576005225.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_36_38 PM_1762576613156.png',
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_38_20 PM_1762576707933.png',
  'attached_assets/ChatGPT Image Nov 8, 2025, 07_03_38 AM (1)_1762605802425.png',
  'attached_assets/ChatGPT Image Nov 8, 2025, 07_11_56 AM_1762606389408.png'
];

async function replaceWhiteBackground(imagePath: string) {
  try {
    const { data, info } = await sharp(imagePath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Replace white/near-white pixels with #F6F6F6 (246, 246, 246)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      
      // If pixel is white or very close to white (240-255 range)
      if (r >= 240 && g >= 240 && b >= 240) {
        data[i] = 246;     // R
        data[i + 1] = 246; // G
        data[i + 2] = 246; // B
      }
    }

    // Write the modified image back
    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4
      }
    })
      .png()
      .toFile(imagePath + '.new');

    // Replace original
    const newData = readFileSync(imagePath + '.new');
    writeFileSync(imagePath, newData);
    
    console.log(`✅ Replaced white background: ${imagePath}`);
  } catch (error: any) {
    console.error(`❌ Error processing ${imagePath}:`, error.message);
  }
}

async function main() {
  for (const img of images) {
    await replaceWhiteBackground(img);
  }
  console.log('\n✅ All RV type images processed - white backgrounds replaced with #F6F6F6!');
}

main();
