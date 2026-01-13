import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';

const REMOVEBG_API_KEY = process.env.REMOVEBG_API_KEY;

interface ImageToProcess {
  name: string;
  url: string;
  outputPath: string;
}

const imagesToProcess: ImageToProcess[] = [
  {
    name: 'ATV - Can-Am Outlander',
    url: 'https://can-am.brp.com/content/dam/global/en/can-am-off-road/my26/studio/emea/atv/outlander-pro/ORV-MY26-ATV-Can-Am-Outlander-PRO-HD5-T3B-Desert-Tan-0001HTG00-STUDIO-34FR-CE.png',
    outputPath: 'client/public/images/verticals/atv-canam.png'
  },
  {
    name: 'Auto - Mercedes EQE',
    url: 'https://www.mbusa.com/content/dam/mb-nafta/us/myco/my24/eqe-class/sedan/all-vehicles/2024-EQE350-4M-SEDAN-AVP-DR.png',
    outputPath: 'client/public/images/verticals/auto-mercedes.png'
  },
  {
    name: 'Boat - Brunswick M17',
    url: 'https://brunswick.scene7.com/is/image/brunswick/BL_BAB_M17_WhiteHull-1?$BC-900-400-D$&fmt=png-alpha',
    outputPath: 'client/public/images/verticals/boat-brunswick.png'
  },
  {
    name: 'Motorcycle - Sport Bike',
    url: 'https://cdn.dealerspike.com/imglib/v1/800x600/imglib/trimsdb/22756951-10859641-136427911.png',
    outputPath: 'client/public/images/verticals/cycle-sportbike.png'
  },
  {
    name: 'Snowmobile - Polaris',
    url: 'https://cdn1.polaris.com/globalassets/military/2025/2026/model/vehicle-cards/mil-my26-b047-8t2q-850-pro-rmk-155-s26tfm8rs.png?v=d5679032',
    outputPath: 'client/public/images/verticals/snowmobile-polaris.png'
  },
];

async function downloadImage(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function removeBackground(imageBuffer: Buffer, vehicleType: string): Promise<Buffer> {
  const formData = new FormData();
  const blob = new Blob([imageBuffer]);
  formData.append('image_file', blob);
  formData.append('size', 'auto');
  formData.append('crop', 'false');
  formData.append('type', 'product');

  const response = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: {
      'X-Api-Key': REMOVEBG_API_KEY!,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`remove.bg API error: ${response.status} - ${errorText}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

async function processImage(image: ImageToProcess): Promise<void> {
  console.log(`\nProcessing ${image.name}...`);
  
  try {
    // Download original image
    console.log(`  Downloading from ${image.url.substring(0, 60)}...`);
    const originalBuffer = await downloadImage(image.url);
    console.log(`  Downloaded ${(originalBuffer.length / 1024).toFixed(2)} KB`);

    // Remove background
    console.log(`  Removing background...`);
    const processedBuffer = await removeBackground(originalBuffer, image.name);
    console.log(`  Processed ${(processedBuffer.length / 1024).toFixed(2)} KB`);

    // Save to file
    const dir = path.dirname(image.outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(image.outputPath, processedBuffer);
    console.log(`  ✅ Saved to ${image.outputPath}`);
  } catch (error) {
    console.error(`  ❌ Error processing ${image.name}:`, error);
    throw error;
  }
}

async function main() {
  if (!REMOVEBG_API_KEY) {
    console.error('Error: REMOVEBG_API_KEY environment variable not set');
    process.exit(1);
  }

  console.log('Starting vertical image processing...');
  console.log(`Processing ${imagesToProcess.length} images\n`);

  for (const image of imagesToProcess) {
    await processImage(image);
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('\n✅ All images processed successfully!');
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
