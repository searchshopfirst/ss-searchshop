import sharp from 'sharp';
import fs from 'fs';

const BACKGROUND_COLOR = { r: 252, g: 252, b: 252 };

const imagesToFix = [
  'attached_assets/sport-bike-flipped.png',
  'attached_assets/dirt-bike-flipped.png',
  'attached_assets/touring-bike-flipped.png',
  'attached_assets/standard-bike-flipped.png',
  'attached_assets/enduro-flipped.png',
  'attached_assets/motocross-flipped.png',
  'attached_assets/57A7C7BC-9AC6-4446-AFD3-EFE6BACE2ED6_1764269046265.png',
  'attached_assets/F8A20FB1-F6BC-456E-A876-EBFBDA8AD00D_1764269369639.png',
  'attached_assets/5700F54F-4567-4BB8-905B-9FFC9BA570D9_1764269569278.png',
  'attached_assets/B8CABE86-D4A8-41BC-BBB9-F7D345074C80_1764272947452.png',
  'attached_assets/E949EF1E-2113-4CD9-9098-0CEE86A228F3_1764273258463.png',
  'attached_assets/sport_atv_flipped.png',
  'attached_assets/utility_atv_flipped.png',
  'attached_assets/side_by_side_atv.png',
  'attached_assets/racing_atv_flipped.png',
  'attached_assets/youth_atv_flipped.png',
  'attached_assets/utv_atv.png',
  'attached_assets/mud_trail_atv.png',
];

async function fixImageBackground(imagePath: string) {
  try {
    if (!fs.existsSync(imagePath)) {
      console.log(`Skipping (not found): ${imagePath}`);
      return;
    }

    const metadata = await sharp(imagePath).metadata();
    if (!metadata.width || !metadata.height) {
      console.log(`Skipping (invalid dimensions): ${imagePath}`);
      return;
    }
    
    const result = await sharp({
      create: {
        width: metadata.width,
        height: metadata.height,
        channels: 4,
        background: { ...BACKGROUND_COLOR, alpha: 1 }
      }
    })
    .composite([{
      input: await sharp(imagePath)
        .ensureAlpha()
        .toBuffer(),
      blend: 'over'
    }])
    .png()
    .toBuffer();

    fs.writeFileSync(imagePath, result);
    console.log(`Fixed: ${imagePath}`);
  } catch (error: any) {
    console.error(`Error processing ${imagePath}:`, error.message);
  }
}

async function main() {
  console.log('Starting image background fix to #FCFCFC...');
  
  for (const imagePath of imagesToFix) {
    await fixImageBackground(imagePath);
  }
  
  console.log('Done!');
}

main();
