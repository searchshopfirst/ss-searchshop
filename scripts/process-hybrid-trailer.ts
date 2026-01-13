import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

async function processHybridTrailer() {
  const apiKey = process.env.REMOVEBG_API_KEY;
  if (!apiKey) {
    throw new Error('REMOVEBG_API_KEY not found');
  }

  console.log('Reading base64 image data...');
  const base64Data = readFileSync('attached_assets/Pasted-data-image-jpeg-base64-9j-4AAQSkZJRgABAQAAAQABAAD-2wCEAAkGBxESEBISExMTFhUXFxgVFRcXFxcYGBUXGBcWGBUVF-1762302246634_1762302246635.txt', 'utf-8');
  
  // Extract just the base64 part after the comma
  const base64Image = base64Data.split(',')[1];
  const imageBuffer = Buffer.from(base64Image, 'base64');
  
  console.log('Image extracted, removing background with remove.bg API...');
  
  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: 'image/jpeg' });
  formData.append('image_file', blob, 'hybrid-trailer.jpg');
  formData.append('size', 'auto');
  formData.append('type', 'auto');
  formData.append('format', 'png');
  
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
  const resultBuffer = Buffer.from(await response.arrayBuffer());
  
  // Save to CLIENT/public/images/rv-types/
  const outputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'expandable-trailer.png');
  writeFileSync(outputPath, resultBuffer);
  
  console.log(`✅ Saved processed image to: ${outputPath}`);
  console.log(`   File size: ${(resultBuffer.length / 1024).toFixed(2)} KB`);
}

processHybridTrailer()
  .then(() => {
    console.log('\n✅ Image processing completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
