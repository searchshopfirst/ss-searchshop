const sharp = require('sharp');
const path = require('path');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const imagesToScale = [
  'teardrop-trailer-white.png',
  'class-b-plus-motorhome-white.png',
];

async function scaleImage(filepath, scale) {
  try {
    const image = sharp(filepath);
    const metadata = await image.metadata();
    
    const newWidth = Math.round(metadata.width * scale);
    const newHeight = Math.round(metadata.height * scale);
    
    const resized = await image
      .resize(newWidth, newHeight)
      .toBuffer();
    
    const padWidth = metadata.width;
    const padHeight = metadata.height;
    
    await sharp({
      create: {
        width: padWidth,
        height: padHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .composite([{
        input: resized,
        gravity: 'center'
      }])
      .png()
      .toFile(filepath + '.tmp');
    
    const fs = require('fs');
    fs.renameSync(filepath + '.tmp', filepath);
    
    console.log(`Scaled ${path.basename(filepath)} to ${scale * 100}%`);
  } catch (error) {
    console.error(`Error scaling ${filepath}:`, error.message);
  }
}

async function main() {
  for (const filename of imagesToScale) {
    const filepath = path.join(assetsDir, filename);
    await scaleImage(filepath, 0.9);
  }
  console.log('Done!');
}

main();
