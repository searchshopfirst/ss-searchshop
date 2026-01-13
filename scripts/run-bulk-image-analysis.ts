import { db } from '../server/db.js';
import { vehicles, imageAnalysisCache } from '../shared/schema.js';
import { and, eq, sql, inArray } from 'drizzle-orm';
import { analyzeImageQuality } from '../server/imageAnalysis.js';

async function runBulkAnalysis() {
  const vertical = process.argv[2] || null;
  const limit = parseInt(process.argv[3] || '20');
  
  console.log(`\n🔍 Starting bulk image analysis...`);
  console.log(`   Vertical: ${vertical || 'all'}`);
  console.log(`   Limit: ${limit} vehicles\n`);
  
  // Get vehicles that need image analysis
  let vehicleQuery = db
    .select({ 
      id: vehicles.id, 
      imageUrls: vehicles.imageUrls,
      vertical: vehicles.vertical,
      year: vehicles.year,
      make: vehicles.make,
      model: vehicles.model
    })
    .from(vehicles)
    .where(and(
      eq(vehicles.isActive, true),
      sql`${vehicles.imageUrls} IS NOT NULL`,
      sql`array_length(${vehicles.imageUrls}, 1) > 1`
    ))
    .limit(limit);
  
  if (vertical) {
    vehicleQuery = db
      .select({ 
        id: vehicles.id, 
        imageUrls: vehicles.imageUrls,
        vertical: vehicles.vertical,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.vertical, vertical),
        sql`${vehicles.imageUrls} IS NOT NULL`,
        sql`array_length(${vehicles.imageUrls}, 1) > 1`
      ))
      .limit(limit);
  }
  
  const vehiclesToAnalyze = await vehicleQuery;
  console.log(`Found ${vehiclesToAnalyze.length} vehicles to analyze\n`);
  
  let totalImagesAnalyzed = 0;
  let totalVehiclesProcessed = 0;
  
  for (const vehicle of vehiclesToAnalyze) {
    const imageUrls = vehicle.imageUrls || [];
    const urlsToAnalyze = imageUrls.slice(0, 3); // Analyze first 3 images per vehicle
    
    // Check which images need analysis
    const cached = await db
      .select({ imageUrl: imageAnalysisCache.imageUrl })
      .from(imageAnalysisCache)
      .where(inArray(imageAnalysisCache.imageUrl, urlsToAnalyze));
    
    const cachedUrls = new Set(cached.map(c => c.imageUrl));
    const uncachedUrls = urlsToAnalyze.filter(url => !cachedUrls.has(url));
    
    if (uncachedUrls.length === 0) {
      console.log(`✓ Vehicle ${vehicle.id} (${vehicle.year} ${vehicle.make} ${vehicle.model}) - all images already cached`);
      totalVehiclesProcessed++;
      continue;
    }
    
    console.log(`\n📸 Analyzing vehicle ${vehicle.id}: ${vehicle.year} ${vehicle.make} ${vehicle.model}`);
    console.log(`   ${uncachedUrls.length} images to analyze...`);
    
    for (const url of uncachedUrls) {
      try {
        const analysis = await analyzeImageQuality(url);
        
        await db.insert(imageAnalysisCache)
          .values({
            imageUrl: url,
            angle: analysis.angle,
            isExteriorShot: analysis.isExteriorShot,
            wheelsVisible: analysis.wheelsVisible,
            wheelsClearlyVisible: analysis.wheelsClearlyVisible,
            hasBottomShadow: analysis.hasBottomShadow,
            hasHeavyTextOverlay: analysis.hasHeavyTextOverlay,
            isBlurry: analysis.isBlurry,
            aspectRatio: analysis.aspectRatio,
            hasGoodAspectRatio: analysis.hasGoodAspectRatio,
            score: analysis.score,
            reasoning: analysis.reasoning
          })
          .onConflictDoNothing();
        
        totalImagesAnalyzed++;
        console.log(`   ✓ ${analysis.angle} (score: ${analysis.score}) - ${url.split('/').pop()?.substring(0, 40)}...`);
        
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error: any) {
        console.error(`   ✗ Error analyzing ${url.substring(0, 50)}...: ${error.message}`);
      }
    }
    
    totalVehiclesProcessed++;
  }
  
  console.log(`\n✅ Bulk analysis complete!`);
  console.log(`   Vehicles processed: ${totalVehiclesProcessed}`);
  console.log(`   Images analyzed: ${totalImagesAnalyzed}`);
  
  // Show cache stats
  const stats = await db
    .select({
      total: sql<number>`count(*)`,
      avgScore: sql<number>`avg(${imageAnalysisCache.score})`,
    })
    .from(imageAnalysisCache);
  
  const angleStats = await db
    .select({
      angle: imageAnalysisCache.angle,
      count: sql<number>`count(*)`
    })
    .from(imageAnalysisCache)
    .groupBy(imageAnalysisCache.angle);
  
  console.log(`\n📊 Cache Statistics:`);
  console.log(`   Total cached: ${stats[0]?.total || 0}`);
  console.log(`   Average score: ${Math.round(stats[0]?.avgScore || 0)}`);
  console.log(`   By angle:`);
  for (const stat of angleStats) {
    console.log(`     - ${stat.angle}: ${stat.count}`);
  }
  
  process.exit(0);
}

runBulkAnalysis().catch(error => {
  console.error('Error running bulk analysis:', error);
  process.exit(1);
});
