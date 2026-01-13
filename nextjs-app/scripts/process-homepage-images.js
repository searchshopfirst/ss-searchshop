const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const https = require('https');

const assetsDir = path.join(__dirname, '..', '..', 'attached_assets');

const imagesToDownload = [
  {
    url: 'https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100/rv-card-v2.png',
    filename: 'homepage-rv-card.png'
  },
  {
    url: 'https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100/premier-pontoon-boat_eXxEFXFca.png',
    filename: 'homepage-boat-card.png'
  },
  {
    url: 'https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100/auto-card-v5.png',
    filename: 'homepage-auto-card.png'
  },
  {
    url: 'https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100/motorcycle-card-v3.jpg',
    filename: 'homepage-cycle-card.png'
  },
  {
    url: 'https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100/atv-card-v3.png',
    filename: 'homepage-atv-card.png'
  },
  {
    url: 'https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-1200,q-100/snowmobile-card-v3.jpg',
    filename: 'homepage-snowmobile-card.png'
  }
];

function downloadImage(url, filepath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(filepath);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        https.get(response.headers.location, (res) => {
          res.pipe(file);
          file.on('finish', () => {
            file.close();
            resolve(filepath);
          });
        }).on('error', reject);
      } else {
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve(filepath);
        });
      }
    }).on('error', (err) => {
      fs.unlink(filepath, () => {});
      reject(err);
    });
  });
}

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
    
    console.log(`Processed: ${path.basename(outputPath)}`);
  } catch (error) {
    console.error(`Error processing ${inputPath}:`, error.message);
  }
}

async function main() {
  for (const img of imagesToDownload) {
    const tempPath = path.join(assetsDir, `temp_${img.filename}`);
    const outputPath = path.join(assetsDir, img.filename);
    
    console.log(`Downloading: ${img.filename}...`);
    try {
      await downloadImage(img.url, tempPath);
      console.log(`Downloaded: ${img.filename}`);
      
      await convertBackgroundToWhite(tempPath, outputPath);
      
      fs.unlinkSync(tempPath);
    } catch (error) {
      console.error(`Failed to process ${img.filename}:`, error.message);
    }
  }
  console.log('Done!');
}

main();
