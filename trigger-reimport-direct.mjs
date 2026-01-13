import { db } from './server/db.js';
import { feedConfigs, importJobs } from './shared/schema.js';
import { eq, sql } from 'drizzle-orm';
import { ImportProcessor } from './server/import-processor.js';
import { storage } from './server/storage.js';

async function triggerBatchReimport() {
  try {
    console.log('🔍 Finding feeds with length mappings...');
    
    // Find all active feeds that have mappings to 'length'
    const feedsWithMappings = await db
      .select({
        id: feedConfigs.id,
        feedType: feedConfigs.feedType,
        vertical: feedConfigs.vertical,
        status: feedConfigs.status,
      })
      .from(feedConfigs)
      .innerJoin(
        sql`(SELECT DISTINCT feed_config_id FROM column_mappings WHERE target_field = 'length') cm`,
        sql`${feedConfigs.id} = cm.feed_config_id`
      )
      .where(eq(feedConfigs.status, 'active'));

    console.log(`✅ Found ${feedsWithMappings.length} active feeds with length mappings`);

    if (feedsWithMappings.length === 0) {
      console.log('⚠️  No feeds to process');
      return;
    }

    // Create import jobs for all feeds
    console.log('📝 Creating import jobs...');
    const jobs = await Promise.all(
      feedsWithMappings.map(f => storage.createImportJob({
        feedConfigId: f.id,
        status: "pending",
        totalRecords: 0,
        processedRecords: 0,
        successfulRecords: 0,
        failedRecords: 0,
      }))
    );

    console.log(`✅ Created ${jobs.length} import jobs`);

    // Trigger import processor
    console.log('🚀 Starting batch import processor...');
    const processor = new ImportProcessor(storage);
    
    await processor.processGroupedImportJobs(jobs.map(j => j.id));
    
    console.log('✅ Batch reimport completed successfully!');
    console.log('📊 Check the vehicles table for updated length data');

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

triggerBatchReimport();
