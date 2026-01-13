import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'fs';

const images = [
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_21_13 PM_1762606781913.png',
  'attached_assets/c85aa39f-7d78-408a-bee4-2c41440dbfe6_1762606744547.png',
  'attached_assets/99dde7b2-b9f1-4647-8fde-32722b921b33_1762606759041.png',
  'attached_assets/4c6947cb-2505-4690-ab90-be75d1750494_1762606695691.png',
  'attached_assets/ChatGPT Image Nov 8, 2025, 07_23_06 AM_1762606711303.png',
  'attached_assets/f0b20e50-bf60-49d9-a727-59d518980c18_1762606795065.png'
];

async function replaceWhiteBackground(imagePath: string) {
  try {
    // Read and process the image to replace white with gray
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
        // Keep alpha as is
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
  console.log('\n✅ All images processed - white backgrounds replaced with #F6F6F6!');
}

main();
