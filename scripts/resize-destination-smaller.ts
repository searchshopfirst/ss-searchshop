import sharp from 'sharp';
import { join } from 'path';

async function resizeDestination() {
  const inputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'destination-trailer.png');
  const outputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'destination-trailer.png');
  
  console.log('Reading Destination Trailer image...');
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  
  console.log(`Current size: ${metadata.width}x${metadata.height}`);
  
  // Reduce to 75% of current size to fit comfortably
  const newWidth = Math.round(metadata.width! * 0.75);
  const newHeight = Math.round(metadata.height! * 0.75);
  
  console.log(`New size: ${newWidth}x${newHeight}`);
  
  await image
    .resize(newWidth, newHeight, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(outputPath + '.tmp');
  
  // Replace original
  const fs = await import('fs');
  fs.renameSync(outputPath + '.tmp', outputPath);
  
  console.log('✅ Destination Trailer resized to 75% to fit in container');
}

resizeDestination()
  .then(() => {
    console.log('\n✅ Resize completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
