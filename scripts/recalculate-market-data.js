#!/usr/bin/env node

/**
 * Standalone Market Data Recalculation Script
 * 
 * This script runs completely independently from the main web application.
 * It connects to the database separately and recalculates market comparison data
 * without affecting the consumer-facing website.
 * 
 * Usage:
 *   node scripts/recalculate-market-data.js [vertical] [limit]
 * 
 * Examples:
 *   node scripts/recalculate-market-data.js              # All verticals
 *   node scripts/recalculate-market-data.js rv           # RV vertical only
 *   node scripts/recalculate-market-data.js boat 100     # First 100 boats
 */

import { db } from '../server/db.js';
import { 
  recalculateMarketDataForVertical, 
  recalculateAllMarketData 
} from '../server/market-comparison-service.js';
import { cacheService } from '../server/cache-service.js';
import { writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';

const VALID_VERTICALS = ['rv', 'boat', 'auto', 'cycle', 'atv', 'snowmobile'];
const PROGRESS_FILE = join(process.cwd(), '.market-data-progress.json');

// Helper to update progress file
function updateProgress(data) {
  try {
    writeFileSync(PROGRESS_FILE, JSON.stringify({
      ...data,
      lastUpdated: new Date().toISOString()
    }));
  } catch (error) {
    console.error('Failed to write progress file:', error);
  }
}

// Clear progress file
function clearProgress() {
  try {
    unlinkSync(PROGRESS_FILE);
  } catch (error) {
    // File may not exist, ignore
  }
}

async function main() {
  const args = process.argv.slice(2);
  const vertical = args[0]?.toLowerCase();
  const limit = args[1] ? parseInt(args[1]) : undefined;

  console.log('==========================================');
  console.log('Market Data Recalculation Script');
  console.log('==========================================');
  console.log('This script runs independently from the website');
  console.log('and will not affect user browsing experience.');
  console.log('==========================================\n');

  // Initialize progress tracking
  updateProgress({
    status: 'starting',
    vertical: vertical || 'all',
    progress: 0,
    currentVertical: null,
    processed: 0,
    totalDeals: 0
  });

  try {
    let results;

    if (!vertical) {
      // Recalculate all verticals
      console.log('🔄 Recalculating market data for ALL verticals...\n');
      
      let totalProcessedSoFar = 0;
      results = await recalculateAllMarketData(limit, (progressData) => {
        // Calculate overall progress across all verticals
        const overallProgress = ((progressData.verticalIndex * 100) + 
          (progressData.processed / progressData.total * 100)) / progressData.totalVerticals;
        
        updateProgress({
          status: 'running',
          vertical: 'all',
          progress: Math.round(overallProgress),
          currentVertical: progressData.currentVertical,
          processed: totalProcessedSoFar + progressData.processed,
          totalDeals: progressData.updated
        });
      });
      
      console.log('\n✅ Recalculation Complete!\n');
      console.log('Results by vertical:');
      Object.entries(results).forEach(([vert, stats]) => {
        console.log(`  ${vert.toUpperCase()}: ${stats.processed} vehicles processed, ${stats.updated} deals found`);
      });
    } else if (VALID_VERTICALS.includes(vertical)) {
      // Recalculate specific vertical
      console.log(`🔄 Recalculating market data for ${vertical.toUpperCase()} vertical...\n`);
      
      const stats = await recalculateMarketDataForVertical(vertical, limit, (progressData) => {
        const progress = Math.round((progressData.processed / progressData.total) * 100);
        updateProgress({
          status: 'running',
          vertical: vertical,
          progress: progress,
          currentVertical: vertical,
          processed: progressData.processed,
          totalDeals: progressData.updated
        });
      });
      
      console.log('\n✅ Recalculation Complete!\n');
      console.log(`Results: ${stats.processed} vehicles processed, ${stats.updated} deals found`);
      
      results = { [vertical]: stats };
    } else {
      console.error(`❌ Invalid vertical: ${vertical}`);
      console.error(`Valid verticals: ${VALID_VERTICALS.join(', ')}`);
      clearProgress();
      process.exit(1);
    }

    // Invalidate cache
    console.log('\n🗑️  Clearing cache to reflect new data...');
    cacheService.invalidateAll();
    console.log('✅ Cache cleared successfully');

    // Calculate totals
    const totalProcessed = Object.values(results).reduce((sum, r) => sum + r.processed, 0);
    const totalDeals = Object.values(results).reduce((sum, r) => sum + r.updated, 0);
    
    console.log('\n==========================================');
    console.log('Summary');
    console.log('==========================================');
    console.log(`Total Vehicles Processed: ${totalProcessed}`);
    console.log(`Total Deals Found: ${totalDeals}`);
    console.log(`Deal Rate: ${totalProcessed > 0 ? ((totalDeals / totalProcessed) * 100).toFixed(1) : 0}%`);
    console.log('==========================================\n');

    // Mark as complete
    updateProgress({
      status: 'complete',
      vertical: vertical || 'all',
      progress: 100,
      processed: totalProcessed,
      totalDeals: totalDeals,
      results: results
    });

    // Auto-clear progress after 30 seconds
    setTimeout(() => clearProgress(), 30000);

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error during recalculation:', error);
    updateProgress({
      status: 'error',
      error: error.message,
      progress: 0
    });
    setTimeout(() => clearProgress(), 30000);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n⚠️  Process interrupted. Exiting...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n\n⚠️  Process terminated. Exiting...');
  process.exit(0);
});

// Run the script
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
