import sharp from 'sharp';
import { join } from 'path';

async function resizeBoth() {
  // Class C - reduce to 70% of current size
  const classCPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'class-c.png');
  const classC = sharp(classCPath);
  const classCMeta = await classC.metadata();
  console.log(`Class C current: ${classCMeta.width}x${classCMeta.height}`);
  
  const classCNewWidth = Math.round(classCMeta.width! * 0.7);
  const classCNewHeight = Math.round(classCMeta.height! * 0.7);
  console.log(`Class C new: ${classCNewWidth}x${classCNewHeight}`);
  
  await classC
    .resize(classCNewWidth, classCNewHeight, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(classCPath + '.tmp');
  
  const fs = await import('fs');
  fs.renameSync(classCPath + '.tmp', classCPath);
  console.log('✅ Class C resized to 70%');
  
  // Destination Trailer - reduce to 70% of current size
  const destPath = join(process.cwd(), 'client', 'public', 'images', 'rv-types', 'destination-trailer.png');
  const dest = sharp(destPath);
  const destMeta = await dest.metadata();
  console.log(`Destination Trailer current: ${destMeta.width}x${destMeta.height}`);
  
  const destNewWidth = Math.round(destMeta.width! * 0.7);
  const destNewHeight = Math.round(destMeta.height! * 0.7);
  console.log(`Destination Trailer new: ${destNewWidth}x${destNewHeight}`);
  
  await dest
    .resize(destNewWidth, destNewHeight, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(destPath + '.tmp');
  
  fs.renameSync(destPath + '.tmp', destPath);
  console.log('✅ Destination Trailer resized to 70%');
}

resizeBoth()
  .then(() => {
    console.log('\n✅ Both images resized successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
