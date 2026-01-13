import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';

async function processPumaVista() {
  const apiKey = process.env.REMOVEBG_API_KEY;
  if (!apiKey) {
    throw new Error('REMOVEBG_API_KEY not found');
  }

  console.log('Reading Puma Vista image...');
  const imageBuffer = readFileSync('/tmp/destination-trailer-puma.webp');

  console.log('Removing background with remove.bg API...');
  
  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: 'image/webp' });
  formData.append('image_file', blob, 'puma-vista.webp');
  formData.append('size', 'auto');
  formData.append('type', 'auto');
  formData.append('format', 'png');
  formData.append('crop', 'false');
  formData.append('add_shadow', 'false');
  
  const response = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: {
      'X-Api-Key': apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Remove.bg API error: ${response.status} - ${errorText}`);
  }

  console.log('Background removed successfully!');
  let resultBuffer = Buffer.from(await response.arrayBuffer());
  
  // Check dimensions and resize to 60% for good fit
  console.log('Optimizing dimensions...');
  const image = sharp(resultBuffer);
  const metadata = await image.metadata();
  console.log(`Original processed size: ${metadata.width}x${metadata.height}`);
  
  // Resize to 60% to ensure comfortable fit in container
  const newWidth = Math.round(metadata.width! * 0.6);
  const newHeight = Math.round(metadata.height! * 0.6);
  console.log(`Resizing to: ${newWidth}x${newHeight}`);
  
  resultBuffer = await image
    .resize(newWidth, newHeight, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toBuffer();
  
  // Save to CLIENT/public/images/rv-types/
  const outputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'destination-trailer.png');
  writeFileSync(outputPath, resultBuffer);
  
  console.log(`✅ Saved processed image to: ${outputPath}`);
  console.log(`   Final file size: ${(resultBuffer.length / 1024).toFixed(2)} KB`);
}

processPumaVista()
  .then(() => {
    console.log('\n✅ Puma Vista destination trailer image processed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
