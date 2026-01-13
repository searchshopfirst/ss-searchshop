import sharp from 'sharp';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const BACKGROUND_COLOR = '#FDFDFD';

const vehicleImages = [
  'Class C_1763951182106.png',
  'c85aa39f-7d78-408a-bee4-2c41440dbfe6_1762606744547.png',
  '99dde7b2-b9f1-4647-8fde-32722b921b33_1762606759041.png',
  '4c6947cb-2505-4690-ab90-be75d1750494_1762606695691.png',
  'ChatGPT Image Nov 8, 2025, 07_23_06 AM_1762606711303.png',
  'f0b20e50-bf60-49d9-a727-59d518980c18_1762606795065.png'
];

async function addBackgroundToImage(filename: string) {
  const inputPath = join(process.cwd(), 'attached_assets', filename);
  
  if (!existsSync(inputPath)) {
    console.log(`⚠️  Skipping ${filename} - file not found`);
    return;
  }

  console.log(`\n📷 Processing: ${filename}`);
  
  try {
    const imageBuffer = readFileSync(inputPath);
    const image = sharp(imageBuffer);
    const metadata = await image.metadata();
    
    console.log(`   Original size: ${metadata.width}x${metadata.height}`);
    
    // Create a solid background in #FDFDFD
    const background = sharp({
      create: {
        width: metadata.width!,
        height: metadata.height!,
        channels: 3,
        background: BACKGROUND_COLOR
      }
    });
    
    // Composite the original image on top of the background
    const processedBuffer = await background
      .composite([{
        input: imageBuffer,
        top: 0,
        left: 0
      }])
      .png()
      .toBuffer();
    
    // Save back to attached_assets
    writeFileSync(inputPath, processedBuffer);
    
    console.log(`   ✅ Added #FDFDFD background`);
    console.log(`   📦 File size: ${(processedBuffer.length / 1024).toFixed(2)} KB`);
    
  } catch (error) {
    console.error(`   ❌ Error processing ${filename}:`, error);
  }
}

async function processAllImages() {
  console.log('🎨 Adding #FDFDFD background to vehicle images...\n');
  console.log(`Background color: ${BACKGROUND_COLOR}`);
  
  for (const filename of vehicleImages) {
    await addBackgroundToImage(filename);
  }
  
  console.log('\n✨ All images processed successfully!');
}

processAllImages().catch(console.error);
