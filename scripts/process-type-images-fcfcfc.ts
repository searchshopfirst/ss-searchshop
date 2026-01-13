import ImageKit from 'imagekit';
import sharp from 'sharp';
import https from 'https';
import { writeFileSync, mkdirSync, existsSync, readdirSync, readFileSync, unlinkSync } from 'fs';
import { join } from 'path';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

const TEMP_DIR = '/tmp/type-images-processing';
const TARGET_RGB = { r: 252, g: 252, b: 252 };

interface ImageInfo {
  url: string;
  folder: string;
  fileName: string;
}

const allImages: ImageInfo[] = [
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-class-a-white.png", folder: "/rv-types", fileName: "rv-class-a-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-class-b-white.png", folder: "/rv-types", fileName: "rv-class-b-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-class-b-plus-white.png", folder: "/rv-types", fileName: "rv-class-b-plus-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-classc-white.png", folder: "/rv-types", fileName: "rv-classc-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-fifth-wheel-white.png", folder: "/rv-types", fileName: "rv-fifth-wheel-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-travel-trailer-white.png", folder: "/rv-types", fileName: "rv-travel-trailer-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-pop-up-camper-white.png", folder: "/rv-types", fileName: "rv-pop-up-camper-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-destination-trailer-white.png", folder: "/rv-types", fileName: "rv-destination-trailer-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-teardrop-trailer-white.png", folder: "/rv-types", fileName: "rv-teardrop-trailer-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-truck-camper-white.png", folder: "/rv-types", fileName: "rv-truck-camper-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-toy-hauler-white.png", folder: "/rv-types", fileName: "rv-toy-hauler-white.png" },
  { url: "https://ik.imagekit.io/searchshop/rv-types/rv-expandable-trailer-white.png", folder: "/rv-types", fileName: "rv-expandable-trailer-white.png" },
  
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-cruiser-white.png", folder: "/boat-types", fileName: "boat-cruiser-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-pwc-white.png", folder: "/boat-types", fileName: "boat-pwc-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-ski-wakeboard-white.png", folder: "/boat-types", fileName: "boat-ski-wakeboard-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-deck-boat-white.png", folder: "/boat-types", fileName: "boat-deck-boat-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-pontoon-white.png", folder: "/boat-types", fileName: "boat-pontoon-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-cuddy-cabin-white.png", folder: "/boat-types", fileName: "boat-cuddy-cabin-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-cabin-cruiser-white.png", folder: "/boat-types", fileName: "boat-cabin-cruiser-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-sportfishing-white.png", folder: "/boat-types", fileName: "boat-sportfishing-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-walkaround-white.png", folder: "/boat-types", fileName: "boat-walkaround-white.png" },
  { url: "https://ik.imagekit.io/searchshop/boat-types/boat-center-console-white.png", folder: "/boat-types", fileName: "boat-center-console-white.png" },
  
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-sedan-white.png", folder: "/auto-types", fileName: "auto-sedan-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-minivan-white.png", folder: "/auto-types", fileName: "auto-minivan-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-coupe-white.png", folder: "/auto-types", fileName: "auto-coupe-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-van-white.png", folder: "/auto-types", fileName: "auto-van-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-convertible-white.png", folder: "/auto-types", fileName: "auto-convertible-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-truck-white.png", folder: "/auto-types", fileName: "auto-truck-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-suv-white.png", folder: "/auto-types", fileName: "auto-suv-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-wagon-white.png", folder: "/auto-types", fileName: "auto-wagon-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-sportscar-white.png", folder: "/auto-types", fileName: "auto-sportscar-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-electric-white.png", folder: "/auto-types", fileName: "auto-electric-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-luxury-white.png", folder: "/auto-types", fileName: "auto-luxury-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-hatchback-white.png", folder: "/auto-types", fileName: "auto-hatchback-white.png" },
  { url: "https://ik.imagekit.io/searchshop/auto-types/auto-crossover-white.png", folder: "/auto-types", fileName: "auto-crossover-white.png" },
  
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-adventure-white.png", folder: "/cycle-types", fileName: "cycle-adventure-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-cruiser-white.png", folder: "/cycle-types", fileName: "cycle-cruiser-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-dirt-bike-white.png", folder: "/cycle-types", fileName: "cycle-dirt-bike-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-dual-sport-white.png", folder: "/cycle-types", fileName: "cycle-dual-sport-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-electric-white.png", folder: "/cycle-types", fileName: "cycle-electric-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-enduro-white.png", folder: "/cycle-types", fileName: "cycle-enduro-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-motocross-white.png", folder: "/cycle-types", fileName: "cycle-motocross-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-naked-bike-white.png", folder: "/cycle-types", fileName: "cycle-naked-bike-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-scooter-white.png", folder: "/cycle-types", fileName: "cycle-scooter-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-sport-bike-white.png", folder: "/cycle-types", fileName: "cycle-sport-bike-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-standard-white.png", folder: "/cycle-types", fileName: "cycle-standard-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-touring-white.png", folder: "/cycle-types", fileName: "cycle-touring-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-trail-white.png", folder: "/cycle-types", fileName: "cycle-trail-white.png" },
  { url: "https://ik.imagekit.io/searchshop/cycle-types/cycle-trike-white.png", folder: "/cycle-types", fileName: "cycle-trike-white.png" },
  
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-mud-white.png", folder: "/atv-types", fileName: "atv-mud-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-racing-white.png", folder: "/atv-types", fileName: "atv-racing-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-recreational-white.png", folder: "/atv-types", fileName: "atv-recreational-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-side-by-side-white.png", folder: "/atv-types", fileName: "atv-side-by-side-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-sport-white.png", folder: "/atv-types", fileName: "atv-sport-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-sport-utility-white.png", folder: "/atv-types", fileName: "atv-sport-utility-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-utility-white.png", folder: "/atv-types", fileName: "atv-utility-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-utv-white.png", folder: "/atv-types", fileName: "atv-utv-white.png" },
  { url: "https://ik.imagekit.io/searchshop/atv-types/atv-youth-white.png", folder: "/atv-types", fileName: "atv-youth-white.png" },
  
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-crossover-white.png", folder: "/snowmobile-types", fileName: "snowmobile-crossover-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-mountain-white.png", folder: "/snowmobile-types", fileName: "snowmobile-mountain-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-performance-white.png", folder: "/snowmobile-types", fileName: "snowmobile-performance-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-trail-white.png", folder: "/snowmobile-types", fileName: "snowmobile-trail-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-touring-white.png", folder: "/snowmobile-types", fileName: "snowmobile-touring-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-sport-white.png", folder: "/snowmobile-types", fileName: "snowmobile-sport-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-utility-white.png", folder: "/snowmobile-types", fileName: "snowmobile-utility-white.png" },
  { url: "https://ik.imagekit.io/searchshop/snowmobile-types/snowmobile-youth-white.png", folder: "/snowmobile-types", fileName: "snowmobile-youth-white.png" },
];

async function downloadImage(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        if (redirectUrl) {
          return downloadImage(redirectUrl).then(resolve).catch(reject);
        }
      }
      const chunks: Buffer[] = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    }).on('error', reject);
  });
}

async function processImageToFCFCFC(inputBuffer: Buffer): Promise<Buffer> {
  const image = sharp(inputBuffer);
  const metadata = await image.metadata();
  const { width, height, channels } = metadata;
  
  if (!width || !height) {
    throw new Error('Could not get image dimensions');
  }

  const rawData = await image.ensureAlpha().raw().toBuffer();
  const pixelCount = width * height;
  
  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4;
    const r = rawData[offset];
    const g = rawData[offset + 1];
    const b = rawData[offset + 2];
    const a = rawData[offset + 3];
    
    if (a > 200 && r >= 235 && g >= 235 && b >= 235) {
      rawData[offset] = TARGET_RGB.r;
      rawData[offset + 1] = TARGET_RGB.g;
      rawData[offset + 2] = TARGET_RGB.b;
    }
  }
  
  return sharp(rawData, {
    raw: {
      width,
      height,
      channels: 4
    }
  }).png({ quality: 100, compressionLevel: 6 }).toBuffer();
}

async function uploadToImageKit(buffer: Buffer, folder: string, fileName: string): Promise<string> {
  const response = await imagekit.upload({
    file: buffer,
    fileName: fileName,
    folder: folder,
    useUniqueFileName: false,
    overwriteFile: true,
  });
  return response.url;
}

async function processAllImages() {
  console.log(`\n🎨 Processing ${allImages.length} type images to #FCFCFC background...\n`);
  
  let success = 0;
  let failed = 0;
  const failedImages: string[] = [];
  
  for (const img of allImages) {
    try {
      console.log(`📥 Downloading: ${img.fileName}...`);
      const originalBuffer = await downloadImage(img.url);
      
      console.log(`🔄 Processing: ${img.fileName}...`);
      const processedBuffer = await processImageToFCFCFC(originalBuffer);
      
      console.log(`📤 Uploading: ${img.fileName}...`);
      const newUrl = await uploadToImageKit(processedBuffer, img.folder, img.fileName);
      
      console.log(`✅ Done: ${img.fileName} -> ${newUrl}\n`);
      success++;
    } catch (error: any) {
      console.error(`❌ Failed: ${img.fileName} - ${error.message}\n`);
      failedImages.push(img.fileName);
      failed++;
    }
  }
  
  console.log('\n📊 Summary:');
  console.log(`   ✅ Success: ${success}`);
  console.log(`   ❌ Failed: ${failed}`);
  
  if (failedImages.length > 0) {
    console.log(`\n   Failed images:`);
    failedImages.forEach(name => console.log(`   - ${name}`));
  }
}

processAllImages().catch(console.error);
