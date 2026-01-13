import sharp from 'sharp';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';

const REMOVEBG_API_KEY = process.env.REMOVEBG_API_KEY;

interface ImageToProcess {
  inputPath: string;
  outputPath: string;
  name: string;
}

const images: ImageToProcess[] = [
  {
    name: 'RV (Class C)',
    inputPath: 'attached_assets/Class C_1763951182106.png',
    outputPath: 'attached_assets/Class C_1763951182106_fcfcfc.png'
  },
  {
    name: 'Motorcycle',
    inputPath: 'attached_assets/Motorcycle_1763953976441.png',
    outputPath: 'attached_assets/Motorcycle_1763953976441_fcfcfc.png'
  },
  {
    name: 'Pontoon Boat',
    inputPath: 'attached_assets/Pontoon_1763954202386.png',
    outputPath: 'attached_assets/Pontoon_1763954202386_fcfcfc.png'
  },
  {
    name: 'ATV',
    inputPath: 'attached_assets/4c6947cb-2505-4690-ab90-be75d1750494_1762606695691.png',
    outputPath: 'attached_assets/4c6947cb-2505-4690-ab90-be75d1750494_1762606695691_fcfcfc.png'
  },
  {
    name: 'Auto',
    inputPath: 'attached_assets/ChatGPT Image Nov 8, 2025, 07_23_06 AM_1762606711303.png',
    outputPath: 'attached_assets/ChatGPT Image Nov 8, 2025, 07_23_06 AM_1762606711303_fcfcfc.png'
  },
  {
    name: 'Snowmobile',
    inputPath: 'attached_assets/f0b20e50-bf60-49d9-a727-59d518980c18_1762606795065.png',
    outputPath: 'attached_assets/f0b20e50-bf60-49d9-a727-59d518980c18_1762606795065_fcfcfc.png'
  }
];

async function processImage(image: ImageToProcess): Promise<void> {
  console.log(`\nProcessing ${image.name}...`);
  
  if (!fs.existsSync(image.inputPath)) {
    console.log(`⚠️  Skipping ${image.name} - file not found: ${image.inputPath}`);
    return;
  }

  const imageBuffer = fs.readFileSync(image.inputPath);
  
  console.log(`  Removing background...`);
  const formData = new FormData();
  formData.append('image_file', new Blob([imageBuffer]), 'image.png');
  formData.append('size', 'auto');
  
  const response = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: {
      'X-Api-Key': REMOVEBG_API_KEY!,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`remove.bg API failed for ${image.name}: ${response.statusText}`);
  }

  const removedBgBuffer = Buffer.from(await response.arrayBuffer());
  console.log(`  Adding #FCFCFC background...`);
  
  await sharp(removedBgBuffer)
    .flatten({ background: '#FCFCFC' })
    .toFile(image.outputPath);

  console.log(`  ✓ Saved to: ${image.outputPath}`);
}

async function processAllImages() {
  if (!REMOVEBG_API_KEY) {
    console.error('REMOVEBG_API_KEY not found');
    process.exit(1);
  }

  console.log('Processing all vehicle images with #FCFCFC background...\n');
  
  for (const image of images) {
    await processImage(image);
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n✅ All images processed!');
}

processAllImages().catch(console.error);
