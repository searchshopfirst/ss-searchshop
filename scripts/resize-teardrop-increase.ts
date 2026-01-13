import sharp from 'sharp';
import { join } from 'path';

async function resizeTeardrop() {
  const inputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'teardrop-trailer.png');
  const outputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'teardrop-trailer.png');
  
  console.log('Reading Teardrop Trailer image...');
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  
  console.log(`Original size: ${metadata.width}x${metadata.height}`);
  
  // Increase to 120% of original size
  const newWidth = Math.round(metadata.width! * 1.2);
  const newHeight = Math.round(metadata.height! * 1.2);
  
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
  
  console.log('✅ Teardrop Trailer image increased to 120% of original size');
}

resizeTeardrop()
  .then(() => {
    console.log('\n✅ Resize completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
