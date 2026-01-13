const sharp = require('sharp');
const path = require('path');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const inputFile = 'ef35d740-0eea-4697-9aa4-785d00b9d1c1_1765928193796.png';
const outputFile = 'class-b-plus-motorhome-white.png';

async function convertBackgroundToWhite(inputPath, outputPath) {
  try {
    const image = sharp(inputPath);
    
    const { data, info } = await image
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    const channels = info.channels;
    const pixels = new Uint8Array(data);
    
    for (let i = 0; i < pixels.length; i += channels) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      
      if (r >= 230 && g >= 230 && b >= 230) {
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
    
    console.log(`Processed: ${path.basename(outputPath)}`);
  } catch (error) {
    console.error(`Error processing:`, error.message);
  }
}

const inputPath = path.join(assetsDir, inputFile);
const outputPath = path.join(assetsDir, outputFile);
convertBackgroundToWhite(inputPath, outputPath);
