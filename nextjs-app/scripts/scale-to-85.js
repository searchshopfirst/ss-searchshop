const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const imagesToProcess = [
  { source: 'aba4a3c7-1d9a-4324-a613-52b23f63479e_1765928726370.png', output: 'teardrop-trailer-white.png' },
  { source: '232f53e9-0ff8-4bfe-bbc3-29b72d255bad_1765928810710.png', output: 'class-b-plus-motorhome-white.png' },
];

async function processAndScale(sourcePath, outputPath, scale) {
  try {
    const image = sharp(sourcePath);
    const metadata = await image.metadata();
    
    const { data, info } = await image
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    const channels = info.channels;
    const width = info.width;
    const height = info.height;
    const pixels = new Uint8Array(data);
    
    const getPixel = (x, y) => {
      const idx = (y * width + x) * channels;
      return { r: pixels[idx], g: pixels[idx + 1], b: pixels[idx + 2] };
    };
    
    const corners = [
      getPixel(5, 5),
      getPixel(width - 6, 5),
      getPixel(5, height - 6),
      getPixel(width - 6, height - 6)
    ];
    
    const avgBg = {
      r: Math.round(corners.reduce((s, c) => s + c.r, 0) / 4),
      g: Math.round(corners.reduce((s, c) => s + c.g, 0) / 4),
      b: Math.round(corners.reduce((s, c) => s + c.b, 0) / 4)
    };
    
    const tolerance = 12;
    
    for (let i = 0; i < pixels.length; i += channels) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      
      if (Math.abs(r - avgBg.r) <= tolerance &&
          Math.abs(g - avgBg.g) <= tolerance &&
          Math.abs(b - avgBg.b) <= tolerance) {
        pixels[i] = 255;
        pixels[i + 1] = 255;
        pixels[i + 2] = 255;
      }
    }
    
    const whiteBuffer = await sharp(Buffer.from(pixels), {
      raw: { width, height, channels }
    }).png().toBuffer();
    
    const newWidth = Math.round(width * scale);
    const newHeight = Math.round(height * scale);
    
    const resized = await sharp(whiteBuffer)
      .resize(newWidth, newHeight)
      .toBuffer();
    
    await sharp({
      create: {
        width: width,
        height: height,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .composite([{ input: resized, gravity: 'center' }])
      .png()
      .toFile(outputPath);
    
    console.log(`Processed and scaled ${path.basename(outputPath)} to ${scale * 100}%`);
  } catch (error) {
    console.error(`Error:`, error.message);
  }
}

async function main() {
  for (const img of imagesToProcess) {
    const sourcePath = path.join(assetsDir, img.source);
    const outputPath = path.join(assetsDir, img.output);
    await processAndScale(sourcePath, outputPath, 0.85);
  }
  console.log('Done!');
}

main();
