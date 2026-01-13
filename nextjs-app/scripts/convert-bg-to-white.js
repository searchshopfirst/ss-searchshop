const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const imagesToProcess = [
  'b7741136-1e4d-4266-b0d2-663e18cf25d4_1765926733392.png',
  'Gemini_Generated_Image_ped2z7ped2z7ped2_1765925889326.png',
  '232f53e9-0ff8-4bfe-bbc3-29b72d255bad_1765927001743.png',
  'Gemini_Generated_Image_h1kwpah1kwpah1kw_1765925859612.png',
  'Gemini_Generated_Image_xyz7kuxyz7kuxyz7_1765925898914.png',
  'Gemini_Generated_Image_35is4p35is4p35is_1765925868513.png',
  'Gemini_Generated_Image_30yink30yink30yi_1765925847788.png',
  'e76035ad-87d9-4574-b01b-8d0ce797afc4_1765926721733.png',
  '185b627f-0bf1-4bd0-81fa-50c6cf596219_1765926708180.png',
  'Gemini_Generated_Image_39hgz539hgz539hg_1765925811564.png',
  'Gemini_Generated_Image_fvj3bnfvj3bnfvj3_1765925836420.png',
  'unnamed_1765926404963.jpg',
];

async function convertBackgroundToWhite(inputPath, outputPath) {
  try {
    const image = sharp(inputPath);
    const metadata = await image.metadata();
    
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
    
    console.log(`Processed: ${path.basename(inputPath)}`);
  } catch (error) {
    console.error(`Error processing ${inputPath}:`, error.message);
  }
}

async function main() {
  for (const filename of imagesToProcess) {
    const inputPath = path.join(assetsDir, filename);
    if (fs.existsSync(inputPath)) {
      const ext = path.extname(filename);
      const basename = path.basename(filename, ext);
      const outputPath = path.join(assetsDir, `${basename}_white.png`);
      await convertBackgroundToWhite(inputPath, outputPath);
    } else {
      console.log(`File not found: ${filename}`);
    }
  }
  console.log('Done!');
}

main();
