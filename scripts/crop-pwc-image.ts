import sharp from 'sharp';

async function cropPWCImage() {
  try {
    const inputPath = '/tmp/pwc-original.png';
    const outputPath = 'client/public/images/verticals/pwc-seadoo.png';
    
    // Get image metadata
    const metadata = await sharp(inputPath).metadata();
    console.log('Original image size:', metadata.width, 'x', metadata.height);
    
    // Crop to remove bottom-left logo (remove bottom 15% of image)
    const cropHeight = Math.floor((metadata.height || 1000) * 0.85);
    
    await sharp(inputPath)
      .extract({ 
        left: 0, 
        top: 0, 
        width: metadata.width || 1000, 
        height: cropHeight 
      })
      .toFile(outputPath);
    
    console.log('PWC image cropped and saved to:', outputPath);
    console.log('New size:', metadata.width, 'x', cropHeight);
  } catch (error) {
    console.error('Error processing PWC image:', error);
    process.exit(1);
  }
}

cropPWCImage();
