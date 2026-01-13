const sharp = require('sharp');
const path = require('path');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const imagesToProcess = [
  { input: 'b7741136-1e4d-4266-b0d2-663e18cf25d4_1765926733392.png', output: 'b7741136-1e4d-4266-b0d2-663e18cf25d4_1765926733392_white.png' },
  { input: 'Gemini_Generated_Image_ped2z7ped2z7ped2_1765925889326.png', output: 'Gemini_Generated_Image_ped2z7ped2z7ped2_1765925889326_white.png' },
  { input: 'Gemini_Generated_Image_h1kwpah1kwpah1kw_1765925859612.png', output: 'Gemini_Generated_Image_h1kwpah1kwpah1kw_1765925859612_white.png' },
  { input: 'Gemini_Generated_Image_xyz7kuxyz7kuxyz7_1765925898914.png', output: 'Gemini_Generated_Image_xyz7kuxyz7kuxyz7_1765925898914_white.png' },
  { input: 'Gemini_Generated_Image_35is4p35is4p35is_1765925868513.png', output: 'Gemini_Generated_Image_35is4p35is4p35is_1765925868513_white.png' },
  { input: 'Gemini_Generated_Image_30yink30yink30yi_1765925847788.png', output: 'Gemini_Generated_Image_30yink30yink30yi_1765925847788_white.png' },
  { input: 'e76035ad-87d9-4574-b01b-8d0ce797afc4_1765926721733.png', output: 'e76035ad-87d9-4574-b01b-8d0ce797afc4_1765926721733_white.png' },
  { input: '185b627f-0bf1-4bd0-81fa-50c6cf596219_1765926708180.png', output: '185b627f-0bf1-4bd0-81fa-50c6cf596219_1765926708180_white.png' },
  { input: 'Gemini_Generated_Image_39hgz539hgz539hg_1765925811564.png', output: 'Gemini_Generated_Image_39hgz539hgz539hg_1765925811564_white.png' },
  { input: 'Gemini_Generated_Image_fvj3bnfvj3bnfvj3_1765925836420.png', output: 'Gemini_Generated_Image_fvj3bnfvj3bnfvj3_1765925836420_white.png' },
  { input: 'unnamed_1765926404963.jpg', output: 'unnamed_1765926404963_white.png' },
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
    
    console.log(`  -> Processed successfully`);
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
