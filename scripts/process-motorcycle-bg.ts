import sharp from 'sharp';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';

const REMOVEBG_API_KEY = process.env.REMOVEBG_API_KEY;

async function processMotorcycleImage() {
  const inputPath = 'attached_assets/Motorcycle_1763953976441.png';
  const outputPath = 'attached_assets/Motorcycle_1763953976441_processed.png';
  
  console.log('Processing motorcycle image...');
  
  if (!REMOVEBG_API_KEY) {
    console.error('REMOVEBG_API_KEY not found');
    process.exit(1);
  }

  // Read the image
  const imageBuffer = fs.readFileSync(inputPath);
  
  // Remove background using remove.bg API
  console.log('Removing background...');
  const formData = new FormData();
  formData.append('image_file', new Blob([imageBuffer]), 'image.png');
  formData.append('size', 'auto');
  
  const response = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: {
      'X-Api-Key': REMOVEBG_API_KEY,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`remove.bg API failed: ${response.statusText}`);
  }

  const removedBgBuffer = Buffer.from(await response.arrayBuffer());
  console.log('Background removed successfully');

  // Add #FDFDFD background using Sharp
  console.log('Adding #FDFDFD background...');
  await sharp(removedBgBuffer)
    .flatten({ background: '#FDFDFD' })
    .toFile(outputPath);

  console.log(`✓ Processed image saved to: ${outputPath}`);
}

processMotorcycleImage().catch(console.error);
