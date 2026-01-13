import sharp from 'sharp';
import { join } from 'path';

async function resizeFifthWheel() {
  const inputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'fifth-wheel.png');
  const outputPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'fifth-wheel.png');
  
  console.log('Reading Fifth Wheel image...');
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  
  console.log(`Original size: ${metadata.width}x${metadata.height}`);
  
  // Reduce to 85% of original size
  const newWidth = Math.round(metadata.width! * 0.85);
  const newHeight = Math.round(metadata.height! * 0.85);
  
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
  
  console.log('✅ Fifth Wheel image reduced to 85% of original size');
}

resizeFifthWheel()
  .then(() => {
    console.log('\n✅ Resize completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
