import sharp from 'sharp';
import { readdirSync } from 'fs';
import { join } from 'path';

async function checkAllImages() {
  const imagesDir = join(process.cwd(), 'client', 'public', 'images', 'rv-types');
  const files = readdirSync(imagesDir).filter(f => f.endsWith('.png'));
  
  console.log('RV Type Images - Dimensions Check:\n');
  
  for (const file of files) {
    const filePath = join(imagesDir, file);
    try {
      const image = sharp(filePath);
      const metadata = await image.metadata();
      console.log(`${file.padEnd(30)} ${metadata.width}x${metadata.height}`);
    } catch (err) {
      console.log(`${file.padEnd(30)} ERROR reading file`);
    }
  }
}

checkAllImages()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error.message);
    process.exit(1);
  });
