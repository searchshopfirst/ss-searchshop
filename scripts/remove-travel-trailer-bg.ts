import fs from 'fs/promises';
import path from 'path';

async function processImage() {
  try {
    console.log('Processing travel trailer image...');
    
    // Read the original image
    const imagePath = path.join(process.cwd(), 'attached_assets', 'Gemini_Generated_Image_yarc4byarc4byarc_1762574544462.png');
    const imageBuffer = await fs.readFile(imagePath);
    
    console.log('Calling remove.bg API...');
    
    const apiKey = process.env.REMOVEBG_API_KEY;
    if (!apiKey) {
      throw new Error("REMOVEBG_API_KEY environment variable not set");
    }

    // Create a Blob from the buffer
    const blob = new Blob([imageBuffer], { type: 'image/png' });
    
    const formData = new FormData();
    formData.append("image_file", blob, 'travel-trailer.png');
    formData.append("size", "auto");
    formData.append("type", "car");
    formData.append("type_level", "1");
    formData.append("format", "png");

    const response = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`remove.bg API error: ${response.status} - ${errorText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const processedImage = Buffer.from(arrayBuffer);
    
    // Save the processed image
    const outputPath = path.join(process.cwd(), 'attached_assets', 'Gemini_Generated_Image_yarc4byarc4byarc_1762574544462_nobg.png');
    await fs.writeFile(outputPath, processedImage);
    
    console.log('✅ Background removed successfully!');
    console.log(`Saved to: ${outputPath}`);
    
  } catch (error) {
    console.error('❌ Error processing image:', error);
    throw error;
  }
}

processImage();
