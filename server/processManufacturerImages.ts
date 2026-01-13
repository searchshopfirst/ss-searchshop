import { removeBackground } from "./backgroundRemoval";
import fs from "fs";
import path from "path";

const GRAND_DESIGN_MODEL_IMAGES = [
  {
    name: "Solitude",
    url: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0821202519510960/unit_photo_202508210751096020984832.jpg",
  },
  {
    name: "Reflection",
    url: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0623202519282184/unit_photo_202506230728218429137707.jpg",
  },
  {
    name: "Momentum",
    url: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0130202514465084/unit_photo_202501300246508413088497.jpg",
  },
  {
    name: "Transcend Xplor",
    url: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0729202516133732/unit_photo_202507290413373222725171.jpg",
  },
  {
    name: "Imagine",
    url: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0703202518013381/unit_photo_202507030601338172449441.jpg",
  },
  {
    name: "Imagine XLS",
    url: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0923202521390369/unit_photo_202509230939036914955446.jpg",
  },
];

export async function processAllGrandDesignImages(): Promise<
  { name: string; base64Image: string }[]
> {
  const results = [];

  for (const model of GRAND_DESIGN_MODEL_IMAGES) {
    console.log(`Processing ${model.name}...`);
    
    try {
      const { imageData, mimeType } = await removeBackground(model.url);
      const base64Image = `data:${mimeType};base64,${imageData.toString("base64")}`;
      
      results.push({
        name: model.name,
        base64Image,
      });
      
      console.log(`✓ ${model.name} processed successfully`);
      
      // Rate limiting - wait 1 second between requests
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`✗ Error processing ${model.name}:`, error);
      throw error;
    }
  }

  return results;
}

// Save processed images to a JSON file for easy access
export async function saveProcessedImages(): Promise<void> {
  const processedImages = await processAllGrandDesignImages();
  
  const outputPath = path.join(process.cwd(), "processedImages.json");
  fs.writeFileSync(outputPath, JSON.stringify(processedImages, null, 2));
  
  console.log(`\nProcessed images saved to ${outputPath}`);
  console.log(`Total images processed: ${processedImages.length}`);
}
