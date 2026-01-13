const sharp = require('sharp');
const path = require('path');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

async function processAndScaleUp(sourcePath, outputPath, scale) {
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
    
    const cropLeft = Math.round((newWidth - width) / 2);
    const cropTop = Math.round((newHeight - height) / 2);
    
    await sharp(whiteBuffer)
      .resize(newWidth, newHeight)
      .extract({ left: cropLeft, top: cropTop, width: width, height: height })
      .png()
      .toFile(outputPath);
    
    console.log(`Processed and scaled to ${scale * 100}%`);
  } catch (error) {
    console.error(`Error:`, error.message);
  }
}

const sourcePath = path.join(assetsDir, 'unnamed_1765928672453.jpg');
const outputPath = path.join(assetsDir, 'expandable-trailer-white.png');
processAndScaleUp(sourcePath, outputPath, 1.05);
