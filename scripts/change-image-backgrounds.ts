import sharp from 'sharp';

const images = [
  'attached_assets/ChatGPT Image Nov 7, 2025, 11_21_13 PM_1762606781913.png',
  'attached_assets/c85aa39f-7d78-408a-bee4-2c41440dbfe6_1762606744547.png',
  'attached_assets/99dde7b2-b9f1-4647-8fde-32722b921b33_1762606759041.png',
  'attached_assets/4c6947cb-2505-4690-ab90-be75d1750494_1762606695691.png',
  'attached_assets/ChatGPT Image Nov 8, 2025, 07_23_06 AM_1762606711303.png',
  'attached_assets/f0b20e50-bf60-49d9-a727-59d518980c18_1762606795065.png'
];

async function changeBackground(imagePath: string) {
  try {
    const image = sharp(imagePath);
    const metadata = await image.metadata();
    
    if (!metadata.width || !metadata.height) {
      throw new Error('Could not get image dimensions');
    }
    
    // Create a background layer with #F6F6F6
    const background = sharp({
      create: {
        width: metadata.width,
        height: metadata.height,
        channels: 4,
        background: { r: 246, g: 246, b: 246, alpha: 1 }
      }
    });
    
    // Composite the original image on top of the gray background
    await background
      .composite([{ input: imagePath }])
      .png()
      .toFile(imagePath + '.tmp');
    
    // Replace original with processed image
    await sharp(imagePath + '.tmp')
      .png()
      .toFile(imagePath);
    
    console.log(`✅ Processed: ${imagePath}`);
  } catch (error: any) {
    console.error(`❌ Error processing ${imagePath}:`, error.message);
  }
}

async function main() {
  for (const img of images) {
    await changeBackground(img);
  }
  console.log('\n✅ All images processed!');
}

main();
