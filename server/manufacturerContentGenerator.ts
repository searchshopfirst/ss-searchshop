import { GoogleGenAI, Type } from "@google/genai";
import { db } from "./db";
import { manufacturers, vehicles, rvMakes, rvModels } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import { selectBestImage } from "./imageAnalysis.js";
import { removeBackground, extractLengthFromModelName } from "./backgroundRemoval.js";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY!,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL!,
  },
});

interface ManufacturerInventoryAnalysis {
  totalVehicles: number;
  modelCount: number;
  topModels: string[];
  rvTypes: string[];
  priceRange: { min: number; max: number };
  averageYear: number;
}

interface GeneratedManufacturerContent {
  overview: string;
  history: string;
  keyFeatures: string[];
  targetCustomer: string;
}

interface ModelLineupItem {
  modelName: string;
  modelId: string; // Added for individual regeneration
  year: number; // Model year
  imageUrl: string; // Original image URL
  processedImageUrl?: string; // Background-removed image as base64 data URL
  imageScore: number;
  vehicleCount: number;
  priceRange: { min: number; max: number };
  rvType: string;
  manualLength?: number; // Manual length override in feet (for sizing adjustments)
}

// Helper function to find make with flexible name matching
async function findMakeByName(manufacturerName: string) {
  // Try exact match first
  let make = await db
    .select({ id: rvMakes.id, displayName: rvMakes.displayName })
    .from(rvMakes)
    .where(eq(rvMakes.displayName, manufacturerName))
    .limit(1);

  if (make.length) return make[0];

  // Try without common suffixes (RV, Inc, LLC, etc.)
  const nameWithoutSuffix = manufacturerName
    .replace(/\s+(RV|Inc\.?|LLC|Corporation|Corp\.?|Company|Co\.?)$/i, '')
    .trim();
  
  if (nameWithoutSuffix !== manufacturerName) {
    make = await db
      .select({ id: rvMakes.id, displayName: rvMakes.displayName })
      .from(rvMakes)
      .where(eq(rvMakes.displayName, nameWithoutSuffix))
      .limit(1);
    
    if (make.length) {
      console.log(`Found make "${make[0].displayName}" by removing suffix from "${manufacturerName}"`);
      return make[0];
    }
  }

  // Try case-insensitive search
  const allMakes = await db
    .select({ id: rvMakes.id, displayName: rvMakes.displayName })
    .from(rvMakes);
  
  const fuzzyMatch = allMakes.find(m => 
    m.displayName.toLowerCase() === manufacturerName.toLowerCase() ||
    m.displayName.toLowerCase() === nameWithoutSuffix.toLowerCase()
  );

  if (fuzzyMatch) {
    console.log(`Found make "${fuzzyMatch.displayName}" by fuzzy matching "${manufacturerName}"`);
    return fuzzyMatch;
  }

  return null;
}

async function analyzeManufacturerInventory(manufacturerName: string): Promise<ManufacturerInventoryAnalysis> {
  try {
    // Find the manufacturer's make ID with flexible matching
    const make = await findMakeByName(manufacturerName);

    if (!make) {
      console.log(`No make found for "${manufacturerName}" after trying all matching strategies`);
      return {
        totalVehicles: 0,
        modelCount: 0,
        topModels: [],
        rvTypes: [],
        priceRange: { min: 0, max: 0 },
        averageYear: 0,
      };
    }

    const makeId = make.id;

    // Get total vehicles count
    const totalVehiclesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(vehicles)
      .where(eq(vehicles.rvMakeId, makeId));

    const totalVehicles = Number(totalVehiclesResult[0]?.count || 0);

    // Get top models
    const topModelsResult = await db
      .select({
        modelName: rvModels.displayName,
        count: sql<number>`count(*)`,
      })
      .from(vehicles)
      .innerJoin(rvModels, eq(vehicles.rvModelId, rvModels.id))
      .where(eq(vehicles.rvMakeId, makeId))
      .groupBy(rvModels.displayName)
      .orderBy(sql`count(*) DESC`)
      .limit(10);

    const topModels = topModelsResult.map(r => r.modelName);

    // Get RV types
    const rvTypesResult = await db
      .select({
        type: vehicles.type,
        count: sql<number>`count(*)`,
      })
      .from(vehicles)
      .where(eq(vehicles.rvMakeId, makeId))
      .groupBy(vehicles.type)
      .orderBy(sql`count(*) DESC`);

    const rvTypes = rvTypesResult.map(r => r.type).filter(Boolean) as string[];

    // Get price range
    const priceRangeResult = await db
      .select({
        minPrice: sql<number>`MIN(${vehicles.price})`,
        maxPrice: sql<number>`MAX(${vehicles.price})`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.rvMakeId, makeId),
        sql`${vehicles.price} > 0`
      ));

    const priceRange = {
      min: Number(priceRangeResult[0]?.minPrice || 0),
      max: Number(priceRangeResult[0]?.maxPrice || 0),
    };

    // Get average year
    const avgYearResult = await db
      .select({
        avgYear: sql<number>`AVG(${vehicles.year})`,
      })
      .from(vehicles)
      .where(eq(vehicles.rvMakeId, makeId));

    const averageYear = Math.round(Number(avgYearResult[0]?.avgYear || 0));

    return {
      totalVehicles,
      modelCount: topModels.length,
      topModels,
      rvTypes,
      priceRange,
      averageYear,
    };

  } catch (error) {
    console.error("Error analyzing manufacturer inventory:", error);
    return {
      totalVehicles: 0,
      modelCount: 0,
      topModels: [],
      rvTypes: [],
      priceRange: { min: 0, max: 0 },
      averageYear: 0,
    };
  }
}

async function generateModelLineup(manufacturerName: string, modelYear: number): Promise<ModelLineupItem[]> {
  try {
    console.log(`\n=== Generating model lineup for ${manufacturerName} (Year: ${modelYear}) ===`);

    // Find the manufacturer's make ID with flexible matching
    const make = await findMakeByName(manufacturerName);

    if (!make) {
      console.log(`No make found for "${manufacturerName}" - will need website scraping for model lineup`);
      return [];
    }

    const makeId = make.id;
    console.log(`Found make "${make.displayName}" (ID: ${makeId}) for manufacturer "${manufacturerName}"`);

    // Get all distinct models with stats for specified year
    const modelsWithStats = await db
      .select({
        modelId: rvModels.id,
        modelName: rvModels.displayName,
        rvType: vehicles.type,
        vehicleCount: sql<number>`count(*)`,
        minPrice: sql<number>`MIN(${vehicles.price})`,
        maxPrice: sql<number>`MAX(${vehicles.price})`,
      })
      .from(vehicles)
      .innerJoin(rvModels, eq(vehicles.rvModelId, rvModels.id))
      .where(and(
        eq(vehicles.rvMakeId, makeId),
        eq(vehicles.year, modelYear),
        sql`array_length(${vehicles.imageUrls}, 1) > 0`
      ))
      .groupBy(rvModels.id, rvModels.displayName, vehicles.type)
      .orderBy(sql`count(*) DESC`)
      .limit(20); // Limit to top 20 models

    console.log(`Found ${modelsWithStats.length} models with images for year ${modelYear}`);
    console.log(`Starting AI image analysis process - this may take 5-10 minutes...`);
    console.log(`Estimated time: ${Math.ceil(modelsWithStats.length * 10 * 0.5 / 60)} minutes for ${modelsWithStats.length} models\n`);

    const lineup: ModelLineupItem[] = [];
    const startTime = Date.now();

    for (let i = 0; i < modelsWithStats.length; i++) {
      const model = modelsWithStats[i];
      const modelStartTime = Date.now();
      
      console.log(`\n${'='.repeat(80)}`);
      console.log(`[${i + 1}/${modelsWithStats.length}] Processing: ${model.modelName}`);
      console.log(`  Type: ${model.rvType || 'RV'}`);
      console.log(`  Vehicle Count: ${model.vehicleCount}`);
      console.log(`  Price Range: $${Number(model.minPrice || 0).toLocaleString()} - $${Number(model.maxPrice || 0).toLocaleString()}`);
      console.log(`${'='.repeat(80)}`);

      // Get all images for this model matching the specified year
      console.log(`  📦 Fetching images and vehicle data from database...`);
      const vehicleImages = await db
        .select({
          imageUrls: vehicles.imageUrls,
          length: vehicles.length,
        })
        .from(vehicles)
        .where(and(
          eq(vehicles.rvMakeId, makeId),
          eq(vehicles.rvModelId, model.modelId),
          eq(vehicles.year, modelYear)
        ))
        .limit(50); // Limit to 50 vehicles per model for performance

      // Calculate average vehicle length for this model (for accurate sizing)
      // Priority: 1. Manual override, 2. Database data, 3. Extract from name, 4. Height-based fallback
      let averageLength: number | undefined;
      
      // Check for manual length override (from previous lineup if exists)
      const existingLineup = await db
        .select({ aiGeneratedModelLineup: manufacturers.aiGeneratedModelLineup })
        .from(manufacturers)
        .where(eq(manufacturers.id, id))
        .limit(1);
      
      if (existingLineup.length && existingLineup[0].aiGeneratedModelLineup) {
        const lineup = JSON.parse(existingLineup[0].aiGeneratedModelLineup);
        const existingModel = lineup.find((m: any) => m.modelId === model.modelId);
        if (existingModel?.manualLength) {
          averageLength = existingModel.manualLength;
          console.log(`  📏 Vehicle length: ${averageLength} feet (manual override)`);
        }
      }
      
      if (!averageLength) {
        const lengths = vehicleImages
          .map(v => v.length)
          .filter((l): l is number => l !== null && l !== undefined && l > 0);
        
        if (lengths.length > 0) {
          // Use database length data if available
          averageLength = Math.round(lengths.reduce((sum, l) => sum + l, 0) / lengths.length);
          console.log(`  📏 Average vehicle length: ${averageLength} feet (from database)`);
        } else {
          // Fall back to extracting length from model name
          const extractedLength = extractLengthFromModelName(model.modelName);
          if (extractedLength) {
            averageLength = extractedLength;
            console.log(`  📏 Estimated vehicle length: ${averageLength} feet (extracted from model name "${model.modelName}")`);
          } else {
            console.log(`  ⚠️  No length data available - will use height-based scaling`);
          }
        }
      }

      // Collect all unique image URLs
      const imageUrls = new Set<string>();
      for (const vehicle of vehicleImages) {
        if (vehicle.imageUrls && Array.isArray(vehicle.imageUrls)) {
          vehicle.imageUrls.forEach(img => {
            if (img && typeof img === 'string') {
              imageUrls.add(img);
            }
          });
        }
      }

      const uniqueImages = Array.from(imageUrls).slice(0, 10); // Analyze up to 10 images per model
      console.log(`  📊 Found ${imageUrls.size} unique images, will analyze top ${uniqueImages.length}`);

      if (uniqueImages.length === 0) {
        console.log(`  ✗ SKIPPED: No images found for ${model.modelName}`);
        console.log(`  ⏱️  Time for this model: ${((Date.now() - modelStartTime) / 1000).toFixed(1)}s`);
        continue;
      }

      // Select best image using Gemini AI
      console.log(`  🤖 Starting AI image analysis (Gemini Vision)...`);
      const aiStartTime = Date.now();
      const bestImage = await selectBestImage(uniqueImages);
      const aiDuration = ((Date.now() - aiStartTime) / 1000).toFixed(1);

      if (!bestImage || bestImage.score < 50) {
        console.log(`  ✗ REJECTED: No quality images found for ${model.modelName}`);
        console.log(`     Best score: ${bestImage?.score || 0}/100`);
        console.log(`     Reason: ${bestImage?.score ? 'Below minimum threshold (50)' : 'All images failed analysis'}`);
        console.log(`  ⏱️  AI Analysis time: ${aiDuration}s`);
        console.log(`  ⏱️  Total time for this model: ${((Date.now() - modelStartTime) / 1000).toFixed(1)}s`);
        continue;
      }

      console.log(`  ✅ SUCCESS: Selected image for ${model.modelName}`);
      console.log(`     Score: ${bestImage.score}/100`);
      console.log(`     Angle: ${bestImage.analysis.angle}`);
      console.log(`     Wheels visible: ${bestImage.analysis.wheelsClearlyVisible ? 'Yes' : 'No'}`);
      console.log(`     Image URL: ${bestImage.imageUrl.substring(0, 80)}...`);
      console.log(`  ⏱️  AI Analysis time: ${aiDuration}s`);

      // Process image - remove background with size normalization based on real vehicle length
      let processedImageUrl: string | undefined;
      try {
        console.log(`  🎨 Removing background and normalizing size...`);
        const bgRemovalStart = Date.now();
        const { imageData } = await removeBackground(bestImage.imageUrl, {
          length: averageLength,
          type: model.rvType || 'RV'
        });
        const bgRemovalDuration = ((Date.now() - bgRemovalStart) / 1000).toFixed(1);
        
        // Convert to base64 data URL
        processedImageUrl = `data:image/png;base64,${imageData.toString('base64')}`;
        console.log(`  ✅ Background removed successfully`);
        console.log(`  ⏱️  Background removal time: ${bgRemovalDuration}s`);
      } catch (error) {
        console.log(`  ⚠️  Background removal failed: ${error instanceof Error ? error.message : String(error)}`);
        console.log(`  📌 Will use original image`);
      }

      console.log(`  ⏱️  Total time for this model: ${((Date.now() - modelStartTime) / 1000).toFixed(1)}s`);

      lineup.push({
        modelName: model.modelName,
        modelId: model.modelId,
        year: modelYear,
        imageUrl: bestImage.imageUrl,
        processedImageUrl,
        imageScore: bestImage.score,
        vehicleCount: Number(model.vehicleCount),
        priceRange: {
          min: Number(model.minPrice || 0),
          max: Number(model.maxPrice || 0),
        },
        rvType: model.rvType || 'RV',
      });

      // Progress summary
      const elapsedMinutes = ((Date.now() - startTime) / 60000).toFixed(1);
      const successRate = ((lineup.length / (i + 1)) * 100).toFixed(0);
      console.log(`\n  📈 Progress: ${i + 1}/${modelsWithStats.length} models processed | ${lineup.length} selected | ${successRate}% success rate | ${elapsedMinutes} min elapsed`);

      // Add a delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const totalDuration = ((Date.now() - startTime) / 60000).toFixed(1);
    console.log(`\n${'='.repeat(80)}`);
    console.log(`✅ GENERATION COMPLETE`);
    console.log(`   Total models processed: ${modelsWithStats.length}`);
    console.log(`   Models selected for lineup: ${lineup.length}`);
    console.log(`   Success rate: ${((lineup.length / modelsWithStats.length) * 100).toFixed(0)}%`);
    console.log(`   Total time: ${totalDuration} minutes`);
    console.log(`${'='.repeat(80)}\n`);
    
    return lineup;

  } catch (error) {
    console.error("Error generating model lineup:", error);
    return [];
  }
}

export async function generateManufacturerContent(
  manufacturerId: string,
  customInstructions?: string
): Promise<GeneratedManufacturerContent> {
  try {
    // Get manufacturer info
    const manufacturer = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, manufacturerId))
      .limit(1);

    if (!manufacturer.length) {
      throw new Error("Manufacturer not found");
    }

    const mfr = manufacturer[0];

    console.log(`\n=== Generating AI content for ${mfr.name} ===`);

    // Analyze inventory
    const inventory = await analyzeManufacturerInventory(mfr.name);

    console.log(`Inventory analysis: ${inventory.totalVehicles} vehicles, ${inventory.modelCount} models`);

    // Build context for AI
    const context = `
Manufacturer: ${mfr.name}
${mfr.headquarters ? `Headquarters: ${mfr.headquarters}` : ''}
${mfr.foundedYear ? `Founded: ${mfr.foundedYear}` : ''}
${mfr.parentCompany ? `Parent Company: ${mfr.parentCompany}` : ''}
${mfr.specialties?.length ? `Specialties: ${mfr.specialties.join(', ')}` : ''}
${mfr.websiteUrl ? `Website: ${mfr.websiteUrl}` : ''}

Current Inventory Analysis:
- Total Vehicles Available: ${inventory.totalVehicles}
- Number of Different Models: ${inventory.modelCount}
- Top Models: ${inventory.topModels.slice(0, 5).join(', ')}
- RV Types Offered: ${inventory.rvTypes.join(', ')}
${inventory.priceRange.min && inventory.priceRange.max ? `- Price Range: $${inventory.priceRange.min.toLocaleString()} - $${inventory.priceRange.max.toLocaleString()}` : ''}
${inventory.averageYear ? `- Average Model Year: ${inventory.averageYear}` : ''}

${customInstructions ? `\nAdditional Instructions:\n${customInstructions}` : ''}
`;

    // Generate content with Gemini
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: [{
        role: "user",
        parts: [{
          text: `You are a professional copywriter creating compelling manufacturer pages for an RV marketplace website.

Using the following information about the manufacturer and their inventory, generate engaging, SEO-friendly content:

${context}

Generate content with these requirements:

1. **Overview** (2-3 paragraphs):
   - Compelling introduction to the manufacturer
   - What makes them unique in the RV industry
   - Brief mention of their popular models and specialties
   - Professional, enthusiastic tone

2. **History** (3-4 paragraphs):
   - Company founding and heritage
   - Key milestones and innovations
   - Evolution of their product line
   - Current market position
   
3. **Key Features** (5-7 bullet points):
   - Distinct advantages and innovations
   - Quality and craftsmanship highlights
   - Technology and features they're known for
   - What sets them apart from competitors

4. **Target Customer** (1-2 paragraphs):
   - Who this manufacturer's RVs are best suited for
   - Lifestyle and use cases
   - Value proposition for different customer segments

Guidelines:
- Be factual and informative, avoid hyperbole
- Use specific details when available
- Maintain professional, enthusiastic tone
- Focus on benefits to customers
- Make it engaging and scannable
- SEO-friendly but natural language

Return your response in JSON format.`
        }]
      }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: { type: Type.STRING },
            history: { type: Type.STRING },
            keyFeatures: { 
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            targetCustomer: { type: Type.STRING },
          },
          required: ["overview", "history", "keyFeatures", "targetCustomer"]
        }
      }
    });

    const content = JSON.parse(response.text || "{}") as GeneratedManufacturerContent;

    console.log(`✓ Content generated successfully`);
    console.log(`  Overview length: ${content.overview.length} chars`);
    console.log(`  History length: ${content.history.length} chars`);
    console.log(`  Key features: ${content.keyFeatures.length} items`);

    // Save generated content to database (WITHOUT model lineup)
    await db
      .update(manufacturers)
      .set({
        aiGeneratedOverview: content.overview,
        aiGeneratedHistory: content.history,
        aiGeneratedKeyFeatures: content.keyFeatures,
        aiGeneratedTargetCustomer: content.targetCustomer,
        aiContentGeneratedAt: new Date(),
        aiContentApproved: false, // Requires review before publishing
        updatedAt: new Date(),
      })
      .where(eq(manufacturers.id, manufacturerId));

    console.log(`✓ Base content saved to database (model lineup not affected)`);

    return content;

  } catch (error) {
    console.error("Error generating manufacturer content:", error);
    throw error;
  }
}

// Generate model lineup separately (can be run independently from base content)
export async function generateManufacturerModelLineup(
  manufacturerId: string,
  modelYear: number
): Promise<ModelLineupItem[]> {
  try {
    // Get manufacturer info
    const manufacturer = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, manufacturerId))
      .limit(1);

    if (!manufacturer.length) {
      throw new Error("Manufacturer not found");
    }

    const mfr = manufacturer[0];

    console.log(`\n=== Generating model lineup for ${mfr.name} (Year: ${modelYear}) ===`);

    // Generate model lineup with AI-selected images for specified year
    const modelLineup = await generateModelLineup(mfr.name, modelYear);
    console.log(`✓ Model lineup generated with ${modelLineup.length} models for ${modelYear}`);

    // Save model lineup to database (WITHOUT touching other content)
    await db
      .update(manufacturers)
      .set({
        aiGeneratedModelLineup: JSON.stringify(modelLineup),
        updatedAt: new Date(),
      })
      .where(eq(manufacturers.id, manufacturerId));

    console.log(`✓ Model lineup saved to database (base content not affected)`);

    return modelLineup;

  } catch (error) {
    console.error("Error generating model lineup:", error);
    throw error;
  }
}

export async function approveManufacturerContent(
  manufacturerId: string,
  userId: string
): Promise<void> {
  await db
    .update(manufacturers)
    .set({
      aiContentApproved: true,
      aiContentApprovedBy: userId,
      aiContentApprovedAt: new Date(),
      useAiContent: true, // Enable AI content for public display
      updatedAt: new Date(),
    })
    .where(eq(manufacturers.id, manufacturerId));
}

export async function rejectManufacturerContent(
  manufacturerId: string
): Promise<void> {
  await db
    .update(manufacturers)
    .set({
      aiContentApproved: false,
      aiContentApprovedBy: null,
      aiContentApprovedAt: null,
      useAiContent: false,
      updatedAt: new Date(),
    })
    .where(eq(manufacturers.id, manufacturerId));
}

export async function regenerateModelImage(
  manufacturerId: string,
  modelId: string,
  modelYear: number
): Promise<ModelLineupItem | null> {
  try {
    console.log(`\n=== Regenerating image for model ${modelId} (Year: ${modelYear}) ===`);

    // Get manufacturer
    const manufacturer = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, manufacturerId))
      .limit(1);

    if (!manufacturer.length) {
      throw new Error("Manufacturer not found");
    }

    const mfr = manufacturer[0];

    // Get model info and vehicles
    const modelInfo = await db
      .select({
        modelName: rvModels.displayName,
        modelId: rvModels.id,
      })
      .from(rvModels)
      .where(eq(rvModels.id, modelId))
      .limit(1);

    if (!modelInfo.length) {
      throw new Error("Model not found");
    }

    const model = modelInfo[0];
    console.log(`📦 Processing: ${model.modelName}`);

    // Find the make
    const makeObj = await findMakeByName(mfr.name);
    if (!makeObj) {
      console.log(`✗ Make not found for ${mfr.name}`);
      return null;
    }

    // Get vehicles for this model within year range (include length for sizing)
    const vehiclesForModel = await db
      .select({
        imageUrls: vehicles.imageUrls,
        price: vehicles.price,
        rvType: vehicles.type,
        year: vehicles.year,
        length: vehicles.length,
      })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.rvModelId, modelId),
          sql`${vehicles.year} >= ${modelYear - 1} AND ${vehicles.year} <= ${modelYear + 1}`
        )
      )
      .limit(100);

    if (vehiclesForModel.length === 0) {
      console.log(`✗ No vehicles found for ${model.modelName} in year range ${modelYear - 1} to ${modelYear + 1}`);
      return null;
    }

    // Collect stats
    const prices = vehiclesForModel.map(v => Number(v.price || 0)).filter(p => p > 0);
    const rvType = vehiclesForModel.find(v => v.rvType)?.rvType || 'RV';

    // Calculate average vehicle length for accurate sizing
    // Priority: 1. Manual override, 2. Database data, 3. Extract from name, 4. Height-based fallback
    let averageLength: number | undefined;
    
    // Check for manual length override
    if (mfr.aiGeneratedModelLineup) {
      const lineup = JSON.parse(mfr.aiGeneratedModelLineup);
      const existingModel = lineup.find((m: any) => m.modelId === modelId);
      if (existingModel?.manualLength) {
        averageLength = existingModel.manualLength;
        console.log(`📏 Vehicle length: ${averageLength} feet (manual override)`);
      }
    }
    
    if (!averageLength) {
      const lengths = vehiclesForModel
        .map(v => v.length)
        .filter((l): l is number => l !== null && l !== undefined && l > 0);
      
      if (lengths.length > 0) {
        // Use database length data if available
        averageLength = Math.round(lengths.reduce((sum, l) => sum + l, 0) / lengths.length);
        console.log(`📏 Average vehicle length: ${averageLength} feet (from database)`);
      } else {
        // Fall back to extracting length from model name
        const extractedLength = extractLengthFromModelName(model.modelName);
        if (extractedLength) {
          averageLength = extractedLength;
          console.log(`📏 Estimated vehicle length: ${averageLength} feet (extracted from model name "${model.modelName}")`);
        } else {
          console.log(`⚠️  No length data available - will use height-based scaling`);
        }
      }
    }

    // Collect all image URLs
    const imageUrls = new Set<string>();
    vehiclesForModel.forEach(vehicle => {
      if (vehicle.imageUrls) {
        vehicle.imageUrls.forEach((url: string) => imageUrls.add(url));
      }
    });

    const uniqueImages = Array.from(imageUrls).slice(0, 10);
    console.log(`📊 Found ${imageUrls.size} unique images, will analyze top ${uniqueImages.length}`);

    if (uniqueImages.length === 0) {
      console.log(`✗ No images found`);
      return null;
    }

    // Select best image using AI
    console.log(`🤖 Starting AI image analysis...`);
    const aiStartTime = Date.now();
    const bestImage = await selectBestImage(uniqueImages);
    const aiDuration = ((Date.now() - aiStartTime) / 1000).toFixed(1);

    if (!bestImage || bestImage.score < 50) {
      console.log(`✗ No quality images found`);
      console.log(`   Best score: ${bestImage?.score || 0}/100`);
      return null;
    }

    console.log(`✅ Selected image`);
    console.log(`   Score: ${bestImage.score}/100`);
    console.log(`   Angle: ${bestImage.analysis.angle}`);
    console.log(`⏱️  AI Analysis time: ${aiDuration}s`);

    // Remove background with size normalization based on real vehicle length
    let processedImageUrl: string | undefined;
    try {
      console.log(`🎨 Removing background and normalizing size...`);
      const bgRemovalStart = Date.now();
      const { imageData } = await removeBackground(bestImage.imageUrl, {
        length: averageLength,
        type: rvType
      });
      const bgRemovalDuration = ((Date.now() - bgRemovalStart) / 1000).toFixed(1);
      
      processedImageUrl = `data:image/png;base64,${imageData.toString('base64')}`;
      console.log(`✅ Background removed`);
      console.log(`⏱️  Background removal time: ${bgRemovalDuration}s`);
    } catch (error) {
      console.log(`⚠️  Background removal failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    const updatedModel: ModelLineupItem = {
      modelName: model.modelName,
      modelId: model.modelId,
      imageUrl: bestImage.imageUrl,
      processedImageUrl,
      imageScore: bestImage.score,
      vehicleCount: vehiclesForModel.length,
      priceRange: {
        min: prices.length > 0 ? Math.min(...prices) : 0,
        max: prices.length > 0 ? Math.max(...prices) : 0,
      },
      rvType,
    };

    // Update the lineup in the database
    if (mfr.aiGeneratedModelLineup) {
      const lineup = JSON.parse(mfr.aiGeneratedModelLineup) as ModelLineupItem[];
      const index = lineup.findIndex(item => item.modelId === modelId);
      
      if (index !== -1) {
        lineup[index] = updatedModel;
      } else {
        lineup.push(updatedModel);
      }

      await db
        .update(manufacturers)
        .set({
          aiGeneratedModelLineup: JSON.stringify(lineup),
          updatedAt: new Date(),
        })
        .where(eq(manufacturers.id, manufacturerId));

      console.log(`✅ Model image regenerated and saved`);
    }

    return updatedModel;

  } catch (error) {
    console.error("Error regenerating model image:", error);
    throw error;
  }
}
