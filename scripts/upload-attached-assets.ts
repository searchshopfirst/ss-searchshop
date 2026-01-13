import ImageKit from 'imagekit';
import { readFileSync } from 'fs';
import { join } from 'path';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

const assets = [
  { path: 'class b+_1761563214469.webp', name: 'class-b-plus.webp' },
  { path: 'class super c_1761563214468.webp', name: 'class-super-c.webp' },
  { path: 'destination trailers_1761563214467.webp', name: 'destination-trailers.webp' },
  { path: 'fifth wheels_1761563214467.webp', name: 'fifth-wheels.webp' },
  { path: 'pop up campers_1761563214464.webp', name: 'pop-up-campers.webp' },
  { path: 'tear drop trailers_1761563214470.webp', name: 'teardrop-trailers.webp' },
  { path: 'travel trailers_1761563214466.webp', name: 'travel-trailers.webp' },
  { path: 'truck campers_1761563214466.webp', name: 'truck-campers.webp' },
  { path: 'motorized-hero.webp', name: 'motorized-hero.webp' },
  { path: 'skyway-camping-hero.jpg', name: 'skyway-camping-hero.jpg' },
  { path: 'phone-mask3_1761588682584.jpg', name: 'sell-your-rv.jpg' }
];

async function uploadAssets() {
  console.log('📦 Uploading attached assets to ImageKit...\n');
  
  const baseDir = join(process.cwd(), 'attached_assets');
  
  for (const asset of assets) {
    try {
      const fullPath = join(baseDir, asset.path);
      const fileBuffer = readFileSync(fullPath);
      const response = await imagekit.upload({
        file: fileBuffer,
        fileName: asset.name,
        folder: '/rv-types',
        useUniqueFileName: false,
        overwriteFile: true,
      });
      console.log(`✅ ${asset.name}: ${response.url}`);
    } catch (error: any) {
      console.log(`⚠️  ${asset.name}: ${error.message}`);
    }
  }
  
  console.log('\n✨ Upload complete!');
}

uploadAssets().catch(console.error);
