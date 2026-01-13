import sharp from 'sharp';
import ImageKit from 'imagekit';
import fs from 'fs';

const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!
});

async function processImage() {
  const inputPath = '/tmp/touring-cycle.png';
  const outputPath = '/tmp/touring-cycle-clean.png';
  
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  console.log(`Image dimensions: ${metadata.width}x${metadata.height}`);
  
  // Larger coverage for the logo in bottom-left corner
  const logoWidth = 350;
  const logoHeight = 100;
  const whiteRect = Buffer.from(
    `<svg width="${logoWidth}" height="${logoHeight}">
      <rect x="0" y="0" width="${logoWidth}" height="${logoHeight}" fill="white"/>
    </svg>`
  );
  
  await image
    .composite([{
      input: whiteRect,
      left: 0,
      top: metadata.height! - logoHeight
    }])
    .toFile(outputPath);
  
  console.log("Logo removed with larger coverage, uploading...");
  
  const buffer = fs.readFileSync(outputPath);
  const result = await imagekit.upload({
    file: buffer.toString('base64'),
    fileName: "cycle-touring-v3.png",
    folder: "/cycle-types",
    useUniqueFileName: false
  });
  console.log(`✅ Uploaded: ${result.url}`);
}

processImage();
