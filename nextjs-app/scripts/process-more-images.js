const sharp = require('sharp');
const path = require('path');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const imagesToProcess = [
  { input: 'e76035ad-87d9-4574-b01b-8d0ce797afc4_1765928767385.png', output: 'destination-trailer-white.png' },
  { input: '232f53e9-0ff8-4bfe-bbc3-29b72d255bad_1765928810710.png', output: 'class-b-plus-motorhome-white.png' },
];

async function convertBackgroundToWhite(inputPath, outputPath, filename) {
  try {
    const image = sharp(inputPath);
    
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
    
    console.log(`${filename}: Background RGB(${avgBg.r}, ${avgBg.g}, ${avgBg.b})`);
    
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
    
    await sharp(Buffer.from(pixels), {
      raw: {
        width: info.width,
        height: info.height,
        channels: info.channels,
      },
    })
      .png()
      .toFile(outputPath);
    
    console.log(`  -> Processed: ${path.basename(outputPath)}`);
  } catch (error) {
    console.error(`Error processing ${filename}:`, error.message);
  }
}

async function main() {
  for (const img of imagesToProcess) {
    const inputPath = path.join(assetsDir, img.input);
    const outputPath = path.join(assetsDir, img.output);
    await convertBackgroundToWhite(inputPath, outputPath, img.input);
  }
  console.log('Done!');
}

main();
