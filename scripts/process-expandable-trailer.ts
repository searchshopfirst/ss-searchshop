import { writeFileSync } from 'fs';
import { join } from 'path';

async function processExpandableTrailer() {
  const imageUrl = 'https://savagecamper.com/wp-content/uploads/2017/02/hybrid-travel-trailer.jpg';
  const apiKey = process.env.REMOVEBG_API_KEY;
  
  if (!apiKey) {
    throw new Error('REMOVEBG_API_KEY not found');
  }

  console.log('Processing Expandable/Hybrid Trailer image...');
  console.log('Source:', imageUrl);

  console.log('\n1. Downloading image...');
  const imageResponse = await fetch(imageUrl);
  if (!imageResponse.ok) {
    throw new Error(`Failed to download image: ${imageResponse.status}`);
  }
  const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
  console.log(`   Downloaded: ${(imageBuffer.length / 1024).toFixed(2)} KB`);

  console.log('\n2. Removing background with remove.bg API...');
  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: 'image/jpeg' });
  formData.append('image_file', blob, 'expandable-trailer.jpg');
  formData.append('size', 'auto');
  formData.append('type', 'car');
  formData.append('type_level', '1');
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

  console.log('   Background removed successfully!');
  const resultBuffer = Buffer.from(await response.arrayBuffer());
  
  // Save to CLIENT/public/images/rv-types/
  const outputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'expandable-trailer.png');
  writeFileSync(outputPath, resultBuffer);
  
  console.log(`\n✅ Saved processed image to: ${outputPath}`);
  console.log(`   File size: ${(resultBuffer.length / 1024).toFixed(2)} KB`);
}

processExpandableTrailer()
  .then(() => {
    console.log('\n✅ Expandable trailer image processing completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
